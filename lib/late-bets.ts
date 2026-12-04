export interface LateBetPicks {
  sprint1stId: string
  sprint2ndId: string
  sprint3rdId: string
  race1stId: string
  race2ndId: string
  race3rdId: string
  glorious1stId?: string | null
  glorious2ndId?: string | null
  glorious3rdId?: string | null
}

const hasDuplicates = (ids: string[]) => new Set(ids).size !== ids.length

/** Same pick rules as /api/predictions. Returns an error message, or null if valid. */
export function validateLateBetPicks(picks: Partial<LateBetPicks>): string | null {
  const sprint = [picks.sprint1stId, picks.sprint2ndId, picks.sprint3rdId]
  const race = [picks.race1stId, picks.race2ndId, picks.race3rdId]
  if (![...sprint, ...race].every(Boolean)) {
    return 'Sprint and Race top 3 predictions are required'
  }

  const glorious = [picks.glorious1stId, picks.glorious2ndId, picks.glorious3rdId].filter(
    (id): id is string => Boolean(id)
  )
  if (glorious.length > 0 && glorious.length < 3) {
    return 'Either fill all 3 Glorious 7 picks or leave all empty'
  }

  if (hasDuplicates(sprint as string[])) {
    return 'You cannot select the same rider for multiple sprint positions'
  }
  if (hasDuplicates(race as string[])) {
    return 'You cannot select the same rider for multiple race positions'
  }
  if (hasDuplicates(glorious)) {
    return 'You cannot select the same rider for multiple Glorious 7 positions'
  }
  return null
}

/**
 * Races to re-score after a late bet in round `fromRound`: those with results
 * and round >= fromRound, in round order (later offense numbers shift).
 */
export function raceIdsToRecalculate(
  races: { id: string; round_number: number }[],
  raceIdsWithResults: string[],
  fromRound: number
): string[] {
  const withResults = new Set(raceIdsWithResults)
  return races
    .filter((r) => withResults.has(r.id) && r.round_number >= fromRound)
    .sort((a, b) => a.round_number - b.round_number)
    .map((r) => r.id)
}

/** True once FP1 has started — the same rule /api/predictions uses to flag a bet late. */
export function isPastDeadline(now: Date, fp1Start: Date): boolean {
  return now > fp1Start
}
