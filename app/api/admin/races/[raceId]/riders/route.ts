import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { requireAdmin } from '@/lib/auth'
import { getRaceRiders, setRaceRiders } from '@/lib/race-riders'

/** GET /api/admin/races/[raceId]/riders → { riders, isCustom } */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ raceId: string }> }
) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }
    const { raceId } = await params
    return NextResponse.json(await getRaceRiders(createServiceClient(), raceId))
  } catch (error) {
    console.error('Error fetching race riders:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * PUT /api/admin/races/[raceId]/riders
 * Body: { riderIds: string[] } — an empty array resets to all active riders.
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ raceId: string }> }
) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }
    const { raceId } = await params
    const { riderIds } = (await request.json()) as { riderIds?: unknown }

    if (!Array.isArray(riderIds) || !riderIds.every((id) => typeof id === 'string')) {
      return NextResponse.json({ error: 'riderIds must be an array of IDs' }, { status: 400 })
    }

    const service = createServiceClient()
    const { data: race } = await service.from('races').select('id').eq('id', raceId).single()
    if (!race) {
      return NextResponse.json({ error: 'Race not found' }, { status: 404 })
    }

    const failure = await setRaceRiders(service, raceId, riderIds)
    if (failure) {
      return NextResponse.json({ error: failure.error }, { status: failure.status })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error saving race riders:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
