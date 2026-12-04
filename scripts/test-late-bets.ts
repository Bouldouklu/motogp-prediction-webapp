/**
 * Checks for lib/late-bets.ts
 * Run with: npx --yes tsx scripts/test-late-bets.ts
 */
import assert from 'node:assert/strict'
import { validateLateBetPicks, raceIdsToRecalculate, isPastDeadline } from '../lib/late-bets'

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

// isPastDeadline: a late bet only makes sense once FP1 has started
const fp1 = new Date('2027-03-06T10:45:00Z')
assert.equal(isPastDeadline(new Date('2027-03-04T10:00:00Z'), fp1), false, 'before FP1')
assert.equal(isPastDeadline(new Date('2027-03-06T10:45:00Z'), fp1), false, 'exactly at FP1')
assert.equal(isPastDeadline(new Date('2027-03-06T10:45:01Z'), fp1), true, 'after FP1')

console.log('late-bets checks passed')
