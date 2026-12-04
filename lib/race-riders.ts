import type { SupabaseClient } from '@supabase/supabase-js'
import type { Rider } from '@/types'

export const MIN_RACE_RIDERS = 7

/**
 * Riders available for a race. If the admin saved a list for the race, that
 * list is returned; otherwise every active rider (the 2026 behaviour).
 */
export async function getRaceRiders(
  supabase: SupabaseClient,
  raceId: string
): Promise<{ riders: Rider[]; isCustom: boolean }> {
  const { data: rows } = await supabase
    .from('race_riders')
    .select('riders(*)')
    .eq('race_id', raceId)

  const custom = ((rows || []) as unknown as { riders: Rider | null }[])
    .map((r) => r.riders)
    .filter((r): r is Rider => Boolean(r))

  if (custom.length > 0) {
    return { riders: custom.sort((a, b) => a.number - b.number), isCustom: true }
  }

  const { data: active } = await supabase
    .from('riders')
    .select('*')
    .eq('active', true)
    .order('number', { ascending: true })

  return { riders: (active || []) as Rider[], isCustom: false }
}

/**
 * Replace a race's rider list. An empty list resets the race to the default
 * (all active riders). Returns an error message, or null on success.
 */
export async function setRaceRiders(
  service: SupabaseClient,
  raceId: string,
  riderIds: string[]
): Promise<{ error: string; status: number } | null> {
  const ids = [...new Set(riderIds)]

  if (ids.length > 0) {
    if (ids.length < MIN_RACE_RIDERS) {
      return { error: `A race needs at least ${MIN_RACE_RIDERS} riders`, status: 400 }
    }

    const { data: found } = await service.from('riders').select('id').in('id', ids)
    if ((found || []).length !== ids.length) {
      return { error: 'Some riders do not exist', status: 400 }
    }

    // Riders already chosen for the Glorious 7 must stay in the list.
    const { data: g7 } = await service
      .from('race_glorious_riders')
      .select('rider_id, riders(name, number)')
      .eq('race_id', raceId)

    const missing = ((g7 || []) as unknown as { rider_id: string; riders: { name: string; number: number } | null }[])
      .filter((g) => !ids.includes(g.rider_id))
    if (missing.length > 0) {
      const names = missing.map((g) => (g.riders ? `#${g.riders.number} ${g.riders.name}` : g.rider_id))
      return {
        error: `Remove these from the Glorious 7 first: ${names.join(', ')}`,
        status: 400,
      }
    }
  }

  const { error: delError } = await service.from('race_riders').delete().eq('race_id', raceId)
  if (delError) return { error: 'Failed to update race riders', status: 500 }

  if (ids.length > 0) {
    const { error: insError } = await service
      .from('race_riders')
      .insert(ids.map((rider_id) => ({ race_id: raceId, rider_id })))
    if (insError) return { error: 'Failed to update race riders', status: 500 }
  }

  return null
}

/**
 * Check that submitted picks belong to the race: sprint/race picks must be in
 * the race's rider list, Glorious 7 picks in the race's Glorious 7.
 * Returns an error message, or null if valid.
 */
export async function validatePredictionRiders(
  supabase: SupabaseClient,
  raceId: string,
  picks: { topIds: string[]; gloriousIds: string[] }
): Promise<string | null> {
  const { riders } = await getRaceRiders(supabase, raceId)
  const allowed = new Set(riders.map((r) => r.id))
  if (picks.topIds.some((id) => !allowed.has(id))) {
    return 'One or more selected riders are not entered in this race'
  }

  const gloriousIds = picks.gloriousIds.filter(Boolean)
  if (gloriousIds.length > 0) {
    const { data: g7 } = await supabase
      .from('race_glorious_riders')
      .select('rider_id')
      .eq('race_id', raceId)
    const g7Ids = new Set((g7 || []).map((g: { rider_id: string }) => g.rider_id))
    if (gloriousIds.some((id) => !g7Ids.has(id))) {
      return 'One or more Glorious 7 picks are not in this race\'s Glorious 7'
    }
  }
  return null
}
