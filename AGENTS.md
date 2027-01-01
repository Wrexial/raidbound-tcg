# AGENTS.md

Working notes for AI coding agents on **Raidbound TCG** — a fan-made WoW raid-boss trading card game. Static React 18 + Vite app, deployed to Netlify, with Node's built-in test runner for logic tests.

## Commands

```bash
npm install
npm run dev       # Vite dev server on http://localhost:5173
npm test          # node --test (all tests in tests/*.test.js)
npm run build     # production build into dist/
npm run preview   # preview dist/
npm run smoke     # build + drive headless Chrome/Edge via CDP (scripts/browser-smoke.mjs)
```

CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm test`, `npm run build` on Node 20. Keep both green.

## Repo map

- `src/game/` — pure JS game logic, **no React, no DOM**. This is where rules live and what tests target.
  - `engine.js`: pure state machine over a JSON-serializable state (`createGame`, `applyAction`, `attachMight`, `playBoss`, `playSpell`, `retreat`, `attack`, `endTurn`, `promote`, `useLeaderPower`, `mulligan`, `chooseStarter`).
  - `ai.js`, `aiDecks.js`: heuristic AI returning the next action; difficulty decks.
  - `collection.js`: profile, packs, crafting/dust, decks, quests, progression; localStorage persistence (`STORAGE_KEY = 'raidbound-save-v1'`).
  - Mode modules: `arena.js`, `campaign.js`, `rush.js`, `crawl.js`, `daily.js`, `brawl.js`, `raidBosses.js`, `puzzles.js`, `pvp.js`, `online.js`, `sync.js`, `useCloudSync.js`, `trading.js`, `achievements.js`, `level.js`, `share.js`, `rules.js`, `matchup.js`, `analyzer.js`, `autoBuild.js`, `deckFilters.js`, `speed.js`, `tutorial.js`.
- `src/data/` — static content definitions: `cards.js` (1,136 bosses / 24 spells / 24 terrains + helpers like `getCard`, `BOSS_LIST`), `expansions.js`, `decks.js`, `themeDecks.js`, `arenas.js`, `keywords.js`, `passives.js`, `tokens.js`, `leaders.js`, `puzzles.js`, `raidBosses.js`, `worldBosses.js`, `achievements.js`, `cosmetics.js`, `campaign.js`, `missingPortraits.js`.
- `src/components/` — React screens/components. `App.jsx` owns screen routing and profile state. Big files: `Game.jsx`, `DeckBuilder.jsx`, `CollectionScreen.jsx`, `PvpScreen.jsx`/`PvpBattle.jsx`, `TradeScreen.jsx`, `PacksScreen.jsx`, `StatsProfilePanel.jsx`.
- `src/styles.css` + `src/styles-improvements.css` — plain CSS with custom properties; no CSS framework. Prefer reusing existing variables/classes over adding a styling system.
- `tests/*.test.js` — `node:test` + `node:assert/strict` suites grouped by feature (engine, arena, collection, decktools, expansions, pvp, raidboss, sync, trading, improvements, extra*).
- `public/` — PWA assets (`sw.js`, `manifest.webmanifest`, `offline.html`), 1,100+ boss portraits in `portraits/`, spell icons in `spells/`.
- `netlify/functions/` — `leaderboard.mjs` (Netlify Blobs leaderboard) and `trade.mjs` (async trading), exposed under `/api/*`.
- `supabase/` — optional cloud save SQL + migrations for the shared **Wrexial Game Cloud** Supabase project (project ref `uyzycaxxpfjtcbebdrzs`; Raidbound uses the `user_saves` table, other games use their own tables). Env vars are `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (see `.env.example`); never commit `.env.local`.
- `docs/` — README screenshots + boss catalog reference. `README.md` is the authoritative feature/design doc — read the relevant section before changing a mode.

## Conventions and invariants

- **Engine remains pure and serializable.** No React imports, no DOM/localStorage access in `src/game/engine.js`; RNG must be injectable (`rng = Math.random`) where determinism matters (packs, AI, puzzles, daily seeds). Tests pass a seeded `rng` helper.
- **Data-integrity tests exist** for card counts, deck validity, expansion mapping, and copy limits. If you add/change cards, spells, terrain, bosses, decks or expansions, update the data definitions and run the full suite; update tests only when the intended content/feature actually changed.
- **Profile shape** is persisted as JSON in localStorage under `raidbound-save-v1`. Add migrations/defaults in `collection.js` (`loadProfile`) rather than assuming old saves have new fields.
- **Escape hatch / fallbacks**: portraits fall back to SVG emblems when art is missing (`Portrait.jsx`, `missingPortraits.js`); don't add new hard 404 image requirements.
- **Cloud features are optional.** Single-player must work fully offline/without Supabase or Netlify Blobs; guard network calls and degrade gracefully.
- **Spell/terrain rarity model**: spells and terrain are crafted-only, never in packs. Expansion packs cost 50 coins and contain 10 bosses (9 from the chosen expansion + 1 Rare+ wildcard); there is no expansion-agnostic pack. Each expansion has its own pack card back. Don't break these expectations.
- **Match the existing style**: 2-space indent, single quotes, semicolons, ES modules, functional components with hooks, named exports for helpers. File header comment blocks are common — keep them updated.
- **Beware file size**: several components exceed 30–60 KB. Prefer targeted `edit` changes over rewrites, and keep new logic in `src/game/` helpers so it can be unit-tested.
- **UI text**: keep user-facing copy concise and consistent with existing tone; README feature list should be updated when user-visible behaviour changes.
- **PWA/service worker**: `public/sw.js` caches assets; if you add a new top-level asset that must work offline, check whether the cache list needs updating.
- **Smoke test** (`npm run smoke`) needs a prior build and a local Chrome/Edge; it is optional locally but useful for UI layout/animation changes.
- Do not commit `dist/`, `.netlify/`, `node_modules/`, or `.env.local` (see `.gitignore`).

## Auto-commit & push to GitHub

- After completing any task or change in this repo, automatically commit your work and push it to GitHub (`origin`, current branch, normally `main`).
- Before committing, run the relevant tests/build/lint checks (see above) and make sure they pass.
- Stage only the files you changed. Never commit ignored/generated output, `.env*` or secrets.
- Use a clear, concise commit message describing the change.
- If the push fails (credentials, network, rejected branch), leave the commit in place and report the failure so the user can resolve it.
