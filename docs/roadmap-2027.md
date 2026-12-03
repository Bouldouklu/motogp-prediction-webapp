# 2027 Roadmap

Wishlist for the 2027 edition. Status: **not started** — recorded for later planning.

## Codebase

### 1. Automatic race results fetch
- Fetch and fill race (and sprint) results automatically after each race.
- Today: results are entered by hand via `/api/admin/results`.
- Open points: reliable data source (MotoGP API vs. alternative), trigger (cron after race end), admin review/override before scores are calculated.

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
