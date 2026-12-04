import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { isLateSubmission } from '@/lib/scoring'
import { validatePredictionRiders } from '@/lib/race-riders'

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const {
      raceId,
      sprint1stId,
      sprint2ndId,
      sprint3rdId,
      race1stId,
      race2ndId,
      race3rdId,
      glorious1stId,
      glorious2ndId,
      glorious3rdId,
    } = await request.json()

    // Validate required fields — Sprint + Race top 3 are mandatory, G7 is optional
    if (!raceId || !sprint1stId || !sprint2ndId || !sprint3rdId ||
      !race1stId || !race2ndId || !race3rdId) {
      return NextResponse.json(
        { error: 'Sprint and Race top 3 predictions are required' },
        { status: 400 }
      )
    }

    const gloriousFilled = [glorious1stId, glorious2ndId, glorious3rdId].filter(Boolean)
    if (gloriousFilled.length > 0 && gloriousFilled.length < 3) {
      return NextResponse.json(
        { error: 'Either fill all 3 Glorious 7 picks or leave all empty' },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    // Fetch race to check deadline
    const { data: race } = await supabase
      .from('races')
      .select('fp1_datetime')
      .eq('id', raceId)
      .single()

    if (!race) {
      return NextResponse.json({ error: 'Race not found' }, { status: 404 })
    }

    const FP1_DURATION_MS = 45 * 60 * 1000
    const fp1Start = new Date(race.fp1_datetime)
    const fp1End = new Date(fp1Start.getTime() + FP1_DURATION_MS)
    const now = new Date()

    if (now > fp1End) {
      return NextResponse.json(
        { error: 'Prediction window has closed' },
        { status: 400 }
      )
    }

    const riderError = await validatePredictionRiders(supabase, raceId, {
      topIds: [sprint1stId, sprint2ndId, sprint3rdId, race1stId, race2ndId, race3rdId],
      gloriousIds: [glorious1stId, glorious2ndId, glorious3rdId],
    })
    if (riderError) {
      return NextResponse.json({ error: riderError }, { status: 400 })
    }

    const late = isLateSubmission(now, fp1Start)

    // Insert prediction with top 3 for sprint and race
    const { data, error } = await supabase
      .from('race_predictions')
      .insert({
        player_id: user.id,
        race_id: raceId,
        sprint_1st_id: sprint1stId,
        sprint_2nd_id: sprint2ndId,
        sprint_3rd_id: sprint3rdId,
        race_1st_id: race1stId,
        race_2nd_id: race2ndId,
        race_3rd_id: race3rdId,
        glorious_1st_id: glorious1stId || null,
        glorious_2nd_id: glorious2ndId || null,
        glorious_3rd_id: glorious3rdId || null,
        is_late: late,
      })
      .select()
      .single()

    if (error) {
      console.error('Insert error:', error)
      return NextResponse.json(
        { error: 'Failed to save prediction' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      prediction: data,
    })
  } catch (error) {
    console.error('Prediction error:', error)
    return NextResponse.json(
      { error: 'An error occurred while saving prediction' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const {
      raceId,
      sprint1stId,
      sprint2ndId,
      sprint3rdId,
      race1stId,
      race2ndId,
      race3rdId,
      glorious1stId,
      glorious2ndId,
      glorious3rdId,
    } = await request.json()

    // Validate required fields — Sprint + Race top 3 are mandatory, G7 is optional
    if (!raceId || !sprint1stId || !sprint2ndId || !sprint3rdId ||
      !race1stId || !race2ndId || !race3rdId) {
      return NextResponse.json(
        { error: 'Sprint and Race top 3 predictions are required' },
        { status: 400 }
      )
    }

    const gloriousFilled = [glorious1stId, glorious2ndId, glorious3rdId].filter(Boolean)
    if (gloriousFilled.length > 0 && gloriousFilled.length < 3) {
      return NextResponse.json(
        { error: 'Either fill all 3 Glorious 7 picks or leave all empty' },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    // Fetch race to check deadline
    const { data: race } = await supabase
      .from('races')
      .select('fp1_datetime')
      .eq('id', raceId)
      .single()

    if (!race) {
      return NextResponse.json({ error: 'Race not found' }, { status: 404 })
    }

    const FP1_DURATION_MS = 45 * 60 * 1000
    const fp1Start = new Date(race.fp1_datetime)
    const fp1End = new Date(fp1Start.getTime() + FP1_DURATION_MS)
    const now = new Date()

    if (now > fp1End) {
      return NextResponse.json(
        { error: 'Prediction window has closed' },
        { status: 400 }
      )
    }

    const riderError = await validatePredictionRiders(supabase, raceId, {
      topIds: [sprint1stId, sprint2ndId, sprint3rdId, race1stId, race2ndId, race3rdId],
      gloriousIds: [glorious1stId, glorious2ndId, glorious3rdId],
    })
    if (riderError) {
      return NextResponse.json({ error: riderError }, { status: 400 })
    }

    const late = isLateSubmission(now, fp1Start)

    // Update prediction with top 3 for sprint and race
    const { data, error } = await supabase
      .from('race_predictions')
      .update({
        sprint_1st_id: sprint1stId,
        sprint_2nd_id: sprint2ndId,
        sprint_3rd_id: sprint3rdId,
        race_1st_id: race1stId,
        race_2nd_id: race2ndId,
        race_3rd_id: race3rdId,
        glorious_1st_id: glorious1stId || null,
        glorious_2nd_id: glorious2ndId || null,
        glorious_3rd_id: glorious3rdId || null,
        is_late: late,
        submitted_at: new Date().toISOString(),
      })
      .eq('player_id', user.id)
      .eq('race_id', raceId)
      .select()
      .single()

    if (error) {
      console.error('Update error:', error)
      return NextResponse.json(
        { error: 'Failed to update prediction' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      prediction: data,
    })
  } catch (error) {
    console.error('Prediction update error:', error)
    return NextResponse.json(
      { error: 'An error occurred while updating prediction' },
      { status: 500 }
    )
  }
}
