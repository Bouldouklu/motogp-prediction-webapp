# 2027 Roadmap

Wishlist for the 2027 edition. Status: **not started** — recorded for later planning.

## Codebase

### 1. Automatic race results fetch
- Fetch and fill race (and sprint) results automatically after each race.
- Today: results are entered by hand via `/api/admin/results`.
- Open points: reliable data source (MotoGP API vs. alternative), trigger (cron after race end), admin review/override before scores are calculated.
- **Status: implemented on the `2027` branch, not yet tested.** Admin "Fetch from MotoGP" prefill button + cron `action=results` (never overwrites, scores once sprint and race both exist; `?dryRun=true` writes nothing).
- **To do before it goes live** (once the 2026 data is no longer needed):
  1. Create a separate Supabase project for 2027 (`supabase/schema.sql`, migrations, seeds — see `CLAUDE.md`).
  2. Put its keys in Vercel env vars scoped to Preview, and in `.env.local` for local testing.
  3. Run `/api/cron/sync-motogp?action=results&dryRun=true` against the 2027 data and compare with the first real results of the season.
  4. Check the rider auto-creation (wildcards/replacements are created inactive) with a real write test on the separate project.
  5. Cancelled Grand Prix (sprint only) is not detected automatically: still flagged by hand in the admin form.

### 2. Automatic rider selection per race (AI)
- Fetch and select the riders per race automatically, using an LLM embedded in the code.
- Provider: **OpenRouter**, with a cheap model.
- Open points: input source for the entry list (wildcards, replacements, injured riders), validation of the model output against the `riders` table, admin confirmation step.

### 3. Fallback: manual rider management (admin)
- Only if #2 turns out not to be feasible.
- Clean, easy admin UI to add/remove riders per race.
- **Status: implemented on the `2027` branch, not yet tested.** Built as the base layer for #2 (the AI can later prefill the same list). Per-race list in `race_riders`; no list = all active riders (2026 behaviour). Admin panel on `/admin/results/[raceId]`, API `/api/admin/races/[raceId]/riders` and `/api/admin/riders` (creates inactive wildcards). Drives the prediction form, results form and Glorious 7 pool; the predictions API now rejects riders outside the race.
- **Next steps (paused: the 2026 database must not be touched yet):**
  1. Use the separate 2027 Supabase project (see #1 to do) and apply `supabase/migrations/20270101_race_riders.sql` there. Never on the 2026/production database.
  2. Check that `.env.local` points to that project before running `npm run dev`.
  3. Test the panel on `/admin/results/[raceId]`:
     - a race with no list still shows all active riders (predict form, results form, Glorious 7);
     - save a custom list (remove one rider, add a wildcard) and check the predict page shows exactly that list;
     - Glorious 7 generation only picks from the list;
     - removing a current Glorious 7 rider, or saving fewer than 7 riders, is rejected;
     - a prediction via the API with a rider outside the list returns 400;
     - "Reset to default" brings back the active riders.
  4. `npm run build` failed locally with `supabaseUrl is required` on `/api/cron/sync-motogp` (no Supabase env vars set). Re-run the build once `.env.local` is set to confirm it passes.

### 4. Glorious 7 — improve or replace
- Option A: automatic suggestion of the 7 riders to improve the current system.
- Option B: design a new, more exciting/interesting system.
- Related: see `docs/glorious-7-proposals.md`.

### 5. Late bets management (admin)
- Clean, easy admin page to manually manage late bets and their respective penalties.
- Current penalty scale (`calculatePenalty`): 25 / 25 / 50 / 75 pts.
- Open points: add/edit/remove a late bet per player and race, automatic recomputation of the offense count and scores.

## UI

- To be defined (UI work is also planned for 2027).
