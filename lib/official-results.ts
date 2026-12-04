import type { SupabaseClient } from '@supabase/supabase-js'
import {
  MotoGPAPI,
  MOTOGP_CATEGORY_ID,
  type MotoGPClassificationEntry,
} from '@/lib/motogp-api'
import type { ResultRow } from '@/lib/race-results-store'

interface RiderRow {
  id: string
  name: string
  number: number
  team: string | null
  active: boolean
  external_id: string | null
}

export interface OfficialResults {
  /** Matched sprint classification, or null when not available (yet) */
  sprint: ResultRow[] | null
  /** Matched main race classification, or null when not available (yet) */
  race: ResultRow[] | null
  /** Riders referenced by the rows (matched or newly created), for display */
  riders: RiderRow[]
  /** Names of riders that were created (or would be, in dry-run) */
  createdRiders: string[]
  warnings: string[]
}

export interface FetchOfficialOptions {
  /** Skip every write (rider creation / external_id backfill) */
  dryRun?: boolean
  /** Only fetch these result types (default: both) */
  types?: Array<'sprint' | 'race'>
}

interface RaceRef {
  name: string
  external_id: string | null
  race_date: string
}

const SESSION_TYPE = { sprint: 'SPR', race: 'RAC' } as const

/**
 * Fetch the official sprint and race classifications of a race from the MotoGP API
 * and map them onto our `riders` table.
 *
 * Rider matching: riders_api_uuid -> external_id, then rider number (backfilling the
 * external_id when empty). Unknown riders (wildcards, replacements) are created as
 * inactive, so they do not appear in prediction dropdowns. `writer` must bypass RLS
 * (service client).
 */
export async function fetchOfficialResults(
  writer: SupabaseClient,
  race: RaceRef,
  options: FetchOfficialOptions = {}
): Promise<OfficialResults> {
  const { dryRun = false, types = ['sprint', 'race'] } = options
  const out: OfficialResults = { sprint: null, race: null, riders: [], createdRiders: [], warnings: [] }

  if (!race.external_id) {
    out.warnings.push(`${race.name}: no MotoGP event id (external_id) — run the race sync first`)
    return out
  }

  const year = new Date(race.race_date).getUTCFullYear()

  let sessions
  try {
    sessions = await MotoGPAPI.getSessions(race.external_id, MOTOGP_CATEGORY_ID)
  } catch (err) {
    out.warnings.push(`Could not load sessions: ${err instanceof Error ? err.message : String(err)}`)
    return out
  }

  const { data: riderData, error: ridersError } = await writer.from('riders').select('*')
  if (ridersError || !riderData) {
    out.warnings.push('Could not load riders table')
    return out
  }
  const known = riderData as RiderRow[]
  const byExternalId = new Map(known.filter((r) => r.external_id).map((r) => [r.external_id!, r]))
  const byNumber = new Map(known.map((r) => [r.number, r]))
  const used = new Map<string, RiderRow>()

  for (const type of types) {
    const label = type === 'sprint' ? 'Sprint' : 'Race'
    const session = sessions.find((s) => s.type === SESSION_TYPE[type])
    if (!session) {
      out.warnings.push(`${label}: no session found`)
      continue
    }
    if (session.status !== 'FINISHED') {
      out.warnings.push(`${label}: not finished yet`)
      continue
    }

    let entries: MotoGPClassificationEntry[]
    try {
      const data = await MotoGPAPI.getSessionClassification(session.id, year, false)
      entries = (data.classification ?? [])
        .filter((e) => typeof e.position === 'number')
        .sort((a, b) => a.position! - b.position!)
    } catch (err) {
      out.warnings.push(`${label}: ${err instanceof Error ? err.message : String(err)}`)
      continue
    }

    if (entries.length === 0) {
      out.warnings.push(`${label}: classification is empty`)
      continue
    }

    const rows: ResultRow[] = []
    let usable = true

    for (const entry of entries) {
      const apiId = entry.rider.riders_api_uuid
      let rider = byExternalId.get(apiId)

      if (!rider) {
        const sameNumber = byNumber.get(entry.rider.number)
        if (sameNumber && !sameNumber.external_id) {
          // Existing manual row: link it to the API rider
          if (!dryRun) {
            const { error } = await writer
              .from('riders')
              .update({ external_id: apiId })
              .eq('id', sameNumber.id)
            if (error) {
              out.warnings.push(`${label}: could not link ${entry.rider.full_name}`)
              usable = false
              break
            }
          }
          sameNumber.external_id = apiId
          byExternalId.set(apiId, sameNumber)
          rider = sameNumber
        } else if (sameNumber) {
          out.warnings.push(
            `${label}: #${entry.rider.number} ${entry.rider.full_name} clashes with existing rider ${sameNumber.name} — fix manually`
          )
          usable = false
          break
        } else {
          const created: RiderRow = {
            id: `dry-run-${apiId}`,
            name: entry.rider.full_name,
            number: entry.rider.number,
            team: entry.team?.name ?? null,
            active: false,
            external_id: apiId,
          }
          if (!dryRun) {
            const { data, error } = await writer
              .from('riders')
              .insert({
                name: created.name,
                number: created.number,
                team: created.team,
                active: false,
                external_id: apiId,
              })
              .select('*')
              .single()
            if (error || !data) {
              out.warnings.push(`${label}: could not create rider ${created.name}`)
              usable = false
              break
            }
            created.id = (data as RiderRow).id
          }
          out.createdRiders.push(`${created.name} (#${created.number})`)
          byExternalId.set(apiId, created)
          byNumber.set(created.number, created)
          rider = created
        }
      }

      used.set(rider.id, rider)
      rows.push({ position: rows.length + 1, riderId: rider.id })
    }

    if (!usable) continue

    if (entries[entries.length - 1].position !== entries.length) {
      out.warnings.push(`${label}: API positions have gaps (e.g. disqualification) — renumbered sequentially`)
    }

    out[type] = rows
  }

  out.riders = [...used.values()]
  return out
}
