# Admin Late Bet Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The admin can enter a player's race bet after the deadline (sent by message); it is saved as late and scores are recalculated.

**Architecture:** A pure validation/selection helper in `lib/late-bets.ts`, an admin-only API route that upserts into `race_predictions` with `is_late = true` and re-runs `calculateAndSaveRaceScores` for this and later races, and a client panel on `/admin/results/[raceId]`. No schema change; penalties come from the existing offense counting.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Supabase (service client), Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-04-late-bets-admin-design.md`

## Global Constraints

- Work on the `2027` branch only. Never push, never touch the 2026/production database (`CLAUDE.md`).
- Admin = `requireAdmin()` from `lib/auth.ts`; writes use `createServiceClient()`.
- No DB migration. `player_scores.total_points` is generated: never write it.
- Late bet is always saved with `is_late = true` and `submitted_at = now`.
- Rider validation reuses `validatePredictionRiders` (`lib/race-riders.ts`).
- Same pick rules as `/api/predictions`: sprint + race top 3 required; Glorious 7 all three or none; no duplicate rider within sprint, within race, or within Glorious 7.
- Replacing an existing bet requires explicit `replace: true`, else HTTP 409.
- The admin player is excluded from the player picker and rejected by the API.
- No test runner is installed. Pure logic is checked by a script run with `npx --yes tsx`; the rest by `npx tsc --noEmit`, `npm run lint` and a manual check on a non-production database.

## Review Focus

- Race with no results yet: save succeeds, no recalculation, no error.
- Race with sprint results but no race results (or the reverse): recalculation of that race returns an error from `calculateAndSaveRaceScores`; the bet must stay saved and the response must report the recalculation error rather than fail the whole request.
- Player already has a bet: first call returns 409 with no write; `replace: true` overwrites.
- Rider outside the race's list, or Glorious pick outside the race's Glorious 7: 400, nothing written.
- Late bet in round 3 for a player with scored later rounds: those later races are recalculated (their offense number rises); earlier rounds are untouched.

---

### Task 1: Pure helpers `lib/late-bets.ts`

**Files:**
- Create: `lib/late-bets.ts`
- Create: `scripts/test-late-bets.ts`

**Interfaces:**
- Produces:
  - `export interface LateBetPicks { sprint1stId: string; sprint2ndId: string; sprint3rdId: string; race1stId: string; race2ndId: string; race3rdId: string; glorious1stId?: string | null; glorious2ndId?: string | null; glorious3rdId?: string | null }`
  - `export function validateLateBetPicks(picks: Partial<LateBetPicks>): string | null` — returns an error message or null.
  - `export function raceIdsToRecalculate(races: { id: string; round_number: number }[], raceIdsWithResults: string[], fromRound: number): string[]` — ids of races with results whose round is `>= fromRound`, ordered by round.

- [ ] **Step 1: Write the failing script `scripts/test-late-bets.ts`** using `node:assert/strict`. Cases for `validateLateBetPicks`: all six top picks present and distinct → `null`; missing `race3rdId` → message containing `required`; duplicate sprint pick → message containing `sprint`; duplicate race pick → message containing `race`; only two Glorious picks → message containing `Glorious 7`; three distinct Glorious picks → `null`; duplicate Glorious → message containing `Glorious 7`. Cases for `raceIdsToRecalculate`: races rounds 1–4, results for 1, 3, 4, `fromRound = 3` → `[race3, race4]`; `fromRound = 5` → `[]`; no results → `[]`; input races unsorted → output sorted by round.
- [ ] **Step 2: Run** `npx --yes tsx scripts/test-late-bets.ts` — expected: fails (module not found).
- [ ] **Step 3: Implement both functions in `lib/late-bets.ts`.** Messages: `'Sprint and Race top 3 predictions are required'`, `'Either fill all 3 Glorious 7 picks or leave all empty'`, `'You cannot select the same rider for multiple sprint positions'` (and `race` / `Glorious 7` equivalents, wording as in `components/PredictionForm.tsx`).
- [ ] **Step 4: Run** `npx --yes tsx scripts/test-late-bets.ts` — expected: exits 0, prints a pass line.
- [ ] **Step 5: Commit** `git add lib/late-bets.ts scripts/test-late-bets.ts && git commit -m "feat: late bet validation and recalculation helpers"` (with the Co-Authored-By trailer).

---

### Task 2: API route `POST /api/admin/races/[raceId]/late-bet`

**Files:**
- Create: `app/api/admin/races/[raceId]/late-bet/route.ts`

**Interfaces:**
- Consumes: `validateLateBetPicks`, `raceIdsToRecalculate`, `LateBetPicks` (Task 1); `validatePredictionRiders(supabase, raceId, { topIds, gloriousIds })` from `lib/race-riders.ts`; `calculateAndSaveRaceScores(raceId, supabase)` from `lib/score-runner.ts` (returns `{ raceId, scoresCalculated, penaltiesApplied, error? }`); `requireAdmin()`; `createServiceClient()`.
- Produces: `POST` with body `{ playerId: string, replace?: boolean } & LateBetPicks`. Responses: `403` not admin; `400` validation / rider error / player is admin or unknown; `404` race not found; `409 { error, exists: true }` when a bet exists and `replace` is not true; `200 { success: true, prediction, recalculated: { raceId, error? }[] }`.

- [ ] **Step 1: Implement the handler** following the structure of `app/api/admin/races/[raceId]/riders/route.ts` (`params` is a `Promise`). Order: admin check → `validateLateBetPicks` → load race (id, round_number) → load player (reject `name.toLowerCase() === 'admin'`) → `validatePredictionRiders` with the service client → look up existing bet for `(player_id, race_id)`; if present and not `replace`, return 409 → upsert on `player_id,race_id` with `is_late: true`, `submitted_at: new Date().toISOString()`, glorious ids `|| null` → fetch all races (`id, round_number`) and distinct `race_results.race_id` → `raceIdsToRecalculate(..., race.round_number)` → run `calculateAndSaveRaceScores` sequentially (rounds in order) for each → return the per-race outcome list. A recalculation error must not undo the saved bet.
- [ ] **Step 2: Verify** `npx tsc --noEmit` and `npm run lint` — expected: no errors in the new file.
- [ ] **Step 3: Manual check on a non-production database** (`.env.local` must point to the 2027 project): with `curl` as admin cookie, post a bet for a race with no results → 200, `recalculated: []`; repeat without `replace` → 409; repeat with `replace: true` → 200; post a rider id from outside the race → 400; post as `admin` player → 400. Confirm in Supabase that the row has `is_late = true`.
- [ ] **Step 4: Commit** `git add "app/api/admin/races/[raceId]/late-bet/route.ts" && git commit -m "feat: admin API to enter a late bet for a player"` (with trailer).

---

### Task 3: UI panel, page wiring and docs

**Files:**
- Create: `components/admin/LateBetPanel.tsx`
- Modify: `app/admin/results/[raceId]/page.tsx` (render the panel after `RaceRidersPanel`, for every race status — a message can arrive after the race too)
- Modify: `docs/roadmap-2027.md` (item 5), `CLAUDE.md` (API table row)

**Interfaces:**
- Consumes: the route from Task 2; `RiderSelect` (`components/RiderSelect.tsx`: props `label, riders, value, onChange, isDuplicate?, required?`).
- Produces: `export default function LateBetPanel(props: { raceId: string; riders: Rider[]; gloriousRiders: Rider[]; players: { id: string; name: string }[]; existingBetPlayerIds: string[] })`.

- [ ] **Step 1: Implement `LateBetPanel`** as a client component styled like `RaceRidersPanel`. Player `<select>` (players passed in, already without admin), six `RiderSelect`s (sprint 1–3, race 1–3), three optional Glorious ones (hidden when `gloriousRiders` is empty), client-side `validateLateBetPicks` before submit, duplicate highlighting via `isDuplicate`. If the chosen player is in `existingBetPlayerIds`, show a warning and require ticking "Replace existing bet" (sends `replace: true`). On success show the number of races recalculated and any `recalculated[].error`; call `router.refresh()`. On 409 show the server message.
- [ ] **Step 2: Wire the page.** In `page.tsx` fetch `players` (`id, name`, excluding `name` ilike `admin`, ordered by name) and `race_predictions` player ids for this race; pass `riders` (already the race's list) and `gloriousRiders` (already loaded there).
- [ ] **Step 3: Docs.** Add the route row to the `CLAUDE.md` API table (`/api/admin/races/[raceId]/late-bet | POST | Enter a late bet for a player (admin)`). In `docs/roadmap-2027.md` item 5, add a status line: implemented on the `2027` branch, not yet tested, covers only bets sent late by message (no waivers); list the manual test steps from Task 2 Step 3 plus the Review Focus cases.
- [ ] **Step 4: Verify** `npx tsc --noEmit`, `npm run lint`, then `npm run dev` against a non-production database: open `/admin/results/<raceId>`, enter a late bet, confirm the row (`is_late = true`) and, on a race with results, that `player_scores`/`penalties` update for this and later rounds only.
- [ ] **Step 5: Commit** `git add components/admin/LateBetPanel.tsx "app/admin/results/[raceId]/page.tsx" docs/roadmap-2027.md CLAUDE.md && git commit -m "feat: admin panel to enter late bets"` (with trailer).
