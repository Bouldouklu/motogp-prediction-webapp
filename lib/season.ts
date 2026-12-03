import type { SupabaseClient } from '@supabase/supabase-js'
import { calculateChampionshipPoints } from '@/lib/scoring'

/**
 * Season standings & end-of-season recap.
 *
 * Single source of truth for "final" totals: race points (net of penalties,
 * from player_scores) + championship prediction points (calculateChampionshipPoints).
 * Ties are broken by number of exact predictions (business rule #5).
 */

export const SEASON_YEAR = 2026

// Exact-hit value per podium slot (see POSITION_POINTS in lib/scoring.ts)
const EXACT_SLOT_POINTS = [20, 16, 14] as const

export interface RiderLite {
  id: string
  name: string
  number: number
  team: string | null
}

export interface ChampionshipPick {
  slot: number // 0 = P1 pick
  rider: RiderLite | null
  actualPosition: number | null // 1..3, null = not on the podium
  points: number
}

export interface PlayerSeason {
  id: string
  name: string
  rank: number
  rankBeforeBonus: number
  racePoints: number // net of penalties
  penaltyPoints: number
  championshipPoints: number
  totalPoints: number
  sprintPoints: number
  mainRacePoints: number
  gloriousPoints: number
  exactCount: number
  weekendWins: number
  weekendsPlayed: number
  bestWeekend: { points: number; raceName: string; country: string } | null
  averagePerWeekend: number
  lastFivePoints: number
  championshipPicks: ChampionshipPick[]
}

export interface SeasonAward {
  key: string
  emoji: string
  title: string
  blurb: string
  winners: string[] // player names (ties allowed)
  winnerIds: string[]
  value: string
}

export interface SeasonRecap {
  seasonYear: number
  isSeasonOver: boolean
  hasChampionshipResults: boolean
  racesCompleted: number
  racesTotal: number
  championshipResults: (RiderLite & { position: number })[]
  standings: PlayerSeason[]
  awards: SeasonAward[]
}

const one = <T,>(v: T | T[] | null | undefined): T | null =>
  Array.isArray(v) ? (v[0] ?? null) : (v ?? null)

export async function getSeasonRecap(
  supabase: SupabaseClient,
  seasonYear: number = SEASON_YEAR
): Promise<SeasonRecap> {
  const [
    { data: players },
    { data: races },
    { data: scores },
    { data: champResultsRaw },
    { data: champPredsRaw },
  ] = await Promise.all([
    supabase.from('players').select('id, name'),
    supabase.from('races').select('id, name, country, round_number, status').order('round_number'),
    supabase
      .from('player_scores')
      .select('player_id, race_id, sprint_1st_points, sprint_2nd_points, sprint_3rd_points, race_1st_points, race_2nd_points, race_3rd_points, glorious_7_points, penalty_points, total_points'),
    supabase
      .from('championship_results')
      .select('position, rider:riders(id, name, number, team)')
      .eq('season_year', seasonYear)
      .order('position'),
    supabase
      .from('championship_predictions')
      .select(`
        player_id,
        first_place:riders!championship_predictions_first_place_id_fkey(id, name, number, team),
        second_place:riders!championship_predictions_second_place_id_fkey(id, name, number, team),
        third_place:riders!championship_predictions_third_place_id_fkey(id, name, number, team)
      `)
      .eq('season_year', seasonYear),
  ])

  const safeRaces = races || []
  const safeScores = scores || []
  const raceById = new Map(safeRaces.map(r => [r.id, r]))

  const championshipResults = (champResultsRaw || [])
    .map((r: any) => {
      const rider = one<RiderLite>(r.rider)
      return rider ? { ...rider, position: r.position as number } : null
    })
    .filter(Boolean) as (RiderLite & { position: number })[]

  const hasChampionshipResults = championshipResults.length >= 3
  const racesCompleted = safeRaces.filter(r => r.status === 'completed').length
  const anyUpcoming = safeRaces.some(r => r.status !== 'completed')
  const isSeasonOver = hasChampionshipResults && racesCompleted > 0 && !anyUpcoming

  const resultIds = {
    first: championshipResults.find(r => r.position === 1)?.id ?? '',
    second: championshipResults.find(r => r.position === 2)?.id ?? '',
    third: championshipResults.find(r => r.position === 3)?.id ?? '',
  }
  const resultOrder = [resultIds.first, resultIds.second, resultIds.third]

  const champPredByPlayer = new Map<string, (RiderLite | null)[]>()
  for (const p of (champPredsRaw || []) as any[]) {
    champPredByPlayer.set(p.player_id, [one(p.first_place), one(p.second_place), one(p.third_place)])
  }

  // Top weekend score(s) per race, for "weekend wins"
  const bestByRace = new Map<string, number>()
  for (const s of safeScores) {
    bestByRace.set(s.race_id, Math.max(bestByRace.get(s.race_id) ?? -Infinity, s.total_points ?? 0))
  }

  const lastFiveRaceIds = new Set(
    safeRaces
      .filter(r => r.status === 'completed')
      .slice(-5)
      .map(r => r.id)
  )

  const safePlayers = (players || []).filter(p => p.name.toLowerCase() !== 'admin')

  const rows: Omit<PlayerSeason, 'rank' | 'rankBeforeBonus'>[] = safePlayers.map(player => {
    const mine = safeScores.filter(s => s.player_id === player.id)
    const sum = (f: (s: (typeof mine)[number]) => number) => mine.reduce((a, s) => a + (f(s) || 0), 0)

    const racePoints = sum(s => s.total_points)
    const penaltyPoints = sum(s => s.penalty_points)
    const sprintPoints = sum(s => s.sprint_1st_points + s.sprint_2nd_points + s.sprint_3rd_points)
    const mainRacePoints = sum(s => s.race_1st_points + s.race_2nd_points + s.race_3rd_points)
    const gloriousPoints = sum(s => s.glorious_7_points)

    const exactCount = mine.reduce((acc, s) => {
      const slots = [
        [s.sprint_1st_points, s.sprint_2nd_points, s.sprint_3rd_points],
        [s.race_1st_points, s.race_2nd_points, s.race_3rd_points],
      ]
      return acc + slots.reduce((a, trio) => a + trio.filter((pts, i) => pts === EXACT_SLOT_POINTS[i]).length, 0)
    }, 0)

    // A player_scores row exists for every weekend the player submitted a prediction
    const played = mine
    const weekendWins = mine.filter(s => (s.total_points ?? 0) > 0 && s.total_points === bestByRace.get(s.race_id)).length

    const best = [...mine].sort((a, b) => (b.total_points ?? 0) - (a.total_points ?? 0))[0]
    const bestRace = best ? raceById.get(best.race_id) : null

    const picks = champPredByPlayer.get(player.id) ?? [null, null, null]
    const championshipPicks: ChampionshipPick[] = picks.map((rider, slot) => {
      const idx = rider ? resultOrder.indexOf(rider.id) : -1
      const single = { first: '', second: '', third: '' } as Record<'first' | 'second' | 'third', string>
      const key = (['first', 'second', 'third'] as const)[slot]
      single[key] = rider?.id ?? ''
      return {
        slot,
        rider,
        actualPosition: hasChampionshipResults && idx >= 0 ? idx + 1 : null,
        points: hasChampionshipResults && rider ? calculateChampionshipPoints(single as any, resultIds) : 0,
      }
    })
    const championshipPoints = championshipPicks.reduce((a, p) => a + p.points, 0)

    return {
      id: player.id,
      name: player.name,
      racePoints,
      penaltyPoints,
      championshipPoints,
      totalPoints: racePoints + championshipPoints,
      sprintPoints,
      mainRacePoints,
      gloriousPoints,
      exactCount,
      weekendWins,
      weekendsPlayed: played.length,
      bestWeekend: best && bestRace ? { points: best.total_points ?? 0, raceName: bestRace.name, country: bestRace.country } : null,
      averagePerWeekend: played.length ? Math.round(racePoints / played.length) : 0,
      lastFivePoints: sum(s => (lastFiveRaceIds.has(s.race_id) ? s.total_points : 0)),
      championshipPicks,
    }
  })

  // Rank before the championship bonus (for the "bonus shake-up" arrows)
  const beforeOrder = [...rows].sort((a, b) => b.racePoints - a.racePoints || b.exactCount - a.exactCount)
  const rankBefore = new Map(beforeOrder.map((r, i) => [r.id, i + 1]))

  const standings: PlayerSeason[] = [...rows]
    .sort((a, b) => b.totalPoints - a.totalPoints || b.exactCount - a.exactCount)
    .map((r, i) => ({ ...r, rank: i + 1, rankBeforeBonus: rankBefore.get(r.id) ?? i + 1 }))

  return {
    seasonYear,
    isSeasonOver,
    hasChampionshipResults,
    racesCompleted,
    racesTotal: safeRaces.length,
    championshipResults,
    standings,
    awards: buildAwards(standings.filter(p => p.weekendsPlayed > 0)),
  }
}

function buildAwards(players: PlayerSeason[]): SeasonAward[] {
  if (players.length === 0) return []

  const topBy = (
    key: string,
    emoji: string,
    title: string,
    blurb: string,
    metric: (p: PlayerSeason) => number,
    format: (v: number, p: PlayerSeason) => string,
    opts: { lowest?: boolean; requirePositive?: boolean } = {}
  ): SeasonAward | null => {
    const vals = players.map(p => ({ p, v: metric(p) }))
    const target = opts.lowest ? Math.min(...vals.map(x => x.v)) : Math.max(...vals.map(x => x.v))
    if (opts.requirePositive && target <= 0) return null
    const winners = vals.filter(x => x.v === target).map(x => x.p)
    return {
      key,
      emoji,
      title,
      blurb,
      winners: winners.map(w => w.name),
      winnerIds: winners.map(w => w.id),
      value: format(target, winners[0]),
    }
  }

  return [
    topBy('weekend-king', '👑', 'Weekend King', 'Most weekends topped', p => p.weekendWins, v => `${v} weekend${v > 1 ? 's' : ''} won`, { requirePositive: true }),
    topBy('sniper', '🎯', 'The Sniper', 'Most exact podium picks', p => p.exactCount, v => `${v} exact picks`, { requirePositive: true }),
    topBy('best-weekend', '💥', 'Monster Weekend', 'Biggest single-weekend haul', p => p.bestWeekend?.points ?? 0, (v, p) => `${v} pts · ${p.bestWeekend?.country ?? ''}`, { requirePositive: true }),
    topBy('glorious', '✨', 'Glorious Guru', 'Most Glorious 7 points', p => p.gloriousPoints, v => `${v} pts`, { requirePositive: true }),
    topBy('sprint', '⚡', 'Sprint Specialist', 'Most Sprint points', p => p.sprintPoints, v => `${v} pts`, { requirePositive: true }),
    topBy('strong-finish', '🚀', 'Strong Finish', 'Most points in the last 5 rounds', p => p.lastFivePoints, v => `${v} pts`, { requirePositive: true }),
    topBy('crystal-ball', '🔮', 'Crystal Ball', 'Best championship prediction', p => p.championshipPoints, v => `${v} / 350 pts`, { requirePositive: true }),
    topBy('late-bird', '🐌', 'Late Bird', 'Most penalty points collected', p => p.penaltyPoints, v => `−${v} pts`, { requirePositive: true }),
  ].filter(Boolean) as SeasonAward[]
}
