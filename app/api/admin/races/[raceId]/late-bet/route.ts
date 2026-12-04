import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { requireAdmin } from '@/lib/auth'
import { validatePredictionRiders } from '@/lib/race-riders'
import { calculateAndSaveRaceScores } from '@/lib/score-runner'
import { isPastDeadline, raceIdsToRecalculate, validateLateBetPicks, type LateBetPicks } from '@/lib/late-bets'

/**
 * POST /api/admin/races/[raceId]/late-bet
 * Enter a bet on a player's behalf after the deadline (sent by message).
 * Always saved as late; the existing penalty logic applies at scoring time.
 * Body: { playerId, replace?, ...LateBetPicks }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ raceId: string }> }
) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }
    const { raceId } = await params
    const body = (await request.json()) as Partial<LateBetPicks> & {
      playerId?: string
      replace?: boolean
    }

    const pickError = validateLateBetPicks(body)
    if (pickError) {
      return NextResponse.json({ error: pickError }, { status: 400 })
    }
    if (!body.playerId) {
      return NextResponse.json({ error: 'playerId is required' }, { status: 400 })
    }

    const service = createServiceClient()

    const { data: race } = await service
      .from('races')
      .select('id, round_number, fp1_datetime')
      .eq('id', raceId)
      .single()
    if (!race) {
      return NextResponse.json({ error: 'Race not found' }, { status: 404 })
    }

    if (!isPastDeadline(new Date(), new Date(race.fp1_datetime))) {
      return NextResponse.json(
        { error: 'FP1 has not started yet — the player can still submit their own bet' },
        { status: 400 }
      )
    }

    const { data: player } = await service
      .from('players')
      .select('id, name')
      .eq('id', body.playerId)
      .single()
    if (!player || player.name.toLowerCase() === 'admin') {
      return NextResponse.json({ error: 'Invalid player' }, { status: 400 })
    }

    const riderError = await validatePredictionRiders(service, raceId, {
      topIds: [
        body.sprint1stId!, body.sprint2ndId!, body.sprint3rdId!,
        body.race1stId!, body.race2ndId!, body.race3rdId!,
      ],
      gloriousIds: [body.glorious1stId ?? '', body.glorious2ndId ?? '', body.glorious3rdId ?? ''],
    })
    if (riderError) {
      return NextResponse.json({ error: riderError }, { status: 400 })
    }

    const { data: existing } = await service
      .from('race_predictions')
      .select('id')
      .eq('player_id', player.id)
      .eq('race_id', raceId)
      .maybeSingle()
    if (existing && !body.replace) {
      return NextResponse.json(
        { error: `${player.name} already has a bet for this race`, exists: true },
        { status: 409 }
      )
    }

    const { data: prediction, error: saveError } = await service
      .from('race_predictions')
      .upsert(
        {
          player_id: player.id,
          race_id: raceId,
          sprint_1st_id: body.sprint1stId,
          sprint_2nd_id: body.sprint2ndId,
          sprint_3rd_id: body.sprint3rdId,
          race_1st_id: body.race1stId,
          race_2nd_id: body.race2ndId,
          race_3rd_id: body.race3rdId,
          glorious_1st_id: body.glorious1stId || null,
          glorious_2nd_id: body.glorious2ndId || null,
          glorious_3rd_id: body.glorious3rdId || null,
          is_late: true,
          submitted_at: new Date().toISOString(),
        },
        { onConflict: 'player_id,race_id' }
      )
      .select()
      .single()
    if (saveError) {
      console.error('Late bet save error:', saveError)
      return NextResponse.json({ error: 'Failed to save late bet' }, { status: 500 })
    }

    // Later offense numbers shift, so re-score this race and every later one with results.
    // position = 1 gives at most one row per race and result type (avoids the row cap)
    const [{ data: races, error: racesError }, { data: resultRows, error: resultsError }] =
      await Promise.all([
        service.from('races').select('id, round_number'),
        service.from('race_results').select('race_id').eq('position', 1),
      ])
    if (racesError || resultsError) {
      return NextResponse.json({
        success: true,
        prediction,
        recalculated: [],
        warning: 'Bet saved, but scores could not be recalculated — use "Recalculate all" in the admin dashboard',
      })
    }
    const resultRaceIds = [...new Set((resultRows || []).map((r: { race_id: string }) => r.race_id))]
    const toRecalculate = raceIdsToRecalculate(races || [], resultRaceIds, race.round_number)

    const recalculated: { raceId: string; error?: string }[] = []
    for (const id of toRecalculate) {
      const result = await calculateAndSaveRaceScores(id, service)
      recalculated.push({ raceId: id, ...(result.error ? { error: result.error } : {}) })
    }

    return NextResponse.json({ success: true, prediction, recalculated })
  } catch (error) {
    console.error('Error saving late bet:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
