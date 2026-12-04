import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { requireAdmin } from '@/lib/auth'
import { replaceResults, deleteRaceResults, markCompletedIfComplete } from '@/lib/race-results-store'

/**
 * POST /api/admin/results
 * Save race results (sprint and/or race)
 *
 * Request body:
 * {
 *   raceId: string;
 *   sprintResults?: Array<{position: number, riderId: string}>;
 *   raceResults?: Array<{position: number, riderId: string}>;
 *   raceCancelled?: boolean; // Grand Prix cancelled: Sprint only, raceResults ignored
 * }
 *
 * This endpoint:
 * 1. Checks admin authentication
 * 2. Validates results (no duplicates, sequential positions)
 * 3. Deletes existing results for the race (allows recalculation)
 * 4. Inserts new results
 * 5. Updates race status to 'completed' if both sprint and race submitted,
 *    or if the Grand Prix is cancelled and sprint results exist
 */
export async function POST(request: NextRequest) {
  try {
    // Check admin authentication
    const admin = await requireAdmin()
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const supabase = await createClient()
    const body = await request.json()
    const { raceId, sprintResults } = body
    const raceCancelled = body.raceCancelled === true
    // A cancelled Grand Prix has no main race, so any race results sent are ignored
    const raceResults = raceCancelled ? undefined : body.raceResults

    // Validate request
    if (!raceId) {
      return NextResponse.json({ error: 'raceId is required' }, { status: 400 })
    }

    if (raceCancelled && (!Array.isArray(sprintResults) || sprintResults.length === 0)) {
      return NextResponse.json(
        { error: 'sprintResults are required when the Grand Prix is cancelled' },
        { status: 400 }
      )
    }

    if (!sprintResults && !raceResults) {
      return NextResponse.json(
        { error: 'At least one of sprintResults or raceResults is required' },
        { status: 400 }
      )
    }

    // Verify race exists
    const { data: race, error: raceError } = await supabase
      .from('races')
      .select('id, name')
      .eq('id', raceId)
      .single()

    if (raceError || !race) {
      return NextResponse.json({ error: 'Race not found' }, { status: 404 })
    }

    let sprintCount = 0
    let raceCount = 0

    if (sprintResults && Array.isArray(sprintResults) && sprintResults.length > 0) {
      const outcome = await replaceResults(supabase, raceId, 'sprint', sprintResults)
      if (!outcome.ok) {
        return NextResponse.json({ error: outcome.error }, { status: outcome.status })
      }
      sprintCount = outcome.count
    }

    if (raceResults && Array.isArray(raceResults) && raceResults.length > 0) {
      const outcome = await replaceResults(supabase, raceId, 'race', raceResults)
      if (!outcome.ok) {
        return NextResponse.json({ error: outcome.error }, { status: outcome.status })
      }
      raceCount = outcome.count
    }

    // Stale race results from an earlier save would otherwise still be scored
    if (raceCancelled) {
      const outcome = await deleteRaceResults(supabase, raceId)
      if (!outcome.ok) {
        return NextResponse.json({ error: outcome.error }, { status: outcome.status })
      }
    }

    // Update race status to completed if both sprint and race results now exist in DB
    // (or sprint only when the Grand Prix is cancelled)
    const { failed: statusUpdateFailed } = await markCompletedIfComplete(
      supabase,
      createServiceClient(),
      raceId,
      raceCancelled
    )

    return NextResponse.json({
      success: true,
      message: 'Race results saved successfully',
      sprintResultsCount: sprintCount,
      raceResultsCount: raceCount,
      raceCancelled,
      ...(statusUpdateFailed && { statusUpdateFailed: true }),
    })
  } catch (error) {
    console.error('Unexpected error in results API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
