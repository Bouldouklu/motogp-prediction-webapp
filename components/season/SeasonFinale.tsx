import Link from 'next/link'
import type { SeasonRecap, PlayerSeason } from '@/lib/season'
import Confetti, { ConfettiButton } from '@/components/season/Confetti'
import CountUp from '@/components/season/CountUp'
import { PODIUM_TEXT, PENALTY_TEXT, YOU_TEXT, YOU_ROW } from '@/lib/colors'

const MEDALS = ['🥇', '🥈', '🥉']
const ORDINAL = ['1st', '2nd', '3rd']

function SectionTitle({ children, bar = 'bg-motogp-red' }: { children: React.ReactNode; bar?: string }) {
  return (
    <h2 className="text-2xl md:text-3xl font-display font-black italic uppercase mb-5 flex items-center gap-2">
      <span className={`w-1 h-7 ${bar} skew-x-12 inline-block`} />
      {children}
    </h2>
  )
}

function Movement({ p }: { p: PlayerSeason }) {
  const delta = p.rankBeforeBonus - p.rank
  if (delta === 0) return <span className="text-gray-700 font-mono text-xs">—</span>
  return delta > 0 ? (
    <span className="text-green-400 font-mono text-xs font-bold" title="Places gained with the championship bonus">▲{delta}</span>
  ) : (
    <span className="text-red-500 font-mono text-xs font-bold" title="Places lost with the championship bonus">▼{-delta}</span>
  )
}

/* ------------------------------------------------------------------ */
/* Podium                                                              */
/* ------------------------------------------------------------------ */

function Podium({ top3, currentPlayerId }: { top3: PlayerSeason[]; currentPlayerId: string }) {
  // Visual order: 2nd, 1st, 3rd
  const slots = [
    { p: top3[1], place: 1, height: 'h-28 md:h-36', delay: '0.35s' },
    { p: top3[0], place: 0, height: 'h-40 md:h-52', delay: '0.8s' },
    { p: top3[2], place: 2, height: 'h-20 md:h-28', delay: '0s' },
  ]
  const blockStyle = [
    'from-amber-300/30 via-amber-500/10 border-amber-300/60',
    'from-slate-300/25 via-slate-400/10 border-slate-300/50',
    'from-amber-700/30 via-amber-800/10 border-amber-700/60',
  ]

  return (
    <div className="grid grid-cols-3 gap-2 md:gap-4 items-end max-w-3xl mx-auto">
      {slots.map(({ p, place, height, delay }) => {
        if (!p) return <div key={place} />
        const isYou = p.id === currentPlayerId
        return (
          <div key={p.id} className="flex flex-col items-center text-center min-w-0">
            <div className="animate-fade-up mb-3 min-w-0 w-full" style={{ animationDelay: `calc(${delay} + 0.5s)` }}>
              {place === 0 && <div className="text-4xl md:text-5xl mb-1 animate-float inline-block">👑</div>}
              <div className={`font-display font-black italic uppercase leading-none truncate ${place === 0 ? 'text-2xl md:text-4xl text-gold-shine animate-shine' : 'text-lg md:text-2xl'} ${isYou && place !== 0 ? YOU_TEXT : ''}`}>
                {p.name}
              </div>
              {isYou && <div className="text-[10px] uppercase tracking-widest text-blue-400 font-bold mt-1">You</div>}
              <div className="mt-1 font-display font-black italic text-motogp-red text-lg md:text-2xl">
                <CountUp value={p.totalPoints} delay={1000} /> <span className="text-xs text-gray-500 not-italic">pts</span>
              </div>
            </div>
            <div className={`w-full overflow-hidden rounded-t-lg ${height}`}>
              <div
                className={`animate-rise h-full w-full bg-gradient-to-b ${blockStyle[place]} to-transparent border-t-4 border-x flex items-start justify-center pt-2 md:pt-4 ${place === 0 ? 'animate-glow' : ''}`}
                style={{ animationDelay: delay }}
              >
                <span className={`font-display font-black italic text-4xl md:text-6xl ${PODIUM_TEXT[place]}`}>{place + 1}</span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Your season                                                         */
/* ------------------------------------------------------------------ */

function YourSeason({ me, total }: { me: PlayerSeason; total: number }) {
  const headline =
    me.rank === 1 ? `Champion of the world (well, of ${total} friends) 🏆`
    : me.rank <= 3 ? 'Podium finish. Respect. 🍾'
    : me.rank <= Math.ceil(total / 2) ? 'Solid points finish 💪'
    : 'Thanks for racing, there\'s always next season 🏍️'

  const parts = [
    { label: 'Sprint', value: me.sprintPoints, color: 'bg-sky-500' },
    { label: 'Race', value: me.mainRacePoints, color: 'bg-motogp-red' },
    { label: 'Glorious 7', value: me.gloriousPoints, color: 'bg-violet-500' },
    { label: 'Champ. bonus', value: me.championshipPoints, color: 'bg-amber-400' },
  ]
  const gross = parts.reduce((a, p) => a + p.value, 0) || 1
  const delta = me.rankBeforeBonus - me.rank

  const stats = [
    { label: 'Weekends won', value: me.weekendWins, suffix: '' },
    { label: 'Exact picks', value: me.exactCount, suffix: '' },
    { label: 'Avg / weekend', value: me.averagePerWeekend, suffix: ' pts' },
    { label: 'Best weekend', value: me.bestWeekend?.points ?? 0, suffix: ' pts', sub: me.bestWeekend?.country },
  ]

  return (
    <div className="bg-track-gray rounded-2xl border border-blue-500/30 p-5 md:p-7 relative overflow-hidden">
      <div className="absolute -right-6 -top-10 font-display font-black italic text-[10rem] md:text-[14rem] leading-none text-white/[0.03] select-none pointer-events-none">
        P{me.rank}
      </div>
      <div className="relative grid md:grid-cols-[auto,1fr] gap-6 md:gap-10 items-center">
        <div className="text-center md:text-left">
          <div className="text-[10px] uppercase tracking-[0.3em] text-blue-400 font-bold">Final position</div>
          <div className="font-display font-black italic leading-none text-7xl md:text-8xl animate-pop">
            <span className={me.rank <= 3 ? PODIUM_TEXT[me.rank - 1] : 'text-white'}>P{me.rank}</span>
            <span className="text-2xl text-gray-600 not-italic"> / {total}</span>
          </div>
          <div className="mt-2 font-display font-black italic text-3xl text-motogp-red">
            <CountUp value={me.totalPoints} /> <span className="text-sm text-gray-500 not-italic">pts</span>
          </div>
          <div className="text-sm text-gray-300 mt-2 font-medium">{headline}</div>
          {delta !== 0 && (
            <div className={`mt-2 text-xs font-bold uppercase tracking-wider ${delta > 0 ? 'text-green-400' : 'text-red-500'}`}>
              {delta > 0 ? `▲ Championship bonus gained you ${delta} place${delta > 1 ? 's' : ''}` : `▼ Championship bonus cost you ${-delta} place${-delta > 1 ? 's' : ''}`}
            </div>
          )}
        </div>

        <div className="space-y-5">
          {/* Composition bar */}
          <div>
            <div className="flex h-3 rounded-full overflow-hidden bg-gray-900">
              {parts.map((p, i) => (
                <div
                  key={p.label}
                  className={`${p.color} animate-fade-up`}
                  style={{ width: `${(p.value / gross) * 100}%`, animationDelay: `${0.2 + i * 0.15}s` }}
                  title={`${p.label}: ${p.value} pts`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs">
              {parts.map(p => (
                <span key={p.label} className="flex items-center gap-1.5 text-gray-400">
                  <span className={`w-2 h-2 rounded-full ${p.color}`} />
                  {p.label} <span className="font-mono text-white">{p.value}</span>
                </span>
              ))}
              {me.penaltyPoints > 0 && (
                <span className={`flex items-center gap-1.5 ${PENALTY_TEXT}`}>
                  Penalties <span className="font-mono font-bold">−{me.penaltyPoints}</span>
                </span>
              )}
            </div>
          </div>

          {/* Stat tiles */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {stats.map((s, i) => (
              <div key={s.label} className="bg-black/30 rounded-lg border border-gray-800 p-3 animate-fade-up" style={{ animationDelay: `${0.3 + i * 0.1}s` }}>
                <div className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{s.label}</div>
                <div className="font-display font-black italic text-2xl text-white">
                  <CountUp value={s.value} delay={300 + i * 100} />{s.suffix && <span className="text-xs text-gray-500 not-italic">{s.suffix}</span>}
                </div>
                {s.sub && <div className="text-[10px] text-gray-500 uppercase tracking-wider truncate">{s.sub}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Championship verdict                                                */
/* ------------------------------------------------------------------ */

function ChampionshipVerdict({ recap, me }: { recap: SeasonRecap; me: PlayerSeason | undefined }) {
  const cols = me ? 'grid-cols-[auto,1fr,1fr,auto]' : 'grid-cols-[auto,1fr]'
  const nailedIt = recap.standings.filter(p => p.championshipPoints === 350).length
  return (
    <div className="bg-track-gray rounded-2xl border border-gray-800 overflow-hidden">
      <div className={`grid ${cols} text-[10px] uppercase tracking-widest text-gray-500 font-bold bg-black/40 border-b border-gray-800`}>
        <div className="px-3 py-2">Pos</div>
        <div className="px-3 py-2">MotoGP {recap.seasonYear}</div>
        {me && <div className="px-3 py-2">Your pick</div>}
        {me && <div className="px-3 py-2 text-right">Pts</div>}
      </div>
      {[0, 1, 2].map(i => {
        const actual = recap.championshipResults.find(r => r.position === i + 1)
        const pick = me?.championshipPicks[i]
        const exact = pick?.actualPosition === i + 1
        return (
          <div key={i} className={`grid ${cols} items-center border-b border-gray-800/60 last:border-0 animate-fade-up`} style={{ animationDelay: `${i * 0.12}s` }}>
            <div className="px-3 py-3 text-xl">{MEDALS[i]}</div>
            <div className="px-3 py-3 min-w-0">
              <div className="font-display font-black italic uppercase text-white truncate">{actual?.name ?? '—'}</div>
              <div className="text-[10px] text-gray-500 font-mono">#{actual?.number}</div>
            </div>
            {me && <div className="px-3 py-3 min-w-0">
              {pick?.rider ? (
                <>
                  <div className={`font-display font-black italic uppercase truncate ${exact ? 'text-green-400' : pick.actualPosition ? 'text-amber-400' : 'text-gray-500 line-through decoration-red-500/60'}`}>
                    {pick.rider.name} {exact && '✓'}
                  </div>
                  <div className="text-[10px] text-gray-500">
                    {exact ? 'Exact' : pick.actualPosition ? `Finished ${ORDINAL[pick.actualPosition - 1]}` : 'Off the podium'}
                  </div>
                </>
              ) : (
                <span className="text-gray-700">—</span>
              )}
            </div>}
            {me && <div className={`px-3 py-3 text-right font-display font-black italic text-xl ${pick?.points ? 'text-amber-300' : 'text-gray-700'}`}>
              +{pick?.points ?? 0}
            </div>}
          </div>
        )
      })}
      {!me && (
        <div className="px-4 py-3 bg-amber-400/5 border-t border-amber-400/20 text-xs text-gray-400">
          {nailedIt > 0
            ? <><span className="text-amber-300 font-bold">{nailedIt} player{nailedIt > 1 ? 's' : ''}</span> called the exact podium back in March (+350 pts).</>
            : <>Nobody called the exact podium this year.</>}
        </div>
      )}
      {me && (
        <div className="flex justify-between items-center px-4 py-3 bg-amber-400/5 border-t border-amber-400/20">
          <span className="text-xs uppercase tracking-widest text-gray-400 font-bold">Championship bonus</span>
          <span className="font-display font-black italic text-2xl text-amber-300">
            +<CountUp value={me.championshipPoints} /> <span className="text-xs text-gray-500 not-italic">/ 350</span>
          </span>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Final standings                                                     */
/* ------------------------------------------------------------------ */

function FinalStandings({ standings, currentPlayerId }: { standings: PlayerSeason[]; currentPlayerId: string }) {
  return (
    <div className="bg-track-gray rounded-2xl border border-gray-800 overflow-hidden">
      <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-black/40 text-[10px] uppercase text-gray-500 font-bold tracking-wider border-b border-gray-800">
        <div className="col-span-1 text-center">Pos</div>
        <div className="col-span-5 md:col-span-3">Player</div>
        <div className="hidden md:block md:col-span-2 text-right">Races</div>
        <div className="col-span-3 md:col-span-2 text-right">Bonus</div>
        <div className="hidden md:block md:col-span-1 text-right">Pen</div>
        <div className="col-span-3 md:col-span-2 text-right">Total</div>
        <div className="hidden md:block md:col-span-1 text-center" title="Places gained/lost with the championship bonus">±</div>
      </div>
      <div className="divide-y divide-gray-800">
        {standings.map((p, i) => {
          const isYou = p.id === currentPlayerId
          return (
            <div
              key={p.id}
              className={`grid grid-cols-12 gap-2 px-3 py-2.5 items-center animate-fade-up ${isYou ? YOU_ROW : i < 3 ? 'bg-gradient-to-r from-white/5 to-transparent' : ''}`}
              style={{ animationDelay: `${Math.min(i * 0.05, 0.8)}s` }}
            >
              <div className="col-span-1 text-center">
                <span className={`font-display font-black italic text-lg ${i < 3 ? PODIUM_TEXT[i] : 'text-gray-600'}`}>{p.rank}</span>
              </div>
              <div className="col-span-5 md:col-span-3 min-w-0">
                <div className={`font-bold uppercase text-sm truncate ${isYou ? YOU_TEXT : ''}`}>
                  {p.name} {i === 0 && '🏆'}
                </div>
              </div>
              <div className="hidden md:block md:col-span-2 text-right font-mono text-xs text-gray-400">{p.racePoints}</div>
              <div className={`col-span-3 md:col-span-2 text-right font-mono text-xs ${p.championshipPoints ? 'text-amber-300' : 'text-gray-700'}`}>
                {p.championshipPoints ? `+${p.championshipPoints}` : '—'}
              </div>
              <div className={`hidden md:block md:col-span-1 text-right font-mono text-xs ${p.penaltyPoints ? `${PENALTY_TEXT} font-bold` : 'text-gray-700'}`}>
                {p.penaltyPoints ? `−${p.penaltyPoints}` : '—'}
              </div>
              <div className="col-span-3 md:col-span-2 text-right font-display font-black italic text-xl text-motogp-red">{p.totalPoints}</div>
              <div className="hidden md:block md:col-span-1 text-center"><Movement p={p} /></div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Awards                                                              */
/* ------------------------------------------------------------------ */

function Awards({ recap, currentPlayerId }: { recap: SeasonRecap; currentPlayerId: string }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {recap.awards.map((a, i) => {
        const mine = a.winnerIds.includes(currentPlayerId)
        const names = a.winners.length > 3 ? `${a.winners.slice(0, 2).join(', ')} +${a.winners.length - 2}` : a.winners.join(', ')
        return (
          <div
            key={a.key}
            className={`group relative p-4 rounded-xl border bg-gradient-to-br from-gray-900 to-black overflow-hidden transition-transform hover:-translate-y-1 animate-fade-up ${mine ? 'border-blue-500/60 shadow-[0_0_25px_rgba(59,130,246,0.25)]' : 'border-gray-800 hover:border-gray-600'}`}
            style={{ animationDelay: `${i * 0.08}s` }}
            title={a.winners.join(', ')}
          >
            <div className="absolute -right-2 -top-3 text-6xl opacity-10 group-hover:opacity-25 group-hover:scale-110 transition-all">{a.emoji}</div>
            <div className="text-2xl mb-1">{a.emoji}</div>
            <div className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{a.title}</div>
            <div className={`font-display font-black italic uppercase text-lg leading-tight truncate ${mine ? YOU_TEXT : 'text-white'}`}>{names}</div>
            <div className="text-xs text-amber-300 font-mono mt-1">{a.value}</div>
            <div className="text-[10px] text-gray-600 mt-1">{a.blurb}</div>
            {mine && <div className="absolute top-2 right-2 text-[9px] uppercase tracking-widest font-bold text-blue-400">You!</div>}
          </div>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

/**
 * - variant "public" (home page, no login needed): champion, podium, standings,
 *   real MotoGP top 3, awards.
 * - variant "personal" (dashboard): the same, plus the player's own season,
 *   their championship pick and "you" highlights.
 */
export default function SeasonFinale({
  recap,
  currentPlayerId,
  variant = 'personal',
}: {
  recap: SeasonRecap
  currentPlayerId: string | null
  variant?: 'public' | 'personal'
}) {
  const { standings } = recap
  const champion = standings[0]
  const meId = currentPlayerId ?? ''
  const meAny = standings.find(p => p.id === meId)
  const me = variant === 'personal' ? meAny : undefined
  if (!champion) return null

  const margin = standings[1] ? champion.totalPoints - standings[1].totalPoints : 0

  return (
    <section className="mb-12 space-y-12">
      <Confetti storageKey={`season-finale-${recap.seasonYear}`} />

      {/* Hero */}
      <div className="relative rounded-3xl border border-amber-400/20 bg-gradient-to-b from-gray-900 via-black to-black overflow-hidden pb-0">
        <div className="chequered animate-flag h-4 opacity-80" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(251,191,36,0.18),_transparent_60%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,_rgba(204,0,0,0.15),_transparent_55%)] pointer-events-none" />

        <div className="relative px-4 md:px-10 pt-8 md:pt-10 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-motogp-red/20 border border-motogp-red/50 text-red-200 text-[10px] md:text-xs font-bold uppercase tracking-[0.3em] animate-fade-up">
            🏁 Season {recap.seasonYear} · Final classification
          </div>
          <h2 className="mt-4 font-display font-black italic uppercase leading-[0.9] text-4xl md:text-7xl transform -skew-x-6 animate-fade-up" style={{ animationDelay: '0.15s' }}>
            <span className="text-gold-shine animate-shine">{champion.name}</span>
            <br />
            <span className="text-white text-2xl md:text-4xl">is the {recap.seasonYear} champion</span>
          </h2>
          <p className="mt-3 text-gray-400 text-sm md:text-base animate-fade-up" style={{ animationDelay: '0.3s' }}>
            {recap.racesCompleted} rounds, {standings.length} players
            {margin > 0 && <> · won by <span className="text-white font-bold">{margin} pts</span></>}
          </p>

          <div className="mt-8 md:mt-10">
            <Podium top3={standings.slice(0, 3)} currentPlayerId={meId} />
          </div>
        </div>
        <div className="chequered h-3 opacity-60" />
      </div>

      {me && (
        <div>
          <SectionTitle bar="bg-blue-500">Your Season</SectionTitle>
          <YourSeason me={me} total={standings.length} />
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3">
          <SectionTitle>Final Standings</SectionTitle>
          <FinalStandings standings={standings} currentPlayerId={meId} />
          <p className="text-[11px] text-gray-600 mt-2">
            Total = race weekends (net of penalties) + championship prediction bonus. Ties broken by exact picks.
          </p>
        </div>
        <div className="lg:col-span-2">
          <SectionTitle bar="bg-amber-400">The Big Prediction</SectionTitle>
          <ChampionshipVerdict recap={recap} me={me} />
        </div>
      </div>

      {recap.awards.length > 0 && (
        <div>
          <SectionTitle bar="bg-violet-500">Season Awards</SectionTitle>
          <Awards recap={recap} currentPlayerId={meId} />
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        {variant === 'public' && (
          <Link
            href={meAny ? '/dashboard' : '/login'}
            className="px-6 py-3 bg-motogp-red hover:bg-white hover:text-black text-white font-black italic uppercase tracking-wider transform -skew-x-12 transition-all shadow-[0_0_20px_rgba(204,0,0,0.4)]"
          >
            <span className="inline-block skew-x-12">{meAny ? 'Your season on the dashboard →' : 'Log in to see your season →'}</span>
          </Link>
        )}
        <Link
          href="/leaderboard"
          className={variant === 'public'
            ? 'px-5 py-3 border border-gray-700 hover:border-white text-sm font-bold uppercase tracking-wider rounded-lg transition-colors'
            : 'px-6 py-3 bg-motogp-red hover:bg-white hover:text-black text-white font-black italic uppercase tracking-wider transform -skew-x-12 transition-all'}
        >
          {variant === 'public' ? 'Full season stats →' : <span className="inline-block skew-x-12">Full season stats →</span>}
        </Link>
        <ConfettiButton className="px-5 py-3 border border-gray-700 hover:border-amber-400 hover:text-amber-300 text-sm font-bold uppercase tracking-wider rounded-lg transition-colors">
          🎉 Pop the champagne again
        </ConfettiButton>
      </div>
    </section>
  )
}
