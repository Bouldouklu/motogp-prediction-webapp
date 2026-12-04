'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Rider } from '@/types'

interface Props {
  raceId: string
  allRiders: Rider[]
  /** Saved list for this race; empty when the race uses the default. */
  initialRiderIds: string[]
  /** Active riders, used when the race has no custom list. */
  defaultRiderIds: string[]
  isCustom: boolean
}

export default function RaceRidersPanel({
  raceId,
  allRiders,
  initialRiderIds,
  defaultRiderIds,
  isCustom,
}: Props) {
  const router = useRouter()
  const [riders, setRiders] = useState<Rider[]>(allRiders)
  const [selected, setSelected] = useState<Set<string>>(
    new Set(isCustom ? initialRiderIds : defaultRiderIds)
  )
  const [custom, setCustom] = useState(isCustom)
  const [filter, setFilter] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [newName, setNewName] = useState('')
  const [newNumber, setNewNumber] = useState('')
  const [newTeam, setNewTeam] = useState('')
  const [adding, setAdding] = useState(false)

  const q = filter.trim().toLowerCase()
  const visible = riders.filter(
    (r) => !q || r.name.toLowerCase().includes(q) || String(r.number).includes(q)
  )

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const save = async (riderIds: string[]) => {
    setSaving(true)
    setMessage(null)
    try {
      const res = await fetch(`/api/admin/races/${raceId}/riders`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ riderIds }),
      })
      const data = await res.json()
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Failed to save' })
        return false
      }
      router.refresh()
      return true
    } catch {
      setMessage({ type: 'error', text: 'Network error' })
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleSave = async () => {
    if (await save([...selected])) {
      setCustom(true)
      setMessage({ type: 'success', text: `Saved ${selected.size} riders for this race` })
    }
  }

  const handleReset = async () => {
    if (await save([])) {
      setCustom(false)
      setSelected(new Set(defaultRiderIds))
      setMessage({ type: 'success', text: 'Reset to all active riders' })
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setAdding(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/riders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, number: Number(newNumber), team: newTeam }),
      })
      const data = await res.json()
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Failed to add rider' })
        return
      }
      const rider = data.rider as Rider
      setRiders((prev) => [...prev, rider].sort((a, b) => a.number - b.number))
      setSelected((prev) => new Set(prev).add(rider.id))
      setNewName('')
      setNewNumber('')
      setNewTeam('')
      setMessage({ type: 'success', text: `${rider.name} added. Click Save to apply.` })
    } catch {
      setMessage({ type: 'error', text: 'Network error' })
    } finally {
      setAdding(false)
    }
  }

  const input =
    'px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100'

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          Riders for this race ({selected.size})
        </h2>
        <span
          className={`text-xs px-2 py-1 rounded ${
            custom
              ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
              : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
          }`}
        >
          {custom ? 'Custom list' : 'Default: active riders'}
        </span>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
        Players pick from these riders. Set this before the Glorious 7. Greyed riders are inactive
        (wildcards, replacements).
      </p>

      <input
        type="text"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter by name or number"
        className={`${input} w-full sm:w-64 mb-3`}
      />

      <div className="flex flex-wrap gap-2 mb-4 max-h-64 overflow-y-auto">
        {visible.map((r) => {
          const on = selected.has(r.id)
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => toggle(r.id)}
              aria-pressed={on}
              title={r.team}
              className={`px-2.5 py-1.5 rounded-lg border text-xs text-left transition-colors ${
                on
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-blue-400'
              } ${!r.active ? 'opacity-70 italic' : ''}`}
            >
              <span className="font-mono font-bold mr-1">#{r.number}</span>
              {r.name}
            </button>
          )
        })}
        {visible.length === 0 && (
          <p className="text-sm text-gray-500 dark:text-gray-400">No rider matches.</p>
        )}
      </div>

      <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-2 mb-4">
        <input
          className={`${input} w-44`}
          placeholder="Name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          required
        />
        <input
          className={`${input} w-20`}
          placeholder="Number"
          type="number"
          min={1}
          value={newNumber}
          onChange={(e) => setNewNumber(e.target.value)}
          required
        />
        <input
          className={`${input} w-48`}
          placeholder="Team"
          value={newTeam}
          onChange={(e) => setNewTeam(e.target.value)}
        />
        <button
          type="submit"
          disabled={adding}
          className="px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
        >
          {adding ? 'Adding…' : 'Add rider'}
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={handleReset}
          disabled={saving || !custom}
          className="px-4 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
        >
          Reset to default
        </button>
      </div>

      {message && (
        <p
          className={`mt-3 text-sm ${
            message.type === 'error'
              ? 'text-red-700 dark:text-red-300'
              : 'text-green-700 dark:text-green-300'
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  )
}
