# Late bets admin entry — design (roadmap #5, narrowed)

Status: approved by the user on 2026-12-04.

## Intent
A player sometimes sends their bet by message after the FP1 deadline. The admin needs to enter it on their behalf, with the late penalty applied automatically.

## Goals
- Admin enters a full race prediction for a player after the deadline.
- The bet is saved with `is_late = true`; the existing penalty logic (25 / 25 / 50 / 75 by offense number, in round order) applies unchanged.
- Scores are recalculated where needed.

## Non-goals
- Waiving penalties, un-flagging a wrongly late bet, changing the penalty scale, a player × race overview grid, any DB migration.

## Approaches
- A (chosen, narrowed): admin-only entry path writing to `race_predictions`. No schema change.
- B / waiver-flag variants: dropped when the user narrowed scope to message-sent late bets only.

## Design (decisions, mine unless noted)
- UI: "Add late bet" panel on `/admin/results/[raceId]`, next to the rider panel. Reuse `PredictionForm` if it can take a player; otherwise a small dedicated form. Player picker excludes `admin`. Fields: sprint top 3, race top 3, optional Glorious 7 top 3.
- API: `POST /api/admin/races/[raceId]/late-bet` — admin only (`name === 'admin'`), service client. Skips the deadline check; validates riders via `validatePredictionRiders`; same required-field and G7 all-or-none rules as `/api/predictions`; no duplicate riders within a category. Upserts on `(player_id, race_id)` with `is_late = true`, `submitted_at = now`.
- Existing bet for that player/race: UI asks for confirmation before replacing it (the API takes an explicit `replace: true`, otherwise returns 409).
- Recalculation: if the race has results, call `calculateAndSaveRaceScores` for this race and every later race (by `round_number`) that has results, since the player's later offense numbers change. No results yet: no recalculation.

## Left to the builder
Exact component layout; whether the form is reused or copied; error messages.
