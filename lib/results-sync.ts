import { createServiceClient } from '@/lib/supabase/service'
import { fetchOfficialResults } from '@/lib/official-results'
import {
  replaceResults,
  getStoredResultTypes,
  markCompletedIfComplete,
  type ResultType,
} from '@/lib/race-results-store'
import { calculateAndSaveRaceScores } from '@/lib/score-runner'

export interface ResultsSyncOptions {
  /** Report what would happen without writing anything */
  dryRun?: boolean
  /** Dry-run only: also compare against results already stored (backtest) */
  includeCompleted?: boolean
}

export interface RaceSyncReport {
  race: string
  saved: ResultType[]
  scored: boolean
  createdRiders: string[]
  warnings: string[]
  /** Backtest only: positions where official and stored results differ */
  mismatches?: Record<string, number[]>
  error?: string
}

function isoDate(d: Date): string {
  return d.toISOString().split('T')[0]
}

/**
 * Fill in missing sprint / race results from the official MotoGP API for races that
 * have recently run, and score a race once both results exist.
 *
 * Never overwrites: a result type that already has rows (manual entry or earlier sync)
 * is left alone. A cancelled Grand Prix (sprint only) is NOT detected here: it must be
 * flagged by hand in the admin form, because scoring a sprint alone is a human decision.
 * Note: SyncService.syncRaces may already mark a race 'completed' from the API status;
 * scoring here is gated on both result types existing, so that never scores by mistake.
 */
export async function syncOfficialResults(
  year: number,
  options: ResultsSyncOptions = {}
): Promise<RaceSyncReport[]> {
  const { dryRun = false } = options
  const backtest = dryRun && options.includeCompleted === true
  const service = createServiceClient()

  const today = new Date()
  const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)

  let query = service
    .from('races')
    .select('id, name, external_id, race_date, sprint_date')
    .gte('race_date', `${year}-01-01`)
    .lte('race_date', `${year}-12-31`)
    .lte('sprint_date', isoDate(today))
    .order('round_number', { ascending: true })
  if (!backtest) query = query.gte('race_date', isoDate(weekAgo))

  const { data: races, error } = await query
  if (error) throw new Error(`Failed to load races: ${error.message}`)

  const reports: RaceSyncReport[] = []

  for (const race of races ?? []) {
    const report: RaceSyncReport = { race: race.name, saved: [], scored: false, createdRiders: [], warnings: [] }
    reports.push(report)

    try {
      const stored = await getStoredResultTypes(service, race.id)
      const missing: ResultType[] = []
      if (!stored.hasSprint) missing.push('sprint')
      if (!stored.hasRace) missing.push('race')

      if (!backtest && missing.length === 0) {
        reports.pop()
        continue
      }

      const official = await fetchOfficialResults(service, race, {
        dryRun,
        types: backtest ? ['sprint', 'race'] : missing,
      })
      report.createdRiders = official.createdRiders
      report.warnings = official.warnings

      if (backtest) {
        report.mismatches = {}
        for (const type of ['sprint', 'race'] as ResultType[]) {
          const rows = official[type]
          if (!rows) continue
          const { data: storedRows } = await service
            .from('race_results')
            .select('position, rider_id')
            .eq('race_id', race.id)
            .eq('result_type', type)
          const byPosition = new Map((storedRows ?? []).map((r) => [r.position, r.rider_id]))
          const diff = rows
            .filter((r) => byPosition.has(r.position) && byPosition.get(r.position) !== r.riderId)
            .map((r) => r.position)
          if (diff.length > 0) report.mismatches[type] = diff
        }
        continue
      }

      for (const type of missing) {
        const rows = official[type]
        if (!rows) continue
        if (dryRun) {
          report.saved.push(type)
          continue
        }
        const outcome = await replaceResults(service, race.id, type, rows)
        if (outcome.ok) report.saved.push(type)
        else report.warnings.push(`${type}: ${outcome.error}`)
      }

      if (dryRun || report.saved.length === 0) continue

      await markCompletedIfComplete(service, service, race.id, false)

      const after = await getStoredResultTypes(service, race.id)
      if (after.hasSprint && after.hasRace) {
        const score = await calculateAndSaveRaceScores(race.id, service)
        if (score.error) report.warnings.push(`scoring: ${score.error}`)
        else report.scored = true
      }
    } catch (err) {
      report.error = err instanceof Error ? err.message : String(err)
    }
  }

  return reports
}
