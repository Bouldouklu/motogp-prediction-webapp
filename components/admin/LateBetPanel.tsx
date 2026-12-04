'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import RiderSelect from '@/components/RiderSelect'
import { validateLateBetPicks } from '@/lib/late-bets'
import type { Rider } from '@/types'

interface Props {
  raceId: string
  riders: Rider[]
  gloriousRiders: Rider[]
  players: { id: string; name: string }[]
  existingBetPlayerIds: string[]
}

const EMPTY = { s1: '', s2: '', s3: '', r1: '', r2: '', r3: '', g1: '', g2: '', g3: '' }

export default function LateBetPanel({
  raceId,
  riders,
  gloriousRiders,
  players,
  existingBetPlayerIds,
}: Props) {
  const router = useRouter()
  const [playerId, setPlayerId] = useState('')
  const [picks, setPicks] = useState(EMPTY)
  const [replace, setReplace] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const hasExisting = existingBetPlayerIds.includes(playerId)
  const set = (key: keyof typeof EMPTY) => (value: string) =>
    setPicks((p) => ({ ...p, [key]: value }))
  const dup = (ids: string[], id: string) => id !== '' && ids.filter((x) => x === id).length > 1

  const sprint = [picks.s1, picks.s2, picks.s3]
  const race = [picks.r1, picks.r2, picks.r3]
  const glorious = [picks.g1, picks.g2, picks.g3]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)

    const body = {
      playerId,
      replace,
      sprint1stId: picks.s1,
      sprint2ndId: picks.s2,
      sprint3rdId: picks.s3,
      race1stId: picks.r1,
      race2ndId: picks.r2,
      race3rdId: picks.r3,
      glorious1stId: picks.g1,
      glorious2ndId: picks.g2,
      glorious3rdId: picks.g3,
    }

    if (!playerId) {
      setMessage({ type: 'error', text: 'Choose a player' })
      return
    }
    const invalid = validateLateBetPicks(body)
    if (invalid) {
      setMessage({ type: 'error', text: invalid })
      return
    }
    if (hasExisting && !replace) {
      setMessage({ type: 'error', text: 'Tick "Replace existing bet" to overwrite it' })
      return
    }

    setSaving(true)
    try {
      const res = await fetch(`/api/admin/races/${raceId}/late-bet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Failed to save late bet' })
        return
      }
      if (data.warning) {
        setMessage({ type: 'error', text: data.warning })
        router.refresh()
        return
      }
      const recalculated = (data.recalculated || []) as { raceId: string; error?: string }[]
      const failed = recalculated.filter((r) => r.error)
      setMessage({
        type: failed.length > 0 ? 'error' : 'success',
        text:
          `Late bet saved. ${recalculated.length - failed.length} race(s) recalculated.` +
          (failed.length > 0 ? ` ${failed.length} could not be recalculated: ${failed[0].error}` : ''),
      })
      setPicks(EMPTY)
      setReplace(false)
      router.refresh()
    } catch {
      setMessage({ type: 'error', text: 'Network error' })
    } finally {
      setSaving(false)
    }
  }

  const input =
    'px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100'

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-1">Add late bet</h2>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
        For a bet a player sent by message after the deadline. It is saved as late, so the late
        penalty applies automatically.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <select
          value={playerId}
          onChange={(e) => setPlayerId(e.target.value)}
          className={input}
          aria-label="Player"
        >
          <option value="">Choose a player…</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        {hasExisting && (
          <label className="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-300">
            <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
            This player already has a bet for this race. Replace existing bet
          </label>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['s1', 's2', 's3'] as const).map((k, i) => (
            <RiderSelect key={k} label={`Sprint ${i + 1}`} riders={riders} value={picks[k]}
              onChange={set(k)} isDuplicate={dup(sprint, picks[k])} />
          ))}
          {(['r1', 'r2', 'r3'] as const).map((k, i) => (
            <RiderSelect key={k} label={`Race ${i + 1}`} riders={riders} value={picks[k]}
              onChange={set(k)} isDuplicate={dup(race, picks[k])} />
          ))}
          {gloriousRiders.length > 0 &&
            (['g1', 'g2', 'g3'] as const).map((k, i) => (
              <RiderSelect key={k} label={`Glorious 7 – ${i + 1}`} riders={gloriousRiders}
                value={picks[k]} onChange={set(k)} isDuplicate={dup(glorious, picks[k])}
                required={false} />
            ))}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save late bet'}
          </button>
          {message && (
            <span
              className={`text-sm ${
                message.type === 'success'
                  ? 'text-green-600 dark:text-green-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {message.text}
            </span>
          )}
        </div>
      </form>
    </div>
  )
}
