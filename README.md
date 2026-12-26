# Raidbound TCG

A fast, simple **trading card game** in the spirit of Pokémon TCG, played with legendary
raid bosses from Azeroth. Built as a static React + Vite site, ready to host on
**GitHub** and **Netlify** for free.

![Raidbound TCG deck select screen](docs/menu.png)

![Raidbound TCG battle screen](docs/battle.png)

<p align="center">
  <img src="docs/mobile-menu.png" alt="Mobile deck select" width="260" />
  &nbsp;&nbsp;
  <img src="docs/mobile-battle.png" alt="Mobile battle screen" width="260" />
</p>

> **Fan-made, non-commercial project.** World of Warcraft and its characters are
> trademarks and copyrights of Blizzard Entertainment. This project is not affiliated with
> or endorsed by Blizzard. Boss portraits were sourced from the community-run
> [Warcraft Wiki](https://warcraft.wiki.gg) and remain © Blizzard Entertainment; the card
> frames, icons, UI and game code are original. See [Portraits & credits](#portraits--credits).

---

## Features

- **Simple, readable rules** — draw, channel Might, play bosses, cast one spell, retreat,
  then attack. Attacking ends your turn.
- **30 raid bosses** across **6 elemental types** (Fire, Frost, Nature, Shadow, Arcane, Fel)
  with a clean rock-paper-scissors-style type wheel: strong attacks deal **double damage** —
  each with a character portrait on its card and board unit (SVG emblems remain as a
  fallback if an image is missing).
- **5 preset decks** (11 cards each: 6 bosses + 5 spells), balanced so every deck contains
  exactly one boss of each type. The AI picks one of the other decks at random.
- **5 spells** — Healing Potion, Arcane Intellect, Shadow Bolt, Bloodlust, Shadowstep.
- **AI opponent** that channels Might, builds a bench, uses spells, retreats wounded bosses,
  promotes wisely, and goes for lethal.
- **Full battle UI** — a centered battlefield with each bench lined up *behind* its active
  boss. Bench bosses still show their attacks (cost pips, name, damage) and highlight any
  attack they already have the Might for. Plus hand cards, live damage previews (including
  ×2 weakness badges), battle log, floating damage numbers, targeting highlights, starter
  choice and promotion prompts.
- **Responsive** layout for desktop, tablet and mobile (sticky hand bar on phones).
- **No backend** — the whole game runs in the browser, and the engine is pure,
  deterministic JavaScript covered by unit tests.

---

## Quick start

Requires Node.js 18+ (Node 20+ recommended).

```bash
npm install
npm run dev        # start local dev server at http://localhost:5173
npm test           # run the engine/AI test suite (node:test)
npm run build      # production build into dist/
npm run preview    # preview the production build
```

---

## How to play

**Goal:** knock out every boss your opponent controls. If all of your bosses fall, you lose.

**On your turn:**

1. **Draw** 1 card.
2. **Channel Might** — once per turn, attach 1 Might to any of your bosses. Might stays
   attached and is never spent by attacking.
3. **Play bosses** — boss cards go onto your bench (3 slots max). Play as many as you like.
4. **Cast one spell** per turn.
5. **Retreat** — once per turn, discard 1 Might from your active boss to swap it with a
   benched boss.
6. **Attack** — your active boss uses one attack it has enough Might for. **Attacking ends
   your turn.**

**The type wheel:**

```
Fire ▸ Frost ▸ Nature ▸ Shadow ▸ Arcane ▸ Fel ▸ Fire
```

An attack deals **double damage** when the attacker's type is strong against the defender's
type. Every card lists the type it is weak to.

**Knockouts:** when a boss reaches 0 HP it goes to its owner's discard pile. If it was the
active boss, its owner sends in a benched boss; if there is no bench left, that player
loses.

**Notes:**

- The first player cannot attack on turn 1.
- Spells ignore type matchups.
- Each deck has 6 bosses + 5 spells (11 cards). If your deck runs out you simply stop
  drawing — no penalty.
- Retreating is the only thing that consumes Might.

---

## Cards

### Bosses (30 — 5 per type)

| Type | Bosses |
| --- | --- |
| **Fire** | Ragnaros, Deathwing, Fyrakk, Nefarian, Onyxia |
| **Frost** | The Lich King, Kel'Thuzad, Sindragosa, Helya, Sapphiron |
| **Nature** | G'huun, Raszageth, Queen Ansurek, Cenarius, Hakkar |
| **Shadow** | C'Thun, Yogg-Saron, N'Zoth, Garrosh Hellscream, Sire Denathrius |
| **Arcane** | Argus the Unmaker, Algalon the Observer, The Jailer, Malygos, Kael'thas Sunstrider |
| **Fel** | Illidan Stormrage, Kil'jaeden, Archimonde, Gul'dan, Mannoroth |

Each boss has two attacks with a Might cost (1–3) and base damage (20–85).

### Spells (5)

| Spell | Effect |
| --- | --- |
| **Healing Potion** | Restore 40 HP to one of your bosses. |
| **Arcane Intellect** | Draw 2 cards. |
| **Shadow Bolt** | Deal 20 damage to one of your opponent's bosses (ignores type). |
| **Bloodlust** | Your next attack this turn deals +20 damage. |
| **Shadowstep** | Switch your active boss with a benched boss for free. |

### Decks (5)

| Deck | Bosses | Spells |
| --- | --- | --- |
| **Ashen Eclipse** | Deathwing, Sapphiron, Queen Ansurek, Sire Denathrius, Algalon, Kil'jaeden | Potion ×2, Shadow Bolt, Arcane Intellect, Bloodlust |
| **Elemental Tempest** | Ragnaros, Sindragosa, Raszageth, N'Zoth, Malygos, Illidan | Potion ×2, Bloodlust, Shadow Bolt, Shadowstep |
| **Whispers Below** | Onyxia, Kel'Thuzad, G'huun, C'Thun, Kael'thas, Archimonde | Potion ×2, Shadow Bolt ×2, Arcane Intellect |
| **Endless Nightmare** | Fyrakk, Helya, Hakkar, Yogg-Saron, The Jailer, Gul'dan | Potion ×2, Bloodlust, Shadow Bolt, Arcane Intellect |
| **Titans' Fall** | Nefarian, The Lich King, Cenarius, Garrosh Hellscream, Argus the Unmaker, Mannoroth | Potion ×2, Arcane Intellect, Bloodlust, Shadowstep |

---

## Project structure

```
.
├─ index.html                 # Vite entry, fonts, meta
├─ netlify.toml               # Netlify build + SPA redirect config
├─ public/
│  ├─ favicon.svg
│  └─ portraits/              # 30 boss portrait images (<boss-id>.jpg)
├─ docs/                      # README screenshots
├─ src/
│  ├─ main.jsx                # React bootstrap
│  ├─ App.jsx                 # Menu ↔ Game screen switch
│  ├─ styles.css              # Full visual design (fantasy TCG theme, responsive)
│  ├─ data/
│  │  ├─ cards.js             # Type chart, 30 bosses, 5 spells, lookup helpers
│  │  └─ decks.js             # 5 preset decks
│  ├─ game/
│  │  ├─ engine.js            # Pure game state machine (no React, no DOM)
│  │  └─ ai.js                # Heuristic AI (returns the next action for either side)
│  └─ components/
│     ├─ DeckSelect.jsx       # Landing page + deck picker
│     ├─ Game.jsx             # Battle screen, AI turn driver, overlays, log
│     ├─ CardView.jsx         # Full card rendering (bosses + spells)
│     ├─ BossUnit.jsx         # Active / bench board units + attack buttons
│     ├─ Portrait.jsx         # Boss portrait <img> with graceful fallback
│     ├─ RulesModal.jsx       # "How to Play" modal + type chips
│     └─ icons.jsx            # SVG type icons, Might icon, 20 boss emblems
└─ tests/
   └─ engine.test.js          # 26 tests: rules, spells, KO/promotion, AI full games
```

### Engine design

- `src/game/engine.js` exposes pure functions over a JSON-serialisable state object:
  `createGame`, `chooseStarter`, `attachMight`, `playBoss`, `playSpell`, `retreat`,
  `attack`, `endTurn`, `promote`, plus an `applyAction(state, action)` router.
  Every action clones the state, validates, and either returns the next state or throws a
  readable error (shown as a toast).
- `src/game/ai.js` exposes `nextAiAction(state, side)` — the UI's AI turn driver calls it
  repeatedly with short delays; the test suite uses the same function to drive both sides
  in AI-vs-AI simulations for balance checks.

---

## Portraits & credits

- **Boss portraits** live in `public/portraits/` as `<boss-id>.jpg` (e.g.
  `public/portraits/ragnaros.jpg`, matching the card `id` in `src/data/cards.js`).
  They were pulled from [Warcraft Wiki](https://warcraft.wiki.gg) via its MediaWiki API and
  resized/compressed to ~680 px JPEGs. All character art remains the property of Blizzard
  Entertainment and is used here for a non-commercial fan project.
- Cards render like this: `<Portrait id={card.id} />` over a type-colored gradient with the
  original SVG emblem underneath. If an image is missing it hides itself and the emblem
  shows instead — no code changes needed to swap art.
- **To use your own art:** replace the file at `public/portraits/<boss-id>.jpg` (landscape
  or portrait both work; images are cropped with `object-fit: cover`). To add portraits
  for new bosses, add the card to `src/data/cards.js` with a matching `id` and drop in the
  image.
- The card frames, type icons, Might icon, spell glyphs, UI, and all code are original to
  this project.

## Tests

```bash
npm test
```

The suite covers:

- card/deck data integrity (30 bosses, 5 spells per type, all decks 6 + 5)
- opening hands always contain a boss (mulligan), setup and first-turn draw
- Might attachment limits, bench limits, retreat cost, one-spell-per-turn
- attack damage, weakness doubling, Bloodlust stacking, first-turn restriction
- knockouts, promotion prompts, last-boss win condition
- every spell effect, including Shadow Bolt KOs during your turn
- full games played to completion for every deck pairing

---

## Deploying

### 1. Put the code on GitHub

The repo is already initialised with a commit. Create an empty repository on GitHub named
`raidbound-tcg` (or anything you like), then push:

```bash
git remote add origin https://github.com/<YOUR_USERNAME>/raidbound-tcg.git
git branch -M main
git push -u origin main
```

`.github/workflows/ci.yml` runs the tests and production build on every push/PR.

### 2. Host on Netlify

**Option A — connect the GitHub repo (recommended, auto-deploys on every push):**

1. Go to <https://app.netlify.com/start> → **Import an existing project** → **GitHub**.
2. Pick your `raidbound-tcg` repository.
3. Netlify reads `netlify.toml` automatically:
   - Build command: `npm run build`
   - Publish directory: `dist`
4. Click **Deploy site**. Every push to `main` now redeploys automatically, and pull
   requests get deploy previews.

**Option B — deploy from the command line:**

```bash
npm i -g netlify-cli     # or use: npx netlify-cli
netlify login            # if not already logged in
netlify init             # create/link a Netlify site
netlify deploy --build --prod
```

The included `netlify.toml` sets the build command, `dist` publish directory, Node 20,
and an SPA redirect so every route serves `index.html`.

### Custom domain

In Netlify: **Site configuration → Domain management → Add a domain**, then follow the DNS
instructions (Netlify offers free `*.netlify.app` HTTPS out of the box).

---

## Ideas for future updates

- Deck builder (pick any 6 bosses + 5 spells)
- More bosses / signature mechanics (Burn, Freeze, Shields, summoning)
- Evolution-style phases for bosses
- Sound effects, music and victory animations
- Local win/loss stats and match history (`localStorage`)
- Online multiplayer (e.g. Netlify Functions + WebSockets or Firebase)
