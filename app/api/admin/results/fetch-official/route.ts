import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { requireAdmin } from '@/lib/auth'
import { fetchOfficialResults } from '@/lib/official-results'

/**
 * POST /api/admin/results/fetch-official
 * Body: { raceId: string }
 *
 * Fetches the official sprint and race classifications from the MotoGP API, matched
 * to our riders (unknown riders are created as inactive). Does NOT save any results:
 * the admin reviews the prefilled form and submits it as usual.
 */
export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin()
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const { raceId } = await request.json()
    if (!raceId) {
      return NextResponse.json({ error: 'raceId is required' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: race, error } = await supabase
      .from('races')
      .select('name, external_id, race_date')
      .eq('id', raceId)
      .single()

    if (error || !race) {
      return NextResponse.json({ error: 'Race not found' }, { status: 404 })
    }

    const result = await fetchOfficialResults(createServiceClient(), race)
    return NextResponse.json(result)
  } catch (error) {
    console.error('Unexpected error in fetch-official API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
