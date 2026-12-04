/**
 * Checks for lib/late-bets.ts
 * Run with: npx --yes tsx scripts/test-late-bets.ts
 */
import assert from 'node:assert/strict'
import { validateLateBetPicks, raceIdsToRecalculate } from '../lib/late-bets'

const base = {
  sprint1stId: 'a',
  sprint2ndId: 'b',
  sprint3rdId: 'c',
  race1stId: 'd',
  race2ndId: 'e',
  race3rdId: 'f',
}

// validateLateBetPicks
assert.equal(validateLateBetPicks(base), null, 'valid top picks')
assert.match(validateLateBetPicks({ ...base, race3rdId: '' }) ?? '', /required/, 'missing pick')
assert.match(validateLateBetPicks({ ...base, sprint2ndId: 'a' }) ?? '', /sprint/, 'duplicate sprint')
assert.match(validateLateBetPicks({ ...base, race2ndId: 'd' }) ?? '', /race/, 'duplicate race')
assert.match(
  validateLateBetPicks({ ...base, glorious1stId: 'x', glorious2ndId: 'y' }) ?? '',
  /Glorious 7/,
  'partial glorious'
)
assert.equal(
  validateLateBetPicks({ ...base, glorious1stId: 'x', glorious2ndId: 'y', glorious3rdId: 'z' }),
  null,
  'full glorious'
)
assert.match(
  validateLateBetPicks({ ...base, glorious1stId: 'x', glorious2ndId: 'x', glorious3rdId: 'z' }) ?? '',
  /Glorious 7/,
  'duplicate glorious'
)

// raceIdsToRecalculate
const races = [
  { id: 'r4', round_number: 4 },
  { id: 'r1', round_number: 1 },
  { id: 'r3', round_number: 3 },
  { id: 'r2', round_number: 2 },
]
assert.deepEqual(raceIdsToRecalculate(races, ['r1', 'r3', 'r4'], 3), ['r3', 'r4'], 'from round 3, sorted')
assert.deepEqual(raceIdsToRecalculate(races, ['r1', 'r3', 'r4'], 5), [], 'past last round')
assert.deepEqual(raceIdsToRecalculate(races, [], 1), [], 'no results')

console.log('late-bets checks passed')
