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
