import type { SupabaseClient } from '@supabase/supabase-js'
import { validateRaceResults, type RaceResult } from '@/lib/scoring'

export type ResultType = 'sprint' | 'race'

export interface ResultRow {
  position: number
  riderId: string
}

export type StoreOutcome =
  | { ok: true; count: number }
  | { ok: false; error: string; status: number }

const TYPE_LABEL: Record<ResultType, string> = { sprint: 'Sprint', race: 'Race' }

/**
 * Validate and replace the stored results of one type (sprint or race) for a race:
 * checks positions, checks the rider IDs exist, deletes the old rows, inserts the new ones.
 */
export async function replaceResults(
  supabase: SupabaseClient,
  raceId: string,
  type: ResultType,
  rows: ResultRow[]
): Promise<StoreOutcome> {
  const formatted: RaceResult[] = rows.map((r) => ({
    id: '',
    race_id: raceId,
    result_type: type,
    position: r.position,
    rider_id: r.riderId,
  }))

  const validation = validateRaceResults(formatted)
  if (!validation.valid) {
    return { ok: false, error: `${TYPE_LABEL[type]} results validation failed: ${validation.error}`, status: 400 }
  }

  const riderIds = rows.map((r) => r.riderId)
  const { data: riders, error: ridersError } = await supabase
    .from('riders')
    .select('id')
    .in('id', riderIds)

  if (ridersError || !riders || riders.length !== riderIds.length) {
    return { ok: false, error: 'One or more rider IDs are invalid', status: 400 }
  }

  const { error: deleteError } = await supabase
    .from('race_results')
    .delete()
    .eq('race_id', raceId)
    .eq('result_type', type)

  if (deleteError) {
    console.error(`Error deleting existing ${type} results:`, deleteError)
    return { ok: false, error: `Failed to delete existing ${type} results`, status: 500 }
  }

  const { error: insertError } = await supabase.from('race_results').insert(
    rows.map((r) => ({
      race_id: raceId,
      result_type: type,
      position: r.position,
      rider_id: r.riderId,
    }))
  )

  if (insertError) {
    console.error(`Error inserting ${type} results:`, insertError)
    return { ok: false, error: `Failed to save ${type} results`, status: 500 }
  }

  return { ok: true, count: rows.length }
}

/**
 * Remove the stored main race results (used for a cancelled Grand Prix, so stale
 * race results from an earlier save are not scored).
 */
export async function deleteRaceResults(
  supabase: SupabaseClient,
  raceId: string
): Promise<StoreOutcome> {
  const { error } = await supabase
    .from('race_results')
    .delete()
    .eq('race_id', raceId)
    .eq('result_type', 'race')

  if (error) {
    console.error('Error deleting race results for cancelled Grand Prix:', error)
    return { ok: false, error: 'Failed to delete existing race results', status: 500 }
  }
  return { ok: true, count: 0 }
}

/** Which result types currently have rows for a race. */
export async function getStoredResultTypes(
  supabase: SupabaseClient,
  raceId: string
): Promise<{ hasSprint: boolean; hasRace: boolean }> {
  const { data } = await supabase
    .from('race_results')
    .select('result_type')
    .eq('race_id', raceId)

  return {
    hasSprint: !!data?.some((r) => r.result_type === 'sprint'),
    hasRace: !!data?.some((r) => r.result_type === 'race'),
  }
}

/**
 * Set the race status to 'completed' once sprint and race results exist
 * (or sprint only when the Grand Prix is cancelled).
 * `writer` should be a client allowed to update `races` (the service client).
 * Returns false only when the update itself failed.
 */
export async function markCompletedIfComplete(
  reader: SupabaseClient,
  writer: SupabaseClient,
  raceId: string,
  raceCancelled: boolean
): Promise<{ completed: boolean; failed: boolean }> {
  const { hasSprint, hasRace } = await getStoredResultTypes(reader, raceId)

  if (!(hasSprint && (hasRace || raceCancelled))) {
    return { completed: false, failed: false }
  }

  const { error } = await writer.from('races').update({ status: 'completed' }).eq('id', raceId)
  if (error) {
    console.error('Error updating race status to completed:', error)
    return { completed: false, failed: true }
  }
  return { completed: true, failed: false }
}
