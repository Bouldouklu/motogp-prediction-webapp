import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { requireAdmin } from '@/lib/auth'

/**
 * POST /api/admin/riders
 * Create a wildcard/replacement rider (inactive, like the official-results import).
 * Body: { name, number, team }
 */
export async function POST(request: NextRequest) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const body = await request.json()
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const team = typeof body.team === 'string' ? body.team.trim() : ''
    const number = Number(body.number)

    if (!name || !Number.isInteger(number) || number <= 0) {
      return NextResponse.json({ error: 'Name and a valid number are required' }, { status: 400 })
    }

    const service = createServiceClient()

    const { data: existing } = await service
      .from('riders')
      .select('name')
      .eq('number', number)
      .maybeSingle()
    if (existing) {
      return NextResponse.json(
        { error: `Number ${number} is already used by ${existing.name}` },
        { status: 409 }
      )
    }

    const { data: rider, error } = await service
      .from('riders')
      .insert({ name, number, team: team || null, active: false })
      .select('*')
      .single()

    if (error || !rider) {
      console.error('Error creating rider:', error)
      return NextResponse.json({ error: 'Failed to create rider' }, { status: 500 })
    }

    return NextResponse.json({ success: true, rider })
  } catch (error) {
    console.error('Unexpected error creating rider:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
