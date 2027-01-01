# Raidbound TCG

A fast, simple **trading card game** in the spirit of Pokémon TCG, played with legendary
raid bosses from Azeroth. Built as a static React + Vite site, ready to host on
**GitHub** and **Netlify** for free.

![Raidbound TCG deck select screen](docs/menu.png)

![Raidbound TCG battle screen](docs/battle.png)

![Raidbound TCG pack opening](docs/packs.png)

![Raidbound TCG deck builder](docs/builder.png)

<p align="center">
  <img src="docs/mobile-menu.png" alt="Mobile battle tab" width="230" />
  &nbsp;&nbsp;
  <img src="docs/mobile-battle.png" alt="Mobile battle screen" width="230" />
  &nbsp;&nbsp;
  <img src="docs/mobile-packs.png" alt="Mobile pack opening" width="230" />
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
- **1,136 bosses** — the full WoW catalog through **Midnight** (raids, lairs and dungeons)
  **plus 69 open-world bosses** across **8 types**: Fire, Frost, Nature, Shadow, Arcane, Fel,
  **Holy** and **Physical**. Strong attacks deal **double damage** on an 8-type wheel. Bosses
  have a character portrait on cards and board units (SVG emblems remain as a fallback for a
  few world bosses); spell cards use classic WoW ability/item icons.
- **Mulligan** — redraw your opening hand once during setup before choosing a starting boss.
- **Raid Crawl roguelike** — take a deck through 7 escalating fights, pick a boss/spell/permanent
  boon after every win, and beat the final Elite encounter for a champion payout.
- **Sandbox / Custom Game lab** — choose both decks, leaders, terrains and AI difficulty, then
  dial in HP, attack and starting Might modifiers for either side with sliders.
- **Raid Leaders** — each deck picks its own commander from 8 Raid Leaders (chosen per deck in
  the Deck Builder, and per Arena draft deck). Each has a free **once-per-game** power (Ragnaros
  blasts the enemy active boss, Malfurion heals, Sylvanas drains, Medivh draws, Illidan
  barrages the enemy board, Garrosh strips Might, and more). Preset AI decks carry their own
  leaders, and the AI uses its commander power too.
- **Boss keywords** — **Taunt**, **Spell Shield**, **Battlecry**, **Enrage**,
  **Regenerate**, **Summon**, **Lifesteal** and **Momentum** give bosses signature rules
  (Summon puts a 50 HP token minion on your bench; Momentum grants +1 Might at the start of
  your turn). Each is a one-line automatic effect shown as a colored badge.
- **Boss passives** — a dozen iconic bosses have a unique passive beyond keywords:
  **Ferocious** (+5 attack damage), **Thorns** (10 damage back when attacked and it
  survives), **Undying** (survives lethal once with 10 HP), **Spell Power** (+10 damage
  on your damaging spells while active) and **Giant Slayer** (+10 damage against a boss with
  more max HP).
- **Collection, packs & deck building** — earn coins from battles, open illustrated booster
  packs with an animated card-flip reveal and rarity-specific reveal sounds, **Open 5 Packs**
  at once, or set a remembered **Reveal animations Off** preference. Track expansion completion bars, filter/sort cards by
  expansion, keyword, rarity, HP, attack damage or attack cost, and build decks in a full
  builder: **owned cards only** in the catalog, hover/tap card preview, a side panel with
  your **Current Deck** (grouped, one-click removal) and **Deck Analysis** (average HP/attack,
  Might curve, type coverage, weakness/terrain/healing warnings), plus a visual **Deck
  Gallery**. Share decks with **RB2 codes that include the deck's Raid Leader** (legacy RB1
  codes still import). Progress is saved automatically in `localStorage` — no account needed.
- **5 preset raid decks** (12 cards each: 6 bosses + 5 spells + 1 terrain) are used by the AI opponent.
- **24 spells** — Healing Potion, Arcane Intellect, Shadow Bolt, Bloodlust, Shadowstep,
  Prayer of Healing, Frost Nova, Innervate, Rallying Cry, Disarm, Cleave, Drain Life,
  Sprint, Resurrection, **Pyroblast, Shield Breaker, Execute, Mend, Warhorn, Overload, Silence,
  Blizzard, Meteor and Soul Rend**.
- **12 expansion packs** — choose any expansion from Classic through **Midnight**. Each
  50-coin pack contains **10 boss cards**: 9 from your chosen expansion + 1 wildcard boss
  (Rare or better) from any expansion. Every expansion has its own themed booster and card
  back. **Spells and terrain cards are crafted only** and no longer appear in packs.
- **24 collectible Terrain cards** — a third card kind alongside bosses and spells. Every
  deck has **1 terrain slot**; both decks' terrain cards apply their location modifier to the
  whole battle. Browse all **1,184 cards** with type, expansion, keyword and rarity filters
  plus sorting and search in the Collection tab; extra copies beyond 2 can be dusted for
  **Arcane Dust** and spent to craft missing cards, spells and terrains.
- **Arena Draft mode** — pay 100 coins to draft 6 bosses, 5 spells and 1 terrain from scratch
  (pick 1 of 3 each round), then fight preset raid decks until 3 wins or 2 losses for up to
  400 coins.
- **Grouped navigation** — top nav sections **Battle** (Quick Battle, Campaign, Boss Rush,
  Raid Boss, Raid Crawl), **Collection** (Decks, Cards, Trade Post, Awards), **Packs**,
  **Challenges** (Daily Challenge, Tavern Brawl, Puzzles) and **Multiplayer**
  (Arena Draft, PvP Duel, Pass & Play, Sandbox) link directly to every screen.
- **Campaign — 12 chapters, 48 missions** — one chapter per expansion through Midnight with
  four fixed encounters each. Each chapter has **Normal / Hard** difficulty (Hard adds +10
  enemy HP and +5 attack per mission and pays +50% coins/dust), enemy boss keywords and spells
  are shown on mission cards, and wins earn a **1–3★ rating** with a one-time 3★ bonus. First
  clears pay coins and dust; completing a chapter unlocks the next and grants a **Legendary
  card**. Victory overlays offer **Next Mission / Next Chapter**.
- **Boss Rush / Gauntlet** — no entry fee. Fight eight waves of escalating expansion raid
  decks (+enemy HP and attack each wave, rarity ramp), preview the next wave, or toggle
  **Endless Mode** to keep going past wave 8. Cleared waves build a coin/dust payout you can
  bank by retiring or win by surviving; clear all eight for the **Gauntlet Champion** bonus.
- **Raid Boss** — one colossal boss vs your full 6-boss deck. Ten hand-tuned raid bosses
  covering every type (including Nefarian and Queen Azshara) with 260–370 HP, heavy attacks,
  signature keywords/passives, themed terrain, a unique **Phase 2** at 50% HP (Might surges,
  heals, Spell Shield restoration, AoE strikes or summoned adds), and an **Enrage** timer at
  20% HP or turn 12 (+20 attack damage and +1 Might). Defeat the boss (and any adds) to end
  the raid; first clear of each boss pays 300–340 coins, 35–45 dust and 120–150 XP, and
  clearing all 10 pays a one-time all-clear bonus (+500 coins, +75 dust) plus the
  **Raid Breaker** card back. Fastest clear turns are tracked per boss.
- **Daily Challenge** — one seeded encounter per day (same enemy deck, terrain and modifier
  for everyone) with shareable daily seed. First clear pays 150 coins + 20 dust + 60 XP.
- **Weekly Tavern Brawl** — a rotating rules modifier every week (Reinforced Ranks, Might
  Surge, Glass Cannon, …) applied to both players against a seeded expansion deck. First
  clear pays 200 coins + 25 dust + 80 XP. The screen shows the current rotation schedule
  (this week + next two) and your cleared-brawl history per week.
- **Puzzle Boards** — thirteen hand-crafted "Win this turn" puzzles using the real engine, with
  red-herring cards, losing lines, hints, first-solve rewards and a weekly **Puzzle Rush**
  featured puzzle with bonus coins/dust.
- **Guided Tutorial Battle** — a scripted interactive first fight (channel Might, play a
  boss, use your leader power, land a 2-Might weakness attack). It auto-starts for first-time
  players, followed by a short Quick Start recap, and can be replayed from the Battle screen.
- **Pass & Play** — local two-player hotseat on one device. Both players pick from the same
  collected deck list (same deck allowed); each deck brings its own Raid Leader, the screen
  hides hands and prompts when to pass, and both sides use the full battle engine (matchup
  badges, leader powers, keywords, terrain).
- **PvP Duel (online friend-code battles)** — sign in with Supabase, pick a valid deck,
  create a 6-character match code, and a friend joins with their own deck. Turn-based matches
  sync live through Supabase Realtime (with polling fallback), are saved for resume later,
  and support forfeit/cancel, invite links (`?pvp=CODE`), rematches, turn alerts (tab title +
  toast), copyable result summaries and win/loss/best-streak tracking. Both players earn
  coins (+200 win / +100 loss) and the first player is chosen randomly. Host is engine side
  `player`, guest is swapped for display.
- **Battle feedback & pacing** — floating damage, healing, Might and status numbers, attack/spell/leader callouts, a dramatic KO callout and flash when a boss dies, turn-transition banners, and a short pause before promotion/result overlays cover the board.
- **Boss mastery & collection QOL** — win tracking per boss upgrades portraits with gold mastery
  frames at 10 wins (plus a mastered-boss counter on the Battle screen); mark wishlist cards and
  see their total crafting dust cost on the Battle screen; filter the Collection by Owned /
  Missing / Wishlist and sort bosses by owned count; claim one-time expansion completion rewards
  (coins, dust, extra Legendary + the **Set Collector** card back); daily discounted shop card;
  100 coins → 20 dust exchange.
- **Deck Builder tools** — Auto-Build, Smart Fill, Duplicate, Clear, deck share/import codes with
  copyable deck links, and an **Opening Hand Simulator** (natural boss odds, average boss/spell
  counts, re-rollable sample hands using the engine's mulligan rule).
- **Legendary foiling** — legendary cards get a prismatic animated foil frame, holo sheen, glowing rarity gem and matching foil treatment in Collection, Deck Builder, packs, the battlefield, Raid Boss selection and Trade Post (reduced-motion aware).
- **QOL & resilience** — cloud sync status chip in the nav, Trade nav badge for claimable offers,
  global `?` rules shortcut / `Esc` close, copyable battle result summaries, Reduced Motion
  accessibility setting, a React error boundary with recovery buttons, split card-data/vendor
  bundles (no >500 kB chunk warning) and a versioned service worker that skips caching API calls.
- **Achievements, levels & cosmetics** — 32 long-term goals across battles, packs, collection,
  crafting, Arena, Campaign, Boss Rush, Daily Challenges, Tavern Brawl, Puzzles and login
  streaks. Claim coin/dust rewards and equip cosmetic titles, card backs and menu themes.
  Earn XP from every activity to level up (level 1–30) for level unlocks, or spend coins on
  shop-only card backs (Crimson Crusade, Astral Conqueror, Obsidian Flight) and menu themes
  (Royal Violet, Sunwell Radiance).
- **Daily login streak & quest rerolls** — login gifts grow with consecutive days; each day
  you can reroll one daily quest from a wider quest pool.
- **Expanded stats** — win rate by deck, average battle length, 8×8 type matchup heatmap, and
  a longer match history with deck/lead-type metadata.
- **AI difficulty** — Easy / Normal / Hard selector saved on your profile. Easy skips spells,
  leader powers and retreats; Hard uses every tool in the AI's arsenal.
- **Deck share codes** — share any complete deck as a text code (`RB1:…`) and import decks
  from friends in the Decks tab.
- **Auto-Build & Smart Fill** — one-click Auto-Build creates a complete legal deck from your
  collection using type coverage, boss score and sustain heuristics; Smart Fill keeps your
  current cards and fills only the missing slots. Both preserve your Raid Leader.
- **Deck browser** — search decks by name/boss/leader/expansion, filter by Starter / Themes /
  My Decks with counts, sort by default/name/expansion, toggle unfinished decks, and see
  Starter/Theme · Expansion/Custom badges on every deck tile, pill and gallery card.
- **Expansion theme decks** — start with a valid preconstructed 6-boss deck for every one of
  the 12 expansions, plus all cards needed to play them.
- **Battle Arenas / Terrain** — **16 raid/dungeon location cards** (Molten Core, Icecrown
  Citadel, Black Temple, March on Quel'Danas, …) are collectible terrain cards. Each deck
  includes 1 terrain card, and both decks' terrain cards apply their rule modifier to the
  whole fight for both players: matching-type bosses deal +10 attack damage, gain +1 Might
  when they enter play, gain +1 Might at the start of their turn, or heal 10 HP at the start
  of their turn.
- **AI speed toggle** — switch AI turn pacing between 1×, 2× and instant in the battle topbar;
  the setting is remembered.
- **Daily & weekly rewards** — claim a free booster pack every day, complete four daily
  quests and four weekly quests (win battles, cast spells, play bosses, open packs) for coins
  and dust; daily login rewards are granted automatically with a streak notice.
- **Collection & deck QOL** — rarity completion bars, card-kind filters (Bosses/Spells/
  Terrains), bulk **Craft wishlist** button, Starred deck filter, card search in Deck Builder,
  **Matchup Lab** AI-vs-AI simulations, **Mastery tiers** (Gold ★ 10 / Diamond ◆ 25 /
  Legend ✦ 50 wins) with collection filter and preview progress, match-history mode/result/
  search filters + Recent Form strip, Pack Legendary pity progress bar, and trade filters/expiry/
  summaries.
- **Performance** — Collection and Deck Builder progressively infinite-scroll boss grids in
  48-card batches via IntersectionObserver (instead of rendering all 1,136 cards or showing a Load
  More button), heavy collection filtering/summaries are memoized, dense legendary foil sheens
  animate on hover only, and sticky nav/modal backdrop blurs were removed for smoother scrolling.
- **Polish & accessibility** — compact searchable mode deck picker (opens in a dialog so mode
  start buttons stay above the fold), numbered nav update badges with keyboard-navigable menus
  and a focus-trapped mobile sheet, collapsible Collection/Deck Builder filters, Deck Builder
  side-panel tabs, compact mobile page headers, one-screener Packs claim/controls on phones,
  mobile Raid Boss selector, human-readable daily/weekly dates, Trade Post inline display name
  and duplicate search, puzzle progress/filters, achievement Ready-first default + compact
  mobile stats + category filter, Packs mobile layout fix with a compact free-pack CTA, larger
  tab text and touch targets, plus achievement filters + Claim All Ready, Claim All quest buttons, Raid Boss
  **Next Boss** result shortcut, PvP match logs, leaderboard own-row highlight, replay
  speed/keyboard controls, Alt+1–5 section shortcuts, skip-to-content link, offline PWA
  fallback page, login 7-day calendar, wishlist highlights on shop/caravan deals, and an equipped
  title chip in the nav.
- **Cloud leaderboard (optional)** — a Netlify Function + Netlify Blobs powers online Boss Rush,
  Raid Crawl, Daily, Brawl, PvP Duel and Raid Boss leaderboards from Awards → Stats,
  Cosmetics & Save. Offline/static previews fail gracefully and local stats are unaffected.
- **Audio controls** — synthesized Web Audio SFX for packs, battles, crafting and rewards
  (no audio files needed), plus an **optional ambient music loop**. Mute toggle on the nav and
  battle topbar; the audio panel has separate SFX and music volume sliders saved per device.
- **Tutorial & onboarding** — first-time players go straight into the guided tutorial battle,
  then get a compact Quick Start recap (turn flow, Might, type wheel, keywords) with a Full
  Rules shortcut. Replay the battle or open the Quick Guide from the Battle screen.
- **Stats, history & save backup** — level/XP progress, win rate, best single hit, campaign
  completion bars, recent match history, cosmetic selection, and **Export / Import Save** JSON
  backups in Awards → Stats, Cosmetics & Save.
- **PWA / offline support** — installable web app manifest with app shortcuts and icons, a
  service worker caching the app shell/assets plus an offline fallback page, an in-app **new
  version available** reload prompt, and an offline/online connection banner.
- **Trading Post & Daily Trade Caravan** — a real TCG trading layer: create async trade offers
  backed by a Netlify Function + Blobs (shareable `RBX-XXXXXX` codes, `?trade=CODE` invite
  links, wishlist-match badges on looked-up offers, escrowed cards, cancel/claim flows), plus
  offline daily barter deals that swap duplicate cards for new ones.
- **Optional cloud save sync (Supabase)** — sign in with an email magic link or Discord OAuth
  to sync your save across devices (Awards → Stats, Cosmetics & Save → Cloud Sync).
  Local-first: disconnected/offline play is unchanged; conflicts are resolved with clear
  “Use Cloud Save” / “Upload This Device” choices.
- **184 unit tests + browser smoke suite** covering the battle engine, boss keywords (including Summon tokens,
  Lifesteal and Momentum), boss passives, Raid Leaders, battle modifiers, Terrain cards & Battle Arenas, AI
  difficulties, expansion packs, Campaign, Boss Rush, Daily Challenge, Tavern Brawl,
  Raid Crawl, Sandbox, guided tutorial, deck analysis, RB2 share codes, Achievements,
  XP/levels/cosmetics, login streaks/quest rerolls, mastery/wishlist/shop/exchange/expansion
  rewards, the 1,136-boss roster (including world bosses) and 8-type wheel, expansion mapping,
  crafting, daily quests, Arena drafting, mulligan, elite bosses, Silencing, deck validation
  and save data.
- **AI opponent** that channels Might, builds a bench, uses spells, retreats wounded bosses,
  promotes wisely, and goes for lethal.
- **Full battle UI** — a centered battlefield with each bench lined up *behind* its active
  boss. Bench bosses still show their attacks (cost pips, name, damage) and highlight any
  attack they already have the Might for. Plus hand cards, live damage previews (including
  ×2 weakness badges), battle log, floating damage numbers, attack lunge / hit shake / flash
  animations, battle modifier chips, targeting highlights, starter choice and promotion
  prompts. Bench bosses **and hand cards** show **▲ Strong / ▼ Weak** badges against the
  opposing active boss's type so you can plan plays, promotions and retreats at a glance. A
  collapsible battle log toggle is available on mobile.
- **Responsive** layout for desktop, tablet and mobile (sticky hand bar on phones).
- **No backend** — the whole game runs in the browser, and the engine is pure,
  deterministic JavaScript covered by unit tests.

---

## Quick start

Requires Node.js 18+ (Node 20+ recommended).

```bash
npm install
npm run dev        # start local dev server at http://localhost:5173
npm test           # run all tests: engine, AI, packs, decks, save data (node:test)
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
Fire ▸ Frost ▸ Nature ▸ Shadow ▸ Arcane ▸ Fel ▸ Holy ▸ Physical ▸ Fire
```

An attack deals **double damage** when the attacker's type is strong against the defender's
type. Every card lists the type it is weak to.

**Knockouts:** when a boss reaches 0 HP it goes to its owner's discard pile. If it was the
active boss, its owner sends in a benched boss; if there is no bench left, that player
loses.

**Notes:**

- On turn 1, the first player cannot use 1-Might attacks, but a **2+ Might attack** is allowed if they can afford it (via Channel Might + leader power, spells, or terrain bonuses).
- Spells ignore type matchups.
- Decks have exactly **6 bosses + 5 spells + 1 terrain** (12 cards) with at most **2 copies** of any
  card you own. If your deck runs out you simply stop drawing — no penalty.
- Retreating is the only thing that consumes Might.
- **Boss keywords** are automatic: **Taunt** stops the opposing boss from retreating or
  switching out; **Spell Shield** negates the first enemy spell that targets that boss;
  **Battlecry** triggers a bonus when the boss is played; **Enrage** adds +10 attack damage
  while damaged; **Regenerate** heals 10 HP at the start of its owner's turn; **Lifesteal**
  heals 10 HP when it damages a boss; **Momentum** grants +1 Might at the start of its
  owner's turn.
- Battles earn coins: **+200 for a win and +100 for a loss**. Packs cost **50 coins** and
  contain **10 boss cards** (9 from the chosen expansion + 1 Rare+ wildcard). Spells don't drop
  from packs — craft them with Arcane Dust.

---

## Cards

> **Complete WoW boss catalog:** the full research catalog is in
> [`docs/wow-boss-catalog.md`](docs/wow-boss-catalog.md) (machine-readable:
> [`docs/wow-boss-catalog.json`](docs/wow-boss-catalog.json)) — 1,081 raid / lair / dungeon
> boss entries plus 70 world bosses from Classic through Midnight. **The catalog is now
> implemented in-game** as **1,136 boss cards** (the original 156 + 911 raid/dungeon bosses
> + 69 world bosses), **24 spells** and **24 terrain cards**, for **1,184 cards** total.
> 1,132 bosses have local portrait art; four world bosses currently use the SVG emblem fallback.

### Bosses (1,136 — 8 types)

| Type | Bosses |
| --- | ---: |
| Fire | 87 |
| Frost | 57 |
| Nature | 217 |
| Shadow | 267 |
| Arcane | 174 |
| Fel | 66 |
| **Holy** | 56 |
| **Physical** | 212 |

| Expansion | Bosses | Expansion | Bosses |
| --- | ---: | --- | ---: |
| Classic | 210 | Legion | 120 |
| The Burning Crusade | 103 | Battle for Azeroth | 104 |
| Wrath of the Lich King | 102 | Shadowlands | 74 |
| Cataclysm | 80 | Dragonflight | 72 |
| Mists of Pandaria | 73 | The War Within | 64 |
| Warlords of Draenor | 67 | **Midnight** | 67 |

Every boss has two attacks with a Might cost (1–3) and base damage (20–85), with HP scaled
by rarity (Common 100–110, Rare 110–120, Epic 120–130, Legendary 130–140 for the new cards).
The full per-expansion, per-instance boss list (including **Midnight's 7 raids, 2 lairs and
10 dungeons**) is in the catalog document.

#### Boss keywords

Roughly a quarter of the roster has a keyword: iconic bosses (Ragnaros, The Lich King,
Onyxia, Fyrakk, Helya, Garrosh, Illidan, …) have hand-picked signatures, and the rest are
assigned deterministically so every expansion and type has variety.

| Keyword | Rule |
| --- | --- |
| **Taunt** | While active, the opposing boss cannot retreat or switch out with Shadowstep. |
| **Spell Shield** | Negates the first enemy spell that targets this boss (Shadow Bolt, Drain Life, Disarm), then breaks. |
| **Battlecry** | Triggered when played (including starting bosses): gain 1 Might, deal 15 damage to the enemy active boss, heal your active boss 15 HP, or draw 1 card. |
| **Enrage** | While damaged, this boss's attacks deal +10 damage (added before weakness doubling). |
| **Regenerate** | At the start of its owner's turn, heal 10 HP. |
| **Summon** | When played (including starting bosses), summons a 50 HP type-aligned token minion onto your bench if there is room. |
| **Lifesteal** | When this boss attacks and damages an enemy boss, it heals its owner 10 HP. |
| **Momentum** | At the start of its owner's turn, this boss gains +1 Might (disabled while silenced). |

#### Boss passives

Iconic bosses carry an extra signature passive on top of keywords:

| Passive | Rule | Example bosses |
| --- | --- | --- |
| **Ferocious** | This boss's attacks deal +5 damage. | Ragnaros, Onyxia, Illidan, Nefarian |
| **Thorns** | When attacked and it survives, deal 10 damage to the attacker. | Deathwing, C'Thun, Archimonde |
| **Undying** | The first time this boss would be defeated, it survives with 10 HP instead. | The Lich King |
| **Spell Power** | While this boss is active, your damaging spells deal +10 damage. | Kel'Thuzad, Gul'dan, Kil'jaeden, Xal'atath |
| **Giant Slayer** | This boss deals +10 damage when attacking a boss with more max HP. | Garrosh, Zul'jin, Echo of Jaina, Deathbringer Saurfang |

### Spells (21)

| Spell | Rarity | Effect |
| --- | --- | --- |
| **Healing Potion** | Common | Restore 40 HP to one of your bosses. |
| **Arcane Intellect** | Common | Draw 2 cards. |
| **Shadow Bolt** | Rare | Deal 20 damage to one of your opponent's bosses (ignores type). |
| **Bloodlust** | Common | Your next attack this turn deals +20 damage. |
| **Shadowstep** | Rare | Switch your active boss with a benched boss for free. |
| **Prayer of Healing** | Common | Restore 25 HP to all of your bosses. |
| **Frost Nova** | Rare | Deal 10 damage to all of your opponent's bosses (ignores type). |
| **Innervate** | Rare | Attach 2 Might to one of your bosses. |
| **Rallying Cry** | Rare | Attach 1 Might to each of your bosses. |
| **Disarm** | Common | Remove up to 2 Might from one of your opponent's bosses. |
| **Cleave** | Common | Deal 20 damage to the enemy active boss and 10 to their bench (ignores type). |
| **Drain Life** | Rare | Deal 20 damage to an enemy boss. Restore 20 HP to your active boss (ignores type). |
| **Sprint** | Rare | Draw 3 cards. |
| **Resurrection** | Common | Return the last boss in your discard pile to your hand. |
| **Pyroblast** | Epic | Deal 30 damage to one of your opponent's bosses (ignores type). |
| **Shield Breaker** | Rare | Remove Spell Shield from an enemy boss, then deal 15 damage to it. |
| **Execute** | Epic | Deal 25 damage to an enemy boss, or 40 if it is already damaged. |
| **Mend** | Rare | Heal one of your bosses 20 HP and attach 1 Might to it. |
| **Warhorn** | Rare | Attach 1 Might to one of your bosses and draw 1 card. |
| **Overload** | Rare | Deal 10 damage to an enemy boss and remove up to 2 of its Might. |
| **Silence** | Rare | Remove all keywords, passives and Spell Shield from an enemy boss. |
| **Blizzard** | Rare | Deal 15 damage to all of your opponent's bosses. |
| **Meteor** | Epic | Deal 40 damage to an enemy boss. (Ignores type.) |
| **Soul Rend** | Rare | Deal 25 damage to an enemy boss. Heal your active boss 25 HP. (Ignores type.) |

### Terrain cards — Battle Arenas (24 locations)

Terrain is the **third card kind** alongside bosses and spells. Every deck has exactly **1
terrain slot**, and both decks' terrain cards are active for the whole fight — their
modifiers apply to **both sides**.

| Terrain card | Type | Modifier | Rarity |
| --- | --- | --- | --- |
| Molten Core | Fire | Fire bosses' attacks deal +10 damage. | Common |
| Firelands | Fire | At the start of their turn, the active Fire boss gains +1 Might. | Rare |
| Icecrown Citadel | Frost | Frost bosses' attacks deal +10 damage. | Common |
| The Nexus | Frost | At the start of their turn, the active Frost boss heals 10 HP. | Rare |
| Emerald Nightmare | Nature | Nature bosses' attacks deal +10 damage. | Common |
| Amirdrassil, the Dream's Hope | Nature | Nature bosses gain +1 Might when they enter play. | Rare |
| Ny'alotha, the Waking City | Shadow | Shadow bosses' attacks deal +10 damage. | Common |
| Sanctum of Domination | Shadow | At the start of their turn, the active Shadow boss gains +1 Might. | Rare |
| Ulduar | Arcane | At the start of their turn, the active Arcane boss gains +1 Might. | Rare |
| Manaforge Omega | Arcane | Arcane bosses' attacks deal +10 damage. | Common |
| Black Temple | Fel | Fel bosses' attacks deal +10 damage. | Common |
| Antorus, the Burning Throne | Fel | Fel bosses gain +1 Might when they enter play. | Rare |
| March on Quel'Danas | Holy | Holy bosses' attacks deal +10 damage. | Common |
| Halls of Valor | Holy | At the start of their turn, the active Holy boss heals 10 HP. | Rare |
| Blackrock Foundry | Physical | Physical bosses' attacks deal +10 damage. | Common |
| Siege of Orgrimmar | Physical | Physical bosses gain +1 Might when they enter play. | Rare |
| Blackwing Descent | Fire | Fire bosses' attacks deal +15 damage. | Rare |
| Eye of Eternity | Frost | At the start of their turn, the active Frost boss gains +2 Might. | Rare |
| Uldir | Shadow | Shadow bosses gain +2 Might when they enter play. | Epic |
| Tomb of Sargeras | Fel | Fel bosses' attacks deal +15 damage. | Epic |
| Naxxramas | Shadow | Active bosses with a keyword deal +5 attack damage. | Rare |
| Throne of Thunder | Nature | At the start of their turn, the active Nature boss heals 10 HP. | Rare |
| Hallowfall | Holy | Holy bosses gain +1 Might when they enter play. | Rare |
| The Dreamrift | Nature | At the start of their turn, the active Nature boss gains +1 Might. | Rare |

- Terrain cards are **crafted only** (no packs). The starter collection includes 2 copies of
  all 8 Common terrains; the Rare terrains and 2 Epic terrains can be crafted with Arcane
  Dust.
- Both decks' terrains appear as banners at the top of the battlefield ("Your Terrain" /
  "Enemy Terrain"). Effects stack if both terrains match (e.g., two Fire damage terrains give
  +20). The attack-damage bonus is added before weakness doubling (like Bloodlust).
- A rematch keeps the same two terrain cards; a new battle uses each deck's own terrain.

### AI raid decks (5)

The AI difficulty selector on the Battle screen (Easy / Normal / Hard) is saved to your
profile. Easy skips spells, leader powers and retreats; Normal uses the full spell/leader/
retreat logic; Hard uses every tool at its disposal.

The AI opponent picks one of these five preset decks at random. Each contains one boss of
every type, so AI matchups stay varied.

| Deck | Bosses | Spells |
| --- | --- | --- |
| **Ashen Eclipse** | Deathwing, Sapphiron, Queen Ansurek, Sire Denathrius, Algalon, Kil'jaeden | Potion ×2, Shadow Bolt, Arcane Intellect, Bloodlust |
| **Elemental Tempest** | Ragnaros, Sindragosa, Raszageth, N'Zoth, Malygos, Illidan | Potion ×2, Bloodlust, Shadow Bolt, Shadowstep |
| **Whispers Below** | Onyxia, Kel'Thuzad, G'huun, C'Thun, Kael'thas, Archimonde | Potion ×2, Shadow Bolt ×2, Arcane Intellect |
| **Endless Nightmare** | Fyrakk, Helya, Hakkar, Yogg-Saron, The Jailer, Gul'dan | Potion ×2, Bloodlust, Shadow Bolt, Arcane Intellect |
| **Titans' Fall** | Nefarian, The Lich King, Cenarius, Garrosh Hellscream, Argus the Unmaker, Mannoroth | Potion ×2, Arcane Intellect, Bloodlust, Shadowstep |

---

## Collection, packs & deck building

### Coins and rewards

| Action | Coins |
| --- | --- |
| Win a battle (including PvP) | **+200** |
| Lose a battle (including PvP) | **+100** |
| Open an expansion pack (10 bosses) | **−50** |

You start with **1500 coins** (enough for 30 packs), a **Starter Deck** (which includes the
Molten Core terrain), **12 preconstructed expansion theme decks** (one per expansion, each
with 6 expansion bosses + 5 spells + 1 expansion terrain), 12 core starter bosses, **2 copies
of the 5 original spells** and **2 copies of all 8 Common terrain cards**. The starter
collection also includes every card needed to play the theme decks — **113 unique cards / 145
total copies** — and existing saves receive missing theme decks/cards once on load.
Spells don't drop from packs: the other spells must be crafted with Arcane
Dust in the Collection tab.

### Crafting & dusting

Extra copies beyond the 2-copy deck limit can be converted into **Arcane Dust** in the
Collection tab, then spent to craft missing cards (up to 2 copies each). Cards you don't
own show a Craft button; cards with extra copies show a Dust button.

| Rarity | Dust per extra copy | Craft cost (1 copy) |
| --- | --- | --- |
| Common | 5 | 25 |
| Rare | 15 | 75 |
| Epic | 60 | 250 |
| Legendary | 150 | 600 |

The Collection tab includes a **Dust all extras** shortcut, per-card dust/craft buttons,
and a searchable, filterable grid of all 1,136 bosses, 24 spells and 24 terrain cards with a card preview.
Spells and terrain cards are crafted only (apart from the starter collection), so dusting
duplicate bosses is the main way to build your spell and terrain collection.

### Daily rewards & quests

The Packs tab has a daily panel that resets at local midnight:

- **Free Booster Pack** — claim once per local day; it opens your currently selected
  expansion pack with the same odds and Legendary pity timer as bought packs, and counts
  toward the "Open 2 packs" quest.
- **Daily quests** (progress tracked automatically, claim rewards on the Packs tab):

| Quest | Reward |
| --- | --- |
| Win a battle | 100 coins |
| Cast 3 spells | 75 coins |
| Play 5 boss cards | 50 coins |
| Open 2 packs | 50 coins |

**Weekly quests** reset each ISO week and share progress metrics with daily quests:

| Weekly quest | Reward |
| --- | --- |
| Win 5 battles | 300 coins + 20 dust |
| Cast 15 spells | 200 coins |
| Play 25 boss cards | 150 coins |
| Open 10 packs | 200 coins |

Progress (coins, dust, collection, decks, stats, daily/weekly quest progress) is stored in
`localStorage` under the key `raidbound-save-v1`. Older version-2 saves are migrated
automatically; version-1 saves reset to the starter profile. To reset progress, clear the
site's local storage or run `localStorage.removeItem('raidbound-save-v1')` in the browser
console.

### Expansion packs

Every pack costs **50 coins** and contains **10 boss cards**:

- **9 bosses from your selected expansion** (slots 1–9)
- **1 wildcard boss from any expansion** (slot 10), always **Rare or better**
- **No spells or terrain** — spells and terrain cards are crafted only in the Collection tab
- Each expansion has its own themed booster and card back

| Pack slot | Common | Rare | Epic | Legendary |
| --- | --- | --- | --- | --- |
| Expansion slots 1–9 | 70% | 24% | 5% | 1% |
| Wildcard slot 10, Rare+ | — | 72% | 23% | 5% |

Choose the pack on the Packs tab — an expansion (Classic 210 bosses, TBC 103, Wrath 102,
Cataclysm 80, MoP 64, WoD 63, Legion 100, BFA 90, Shadowlands 68, Dragonflight 66,
The War Within 58, Midnight 63). The daily free pack uses the same selected expansion, and
the selection is remembered.

- Every pack is guaranteed at least one **Rare or better** (the wildcard slot).
- A **Legendary** is guaranteed within **20 packs** (shared pity timer across all pack types;
  it resets whenever you open one, and the Packs screen shows how many packs remain).
- Packs prefer cards you own fewer than 2 copies of, so duplicates are less likely until
  your collection fills out.
- Duplicates are still useful: you can put up to 2 copies of a card in a deck. Extra copies
  beyond 2 can be dusted for Arcane Dust in the Collection tab.
- New cards get a **“New!”** badge and the reveal shows the rarity plus your copy count.
- Packs are added to your collection automatically when opened; the reveal is just the
  celebration.

### Rarity breakdown (1,184 cards)

| Rarity | Bosses | Spells | Terrains | Total |
| --- | ---: | ---: | ---: | ---: |
| Common | 430 | 7 | 8 | 445 |
| Rare | 353 | 14 | 14 | 381 |
| Epic | 230 | 3 | 2 | 235 |
| Legendary | 123 | 0 | 0 | 123 |
| **Total** | **1,136** | **24** | **24** | **1,184** |

See [`docs/wow-boss-catalog.md`](docs/wow-boss-catalog.md) for the full boss list with
proposed types and instance names.

### Trading Post & Daily Trade Caravan

**Trade → Trading Post** adds a trading-card-game layer without needing accounts:

- **Create Trade Offer** — pick 1–3 duplicate cards to give (you always keep at least one copy)
  and optionally 1–3 cards from your **Wishlist** to request (or leave empty for a gift). Your
  offered cards are escrowed out of your collection and a shareable code like `RBX-ABC234` is
  generated. Offers expire after 7 days and can be cancelled to reclaim escrowed cards while
  still open.
- **Redeem Code** — enter a code to inspect the offer. If you own the requested cards (keeping
  at least one copy of each) you can accept the trade; you receive the offered cards
  immediately. The creator later claims the cards you gave in **My Trade Offers** (the accepted
  trade shows a **Claim Received Cards** button). The server enforces one-time acceptance and
  claim, and only the creator's private token can cancel or claim.
- **Daily Trade Caravan** — solo/offline fallback: up to 3 daily barter offers generated from
  your duplicate cards (1 duplicate → another card of the same or higher rarity). Offers rotate
  daily and each can be claimed once per day.
- **Invite links & wishlist matches** — every trade code has a **Copy Invite Link** button (`?trade=CODE` opens Trade with the code prefilled and looked up); looked-up offers highlight cards on your wishlist and whether you can fulfill the sender's request.
- **Trader name** — uses the existing profile display name (`onlineName`) and can be edited in
  the Trading screen; shown on offers you create.
- **Trade history** — recent create/accept/claim/cancel/caravan activity is saved on your
  profile, and completed trade counts appear in the header/stats.

Trading storage uses `netlify/functions/trade.mjs` + Netlify Blobs (same store as the optional
cloud leaderboard). In offline/static previews the online Trade Post shows an unavailable
message while the Daily Trade Caravan keeps working locally. Like the leaderboard, local
saves are trust-based — server-side escrow prevents code reuse/double claims, not save editing.

### Arena Draft

The **Arena** tab is a self-contained draft mode that doesn't use your collection:

- Entry costs **100 coins**.
- Draft **6 bosses** (picks 1–6), **5 spells** (picks 7–11) and **1 terrain** (pick 12).
  Each round offers 3 distinct cards to choose from, and you can never be offered a third
  copy of a card already picked.
- Fight a random preset raid deck each round until you reach **3 wins** or **2 losses**.
- Arena battles don't pay the normal battle coins — your prize is paid automatically when
  the run ends. Daily quest progress still counts (wins, spells cast, bosses played).

| Run result | Prize |
| --- | --- |
| 3 wins | 400 coins |
| 2 wins | 200 coins |
| 1 win | 100 coins |
| 0 wins | 50 coins |

### Campaign

The **Campaign** tab has **12 chapters** — one per expansion from Classic to Midnight — with
**four preset encounters each** (48 missions total):

| Mission | Enemy rules | First-clear reward |
| --- | --- | --- |
| Scouting Party | Standard stats | +80 coins, +10 dust |
| Reinforced Vanguard | Enemy bosses +15 HP | +120 coins, +15 dust |
| Elite Guard | Enemy attacks +10 damage | +160 coins, +20 dust |
| Raid Boss | Enemy bosses +25 HP, +5 attack, starting boss +1 Might | +220 coins, +30 dust |

- Rewards scale up slightly with each chapter, and first clears also progress the daily
  "Win a battle" quest.
- **Difficulty:** each chapter can be set to **Normal** or **Hard**. Hard adds +10 enemy HP
  and +5 enemy attack to every mission in that chapter and increases first-clear coins, dust
  and chapter rewards by **+50%**.
- **3★ rating:** a win is rated 1–3 stars based on how many bosses survive (3 bosses = 3★).
  The first clear with 3★ earns an extra **+60 coins +15 dust** bonus.
- **Enemy intel:** mission cards list every enemy boss (with keyword indicators), the enemy
  terrain, all five enemy spells, and the exact difficulty-adjusted modifiers and rewards.
- Clearing all four missions in a chapter unlocks the next chapter and grants a one-time
  chapter bonus (+200+ coins, +25+ dust and **1 copy of a Legendary boss card** from that
  expansion).
- Chapters unlock in order (Classic → TBC → Wrath → …). Missions within a chapter unlock in
  order, and cleared missions can be replayed for practice (no repeat rewards).
- Enemy decks are generated deterministically from that expansion's bosses and spells and
  shown on each mission card before you commit.

### Boss Rush / Gauntlet

The **Rush** tab is a no-entry-fee, eight-wave survival gauntlet:

- Pick any battle-ready deck; each wave is a random expansion's raid deck (6 bosses + 5
  spells + 1 terrain).
- Enemy difficulty escalates every wave: **+5 enemy boss HP per wave**, **+5 enemy attack
  per two waves** (wave 8: +35 HP, +15 attack), and boss rarity ramps from commons/rares in
  early waves to epics/legendaries in later waves.
- Every cleared wave banks **40 coins + 5 dust**. Retire at any time to claim the banked
  payout; losing ends the run but still pays out the waves already cleared.
- Clearing all **8 waves** also awards the champion bonus: **+150 coins + 25 dust** and
  counts toward the Gauntlet Champion achievement. Your best streak is saved.
- **Next wave preview** shows the upcoming expansion and modifiers before you commit, and
  **Endless Mode** lets you keep going past wave 8 with continued scaling and payout.
- Victory overlays offer a direct **Next Wave** button, and an active run is saved across page
  refreshes.

### Raid Boss

**Battle → Raid Boss** is a single-boss showdown: you bring a normal battle-ready deck
(6 bosses + 5 spells + 1 terrain) against one oversized raid boss card.

| Raid Boss | Type | HP | Attacks | Mechanics | Terrain | Phase 2 (at 50% HP) |
| --- | --- | ---: | --- | --- | --- | --- |
| Ragnaros | Fire | 280 | 50 / 95 | Enrage, Ferocious | Molten Core | Molten Fury: +1 Might, summons a Cinder Elemental |
| The Lich King | Frost | 370 | 60 / 115 | Taunt, Undying | Icecrown Citadel | Army of the Dead: heals 20, summons two Frost Revenants |
| G'huun | Nature | 270 | 50 / 90 | Regenerate, Lifesteal | Emerald Nightmare | Gift of the Blood God: heals 25, summons a Treant Sapling |
| C'Thun | Shadow | 360 | 55 / 110 | Taunt, Thorns | Ny'alotha | Dark Glare: 25 damage to your active boss, +1 Might |
| Argus the Unmaker | Arcane | 340 | 55 / 115 | Regenerate, Spell Shield | Ulduar | The Unmaking: restores Spell Shield, +10 attack damage |
| Kil'jaeden | Fel | 280 | 50 / 90 | Enrage, Lifesteal | Black Temple | Legion Unleashed: +1 Might, summons a Fel Imp |
| High Priest Thekal | Holy | 300 | 50 / 90 | Regenerate, Momentum | Halls of Valor | Avatar of the Light: heals 30, +2 Might |
| Garr | Physical | 260 | 50 / 95 | Enrage, Lifesteal | Blackrock Foundry | Shattered Mountain: +5 attack damage, summons an Iron Grunt |

- Raid bosses are synthetic battle-only cards: they never drop from packs, are not
  collectible and do not count toward the 1,184-card collection.
- The AI starts with a one-card deck (the boss) and no bench/spells. When damage first drops
  the boss to 50% HP or below and it survives, it enters **Phase 2** once: the effect on the
  table triggers (Might gain, healing, Spell Shield restore, attack damage bonus, direct
  damage or summoning 50-HP token adds onto its bench). If adds are summoned, clear them too
  to win.
- **Raid Enrage** is a separate berserk timer: the first time a raid boss is at **20% HP or
  lower** or reaches **turn 12** (whichever comes first; G'huun has a turn-14 timer), it is
  ENRAGED once for **+20 attack damage and +1 Might** (shown as a ☠ Enraged chip and included
  in damage previews).
- **Battle telegraphing**: boss HP bars show threshold notches at 50% (Phase 2) and 20%
  (Enrage), an Enrage countdown pill sits in the battle topbar, and Phase 2 / Enrage triggers
  pop a banner with sound instead of only adding a log line.
- **All-clear reward**: clearing all 10 raid bosses once pays **+500 coins, +75 dust** and
  unlocks the **Raid Breaker** card back; the Raid Boss screen shows a progress bar and
  all-clear reward status. First clear of each boss pays coins + dust + XP once; replays pay
  practice XP only. Progress is sanitized in the save and tracked per boss.
- Defeating your first Raid Boss and clearing all ten unlock the **Raid Boss Slayer**
  and **Raid Boss Legend** achievements/titles.

### Achievements & titles

The **Awards** tab tracks 39 achievements, including First Blood, Raid Veteran, Pack Rat,
Collector, Legend Hunter, Spellbook, World Tour, Arena Champion, Arena Veteran, Campaign
Trail, Chapter Master, Raidbound Champion, Gauntlet Champion, Endless Conqueror, Master
Crafter, Dust Buster, Daily Devotee, Rising Raid Leader, Veteran Commander, Dedicated Raider,
Brawl Champion, Puzzle Master, Crawl Conqueror, Raid Boss Slayer, Raid Boss Legend,
Duelist, Gladiator, Hat Trick, Trade Baron, Pack Fanatic, PvP Veteran, Trade Magnate,
Master Craftsman, Arena Regular, Boss Master and Boss Legend. Progress is
derived from your save automatically; completed achievements can be claimed once for
coins/dust and, for some, a cosmetic title. Claimed titles can be equipped from the Awards
tab and appear as a chip on the Battle screen.

**Awards → Stats, Cosmetics & Save** adds:
- Account level/XP progress (earn XP from battles, packs, crafting and modes).
- Stats: battles, win rate, wins/losses, best single hit, packs opened, Arena
  championships, Rush best streak and Daily clears.
- Campaign progress bars for all 12 chapters and a recent match history table.
- Cosmetic card backs and menu themes unlocked by level, rewards, or the coin shop
  (10 card backs, 6 themes; fastest Raid Boss clear turns are tracked per boss).
- Display toggles for High Contrast, Larger Text, Reduced Motion and Legendary Foil Effects.
- Save Data: **Export Save** downloads a JSON backup; **Import Save** restores and migrates
  one from a file.

### Daily Challenge

The **Daily Challenge** (Challenges → Daily Challenge) is a seeded encounter shared by everyone
each local day:

- Deterministic enemy deck (6 bosses + 5 spells + 1 terrain) and one rotating modifier
  (Fortified +15 enemy HP, Frenzied +10 enemy attack, or Overcharged +10 HP / +5 attack /
  +1 starting Might).
- First clear pays **150 coins + 20 dust + 60 XP** once per day; replays count as practice.
- Copy the **Daily Seed** (`YYYY-MM-DD`) to share the challenge with friends.

### Tavern Brawl

**Challenges → Tavern Brawl** rotates a shared rules modifier every ISO week — for example:

- **Reinforced Ranks** — all bosses have +20 HP
- **Molten Mayhem** — all attacks deal +10 damage
- **Might Surge** — both starting bosses begin with +2 Might
- **Opening Volley** — start with +1 Might and all attacks deal +5 damage
- **Glass Cannon** — all attacks deal +15 damage
- **Unyielding Horde** — enemy +20 HP / +5 attack, your bosses +10 HP
- **Ashen Siege** — enemy bosses have +30 HP, but your attacks deal +10 damage
- **Twin Fury** — both sides start with +1 Might and +10 HP

Enemy decks are generated deterministically for the week from a random expansion. First
clear each week pays **200 coins + 25 dust + 80 XP**. The screen also shows the upcoming
rotation schedule and a history of every brawl week you've cleared.

### Puzzle Boards

**Challenges → Puzzles** has thirteen fixed "Win this turn" boards that use the real engine and all
its rules (leader powers, keywords, passives, spells, type matchups, turn-1 rule):

| Puzzle | Difficulty | First-solve reward | Solution theme |
| --- | --- | --- | --- |
| First Strike | Easy | 60 coins, 10 dust | Spell Shield eats Pyroblast; Bloodlust + Sulfuras Smash = 110 |
| Cleave the Pack | Easy | 80 coins, 15 dust | One Cleave clears active + two weakened bench bosses; single-target spells leave survivors |
| Break the Ward | Medium | 100 coins, 20 dust | Shield Breaker strips Spell Shield and Thorns finishes; Might channel is already spent |
| Silence the Undying | Medium | 110 coins, 22 dust | Silence strips Undying; Molten Blast before Wrath or the attack ends your turn |
| Overload Finish | Medium | 110 coins, 22 dust | Overload + channeled Sulfuras Smash hits exact 45; Disarm, Silence and Jaina fall short |
| Storm of the Betrayer | Hard | 120 coins, 25 dust | Execute adds enough for Fel Barrage + Sulfuras Smash; Cleave/Pyroblast fall short |
| Bloodlust Gambit | Easy | 90 coins, 16 dust | Bloodlust + Tail Swipe = 100; other damage spells fall short |
| Switchblade | Medium | 105 coins, 21 dust | Shadowstep brings in 2-Might Ragnaros; Execute falls 5 short and channel is spent |
| Draw the Dragon | Hard | 125 coins, 26 dust | Medivh draws Deathwing; Battlecry + Bloodlusted Thorns = 55; Shield Break falls 5 short |
| Betrayer's Barrage | Hard | 135 coins, 28 dust | Execute + Fel Barrage clears the guard first, channeled Sulfuras finishes 75 HP |
| Blizzard Warning | Hard | 140 coins, 30 dust | Blizzard sweeps through Spell Shield to clear both guards; Wrath of Ragnaros finishes Onyxia |
| Meteor Deadline | Medium | 115 coins, 23 dust | Meteor 40 + Sulfuras Smash 35 = 75 exact; weaker spells leave Cenarius alive |
| Soul Rend Gambit | Medium | 115 coins, 23 dust | Soul Rend heals and sets up 35-damage Sulfuras Smash; older damage spells fall short |

Each puzzle shows a description, optional hint, and tracks solved status in your save. Boards
are packed with bait cards and bad-move traps: wrong spells eat your one-spell-per-turn slot
or get absorbed by Spell Shield, attacking early ends the turn, killing an active boss with a
living bench leaves a promotion prompt instead of a win, and some lines fall just a few damage
short. Use **Reset** freely to try another order.

### Guided Tutorial Battle

A scripted one-turn fight against Sindragosa walks new players through Channel Might →
playing Cenarius to the bench → using Anduin's leader power → landing Wrath of Ragnaros as
a 2-Might super-effective turn-1 attack. It launches automatically the first time a new
player opens the game; after the battle a short Quick Start recap summarises the essentials
and links to the full rules. Returning players can replay it from the Battle screen.

### Raid Crawl

**Battle → Raid Crawl** is a 7-fight roguelike run:

- Start with any battle-ready deck; after every win choose **one of three rewards** — add a boss
  (up to 9), add a spell (up to 8), or take a permanent run **boon** (Reinforced +10 boss HP,
  Empowered +5 attack damage, Quick Start +1 starting Might).
- Enemy decks ramp in rarity and stats each fight; fight 7 fields **Elite** boss variants
  (+20 HP, +5 second-attack damage).
- Retire or lose and you still keep the payout for fights cleared; clear all 7 for the champion
  payout (coins + dust + XP). Runs persist across page refreshes.

### Sandbox / Custom Game Lab

**Multiplayer → Sandbox** lets you build test battles:

- Pick your deck, enemy preset deck, both Raid Leaders and both terrains.
- Sliders for both sides: HP bonus (0–60), attack bonus (0–30), starting Might (0–3).
- Choose AI difficulty (which also controls AI deck rarity in casual battles).
- Sandbox battles pay no rewards and don't affect quests.

### Optional Cloud Sync (Supabase)

Cloud save sync is optional and uses the shared **Wrexial Game Cloud** Supabase project
(free-tier Auth + Postgres, no custom auth server). Raidbound stores its saves in
`user_saves`, separate from other games in the same project. Without config the feature
stays hidden/disabled and the game remains local-only.

1. Create a free project at [supabase.com](https://supabase.com).
2. In the Supabase SQL editor run **`supabase/schema.sql`** (creates the `user_saves` table
   with row-level security so users can only read/write their own row, plus an `updated_at`
   trigger).
3. Under **Authentication → URL Configuration**, set the Site URL to
   `https://raidbound-tcg.netlify.app` and add Redirect URLs for
   `https://raidbound-tcg.netlify.app/**` and `http://localhost:5173/**`.
4. **Email magic links** work out of the box (configure the email template if you like).
   For the **Discord** button, create an application at
   https://discord.com/developers/applications, add redirect
   `https://uyzycaxxpfjtcbebdrzs.supabase.co/auth/v1/callback` under OAuth2, then paste the
   Client ID/Secret into Supabase Auth → Providers → Discord (never commit secrets).
5. In Netlify → Site configuration → Environment variables add:
   - `VITE_SUPABASE_URL` — project URL from Supabase → Project Settings → API
   - `VITE_SUPABASE_ANON_KEY` — the public anon key (safe in the browser; RLS protects rows)
   Then redeploy.
6. Open **Awards → Stats, Cosmetics & Save → Cloud Sync** to sign in, send a magic link,
   or use Google/GitHub OAuth.

**How syncing works**
- Local `localStorage` remains the primary save; while signed in, changes are pushed to
  `user_saves` automatically (debounced).
- On sign-in the app compares local vs cloud: if only one changed it syncs automatically;
  if both changed (or it is a fresh device with an existing cloud save), it asks you to pick
  **Use Cloud Save** or **Upload This Device**.
- Signing out keeps your local save and clears sync metadata.
- The synced save also includes trade-offer tokens, so open Trade Post offers can be managed
  across devices.

### Cloud Leaderboard

A Netlify Function (`netlify/functions/leaderboard.mjs` using **Netlify Blobs**) stores optional
online top-25 leaderboards for Boss Rush, Raid Crawl, Daily Challenge, Tavern Brawl, PvP Duel
and Raid Boss. Open
**Awards → Stats, Cosmetics & Save → Cloud Leaderboard** to pick a mode, set a display name,
submit your score and refresh rankings. If the function isn't reachable (offline/static
preview), the panel shows an unavailable notice and local play is unaffected.

### Pass & Play

**Multiplayer → Pass & Play** is local two-player hotseat on one device:

- Both players pick from your collected battle-ready decks (the same deck is allowed); each
  deck's Raid Leader is used automatically. Both leader powers are once per game.
- After every turn the screen prompts you to pass the device and hides the active hand until
  the next player confirms they are ready.
- Both players use the full rules: terrain, keywords, matchup badges, leader powers, spells,
  retreats, promotions and attack previews.

### PvP Duel (online friend-code battles)

**Multiplayer → PvP Duel** adds online turn-based duels using the Supabase project:

- **Requires sign-in** (email magic link or Discord via **Awards → Stats, Cosmetics & Save →
  Cloud Sync**).
- **Host flow**: choose a battle-ready deck → **Create Match Code** → share the 6-character
  code (`ABC123`) or **Copy Invite Link** (`?pvp=ABC123` opens PvP with the code prefilled and
  looked up automatically). The host waits in a live waiting room until the guest joins.
- **Guest flow**: enter the code → preview the host's deck → choose your deck → **Join & Start
  Battle**. The canonical match state is created from both decks/leaders/terrains and stored
  in `pvp_matches`.
- **Alerts**: waiting-room joins and incoming turns trigger in-app toasts and a `⚔ Your turn`
  tab-title update; finished matches offer a copyable result summary. The starting player is
  randomized per match with the seeded engine RNG.
- **Sync**: each move is validated locally with the real engine and sent through the
  `pvp_apply_state` RPC (row-level security + version/turn checks); the opponent receives it
  through Supabase Realtime, with a 5-second polling fallback. Both clients display their own
  side at the bottom (guest view swaps player/ai roles, logs and turn indicator).
- **Resume/forfeit/rematch**: active matches are listed in **Your Matches** so either player can
  return later. A player can forfeit an active match (opponent wins) or cancel a waiting
  host match. The result screen has a **Rematch** button that creates a fresh waiting match
  with the same deck snapshot and a new shareable code.
- **Records**: finished duels are recorded once per profile with PvP wins/losses and best
  streak (plus coins for both winner and loser, XP, general win/loss totals, history and daily
  quest wins), feeding the
  **Duelist**, **Gladiator** and **Hat Trick** achievements/titles and the **PvP Duel** cloud
  leaderboard.
- **Caveat**: like local saves, the engine state is client-authoritative; the database
  enforces participant/turn/version ordering but not move legality against a modified client.
  The engine is pure JS, so server-side validation can be added later if needed.
- **Migration**: apply `supabase/migrations/*_pvp_matches.sql` via `npx supabase db push` to
  create the table, RPCs, RLS policies and `supabase_realtime` publication membership.

### Deck rules

A legal deck has **exactly 6 bosses, 5 spells and 1 terrain**, with **at most 2 copies of
any card**, and you can only use cards you own. Collection copies are shared across decks, so you never
“spend” cards by putting them in a deck.

In the **Decks** tab you can:

- Create up to 12 decks (`+ New Deck`), rename them inline, delete them, and mark one as
  your **Active Deck** (used by default on the Battle tab).
- The catalog shows **only cards you own** (unowned cards are hidden here; use the Collection
  tab to browse everything and craft what you're missing). Bosses can be filtered by 8 types,
  expansion, keyword and rarity, plus sorted by name, HP, attack damage or attack cost.
- Hover or tap any catalog card to preview it in the **side panel**; the same panel lists your
  **Current Deck** grouped into Bosses / Spells / Terrain with copy counts and one-click removal,
  deck analysis (avg HP/attack, Might curve, type coverage, warnings) plus the deck's Raid
  Leader picker and live validation.
- Switch to the **Deck Gallery** view for a visual overview of every deck (leader, boss
  portraits, spells, terrain, readiness) with one-click Edit / Set Active.
- Share/import codes now use **RB2** (`RB2:<leaderId>:<cards…>`) so the Raid Leader travels
  with the deck; legacy **RB1** codes still import (with the default leader).
- See owned count, how many copies are in the deck, and each boss's attack summary
  (Might cost + damage) right on the tile; hover a card for a full card preview.
- Add/remove copies with **− / +**; the builder tracks `Bosses x/6` and `Spells x/5` live
  and explains why a card can't be added (not owned, copy limit, slot full). It also lists any
  cards the deck needs from your collection, and filters/sorts by expansion, keyword, rarity,
  name, HP, attack damage and attack cost.
- Click **Go to Battle** once the deck is complete.
- Click **Share** on any complete deck to get a code like
  `RB1:fyrakk.helya.cenarius.denathrius.algalon.mannoroth.potion.potion.intellect.shadowbolt.bloodlust`.
  **Import** on the Decks tab accepts a pasted code (validated for 6 bosses + 5 spells + 1
  terrain, max 2 copies, known cards) and creates a new deck. Imported decks containing cards
  you don't own yet are saved but can't be used until you collect them.

### Battle speed

The battle topbar has a speed button (`1×` → `2×` → `⚡` instant) that controls how long the AI
waits between actions. It's saved in `localStorage` and applies to both regular and Arena
battles.

---

## Project structure

```
.
├─ index.html                 # Vite entry, fonts, meta
├─ netlify.toml               # Netlify build + SPA redirect config
├─ netlify/functions/         # leaderboard.mjs (cloud leaderboard) + trade.mjs (async trading Blobs)
├─ supabase/schema.sql         # Optional cloud save table + RLS policies + updated_at trigger
├─ public/
│  ├─ favicon.svg
│  ├─ portraits/              # 1,132 boss portrait images
│  ├─ spells/                 # 19 spell icon images (emblem fallback for Execute)
│  ├─ manifest.webmanifest    # PWA manifest + icon-192.png / icon-512.png
│  └─ sw.js                   # Service worker (offline app shell + asset cache)
├─ docs/                      # README screenshots + wow-boss-catalog.md/.json
├─ src/
│  ├─ main.jsx                # React bootstrap
│  ├─ App.jsx                 # Menu ↔ Game screen switch
│  ├─ audio.js                # Tiny Web Audio synth for sound effects + mute setting
│  ├─ styles.css              # Full visual design (fantasy TCG theme, responsive)
│  ├─ styles-improvements.css # UX/visual polish layer (layout, icons, cards, trading UI)
│  ├─ data/
│  │  ├─ cards.js             # 8-type wheel, 1,136 bosses, 24 spells, 24 terrains, elite variants, lookup
│  │  ├─ keywords.js          # Boss keyword definitions (incl. Summon/Momentum), glyphs, Battlecry text
│  │  ├─ passives.js          # Boss passive definitions (Ferocious/Thorns/Undying/Spell Power/Giant Slayer)
│  │  ├─ tokens.js            # Summoned token minion cards (not collectible)
│  │  ├─ puzzles.js           # 10 canned "Win this turn" board states
│  │  ├─ raidBosses.js        # 8 synthetic Raid Boss cards + definitions (not collectible)
│  │  ├─ leaders.js           # 8 Raid Leaders + once-per-game commander powers (per deck)
│  │  ├─ worldBosses.js       # 69 generated open-world bosses (from the catalog)
│  │  ├─ achievements.js      # 39 achievement definitions, rewards and titles
│  │  ├─ cosmetics.js         # Card backs (incl. Raid Breaker) + menu themes unlocked by level/rewards
│  │  ├─ campaign.js          # 12 expansion chapters, 48 deterministic preset missions
│  │  ├─ decks.js             # 5 preset AI decks
│  │  ├─ themeDecks.js        # 12 starter expansion theme decks (6 bosses + 5 spells + terrain)
│  │  ├─ arenas.js            # 24 terrain / Battle Arena location cards
│  │  ├─ expansions.js        # 12 expansions, raid/dungeon maps, expansion pack pools
│  │  └─ missingPortraits.js  # IDs without local art (currently none; fallback skips 404s)
│  ├─ game/
│  │  ├─ engine.js            # Pure game state machine (no React, no DOM)
│  │  ├─ ai.js                # Heuristic AI (returns the next action for either side)
│  │  ├─ arena.js             # Arena draft, run tracking and payouts (pure helpers)
│  │  ├─ campaign.js          # Campaign unlocks, reward previews and clear records
│  │  ├─ rush.js              # Boss Rush waves, scaling, payouts and opponent generator
│  │  ├─ achievements.js      # Achievement evaluation, claim rewards and title equipping
│  │  ├─ analyzer.js          # Deck analysis: curve, type coverage, warnings
│  │  ├─ autoBuild.js         # Auto-Build & Smart Fill deterministic deck construction
│  │  ├─ deckFilters.js       # Deck search/filter/sort + Starter/Theme/Custom metadata
│  │  ├─ pvp.js               # Online PvP Supabase RPC client, side-swap view helpers
│  │  ├─ brawl.js             # Weekly Tavern Brawl generation, modifiers, rewards
│  │  ├─ raidBosses.js        # Raid Boss deck helper, first-clear rewards, progress
│  │  ├─ trading.js           # Trade Post API client, escrow helpers, Daily Trade Caravan
│  │  ├─ sync.js              # Optional Supabase client/config + sync decision helpers
│  │  ├─ useCloudSync.js      # Local-first cloud sync hook (auth, pull/push, conflicts)
│  │  ├─ crawl.js             # Raid Crawl roguelike run, rewards, boons, payouts
│  │  ├─ aiDecks.js           # Easy/normal/hard AI opponent deck builder
│  │  ├─ online.js            # Optional cloud leaderboard client
│  │  ├─ analyzer.js          # Deck analysis: curve, type coverage, warnings
│  │  ├─ puzzles.js           # Puzzle solve tracking + rewards
│  │  ├─ tutorial.js          # Guided tutorial battle state + scripted steps
│  │  ├─ daily.js             # Seeded Daily Challenge generation + rewards
│  │  ├─ level.js             # Account XP / level curve helpers
│  │  ├─ rules.js             # Battle modifier normalization + UI rule lines/chips
│  │  ├─ speed.js             # AI speed setting + action delay helpers
│  │  └─ collection.js        # Coins, dust, packs, decks, XP, history, save data
│  └─ components/
│     ├─ TopNav.jsx           # Battle / Campaign / Rush / Arena / Decks / Collection / Packs / Awards
│     ├─ PlayScreen.jsx       # Battle tab: pick a deck, preview it, start a battle
│     ├─ CampaignScreen.jsx   # Campaign: 12 chapters, difficulty, stars, mission cards
│     ├─ RushScreen.jsx       # Boss Rush: gauntlet intro, endless toggle, wave preview
│     ├─ DailyScreen.jsx      # Daily Challenge: seeded encounter + shareable seed
│     ├─ BrawlScreen.jsx      # Weekly Tavern Brawl overview + deck picker
│     ├─ RaidBossScreen.jsx   # Raid Boss roster, boss detail, deck picker and rewards
│     ├─ PuzzlesScreen.jsx    # Puzzle list, hints and solve status
│     ├─ GuidedBattle.jsx     # Shared guided board for Tutorial + Puzzles
│     ├─ TutorialBattle.jsx   # Scripted tutorial battle wrapper
│     ├─ PuzzleBattle.jsx     # Puzzle board wrapper + first-solve reward
│     ├─ PassPlayScreen.jsx   # Pass & Play setup: decks + leaders for two players
│     ├─ CrawlScreen.jsx      # Raid Crawl roguelike: fights, rewards, boons, retire
│     ├─ SandboxScreen.jsx    # Custom Game lab: decks/leaders/terrain/sliders
│     ├─ ReplayViewer.jsx     # Step-through replay modal for last battle
│     ├─ UpdateBanner.jsx     # Service worker update prompt
│     ├─ PassPlayGame.jsx     # Local hotseat battle screen with hand-hiding pass overlay
│     ├─ AchievementsScreen.jsx # Awards hub: achievements + Stats/Cosmetics/Save tabs
│     ├─ StatsProfilePanel.jsx # Level, stats, campaign bars, history, cosmetics, save I/O
│     ├─ AudioSettings.jsx    # Mute, SFX/music sliders, ambient music toggle
│     ├─ TutorialModal.jsx    # Compact Quick Start / post-tutorial recap modal
│     ├─ ModeDeckPicker.jsx   # Shared battle-ready deck picker for special modes
│     ├─ ArenaScreen.jsx      # Arena Draft screen: draft 6 bosses + 5 spells + 1 terrain, run battles
│     ├─ ArenaBanner.jsx      # Terrain banner shown at the top of the battlefield
│     ├─ DeckBuilder.jsx      # Decks tab: edit decks, share/import codes
│     ├─ CollectionScreen.jsx # Collection tab: browse, craft and dust cards
│     ├─ TradeScreen.jsx      # Trade Post: create/redeem offers, caravan, my trades, history
│     ├─ CloudSyncPanel.jsx   # Optional cloud sync sign-in, magic link/OAuth, sync controls
│     ├─ PvpScreen.jsx        # PvP Duel lobby: create/join friend codes, match list, resume
│     ├─ PvpBattle.jsx        # Synced turn-based PvP battle screen (reuses the battle UI)
│     ├─ PacksScreen.jsx      # Packs tab: daily reward/quests, buy packs + flip reveal
│     ├─ Game.jsx             # Battle screen, AI speed, turn driver, overlays, log, rewards
│     ├─ CardView.jsx         # Full card rendering (bosses + spells)
│     ├─ BossUnit.jsx         # Active / bench board units + attack buttons
│     ├─ Portrait.jsx         # Boss portrait <img> with graceful fallback
│     ├─ SpellIcon.jsx        # Spell icon <img> with SVG emblem fallback
│     ├─ SoundToggle.jsx      # Mute/unmute button (nav + battle topbar)
│     ├─ RulesModal.jsx       # "How to Play" modal + type chips
│     └─ icons.jsx            # SVG type icons, Might, coin, dust, rarity gem, emblems
├─ tests/
│  ├─ engine.test.js          # Battle rules, spells, KO/promotion, AI games
│  ├─ collection.test.js      # Packs, pity, rarity odds, decks, crafting, dailies, save
│  ├─ arena.test.js           # Arena drafting/payouts, AI speed, deck share codes
│  ├─ modes.test.js           # Keywords, battle rules, Campaign, Boss Rush, Achievements, v5 save
│  ├─ extra.test.js           # Leaders, new spells, world bosses, XP/history/cosmetics, daily, endless
│  ├─ extra2.test.js          # Summon tokens, passives, deck analyzer, RB2 codes, brawl, puzzles, tutorial, login/rerolls
│  ├─ extra3.test.js          # Lifesteal, Silence, mulligan, elites, AI decks, new puzzles, shop, mastery, crawl
│  ├─ raidboss.test.js        # Raid Boss roster, single-boss battle, first-clear rewards and save sanitation
│  ├─ trading.test.js         # Trade escrow/accept/claim/cancel, caravan generation, save sanitation
│  ├─ decktools.test.js       # Auto-Build/Smart Fill, deck filters, casual AI theme decks
│  ├─ sync.test.js            # Cloud sync config detection, decisions and local metadata sanitation
│  ├─ pvp.test.js             # PvP state setup, side-swapping view/action mapping
│  └─ expansions.test.js      # Expansion mapping, pack pools and roster balance
```

### Engine design

- `src/game/engine.js` exposes pure functions over a JSON-serialisable state object:
  `createGame`, `chooseStarter`, `attachMight`, `playBoss`, `playSpell`, `retreat`,
  `attack`, `endTurn`, `promote`, plus an `applyAction(state, action)` router.
  Every action clones the state, validates, and either returns the next state or throws a
  readable error (shown as a toast).
- Boss keywords are implemented as engine hooks (`triggerBattlecry`, `applyRegeneration`,
  `hasActiveShield`, `tauntBlocksSwitch`, Enrage in `previewAttack`), so the AI and tests use
  the same rules as the UI.
- `createGame({ rules })` accepts a flat modifier object (`aiHpBonus`, `aiAttackBonus`,
  `aiStartMight`, …); `src/game/rules.js` normalizes it per side, and `engine.js` applies HP
  bonuses per boss instance, attack bonuses in `previewAttack`, and starting Might in
  `chooseStarter`. Campaign and Boss Rush reuse this same machinery.
- `src/game/ai.js` exposes `nextAiAction(state, side)` — the UI's AI turn driver calls it
  repeatedly with short delays; the test suite uses the same function to drive both sides
  in AI-vs-AI simulations for balance checks.

---

## Portraits & credits

- **Boss portraits** live in `public/portraits/` as `<boss-id>.jpg` (e.g.
  `public/portraits/ragnaros.jpg`, matching the card `id` in `src/data/cards.js`).
  They were pulled from [Warcraft Wiki](https://warcraft.wiki.gg) via its MediaWiki API and
  resized/compressed to ~400 px JPEGs. All character art remains the property of Blizzard
  Entertainment and is used here for a non-commercial fan project. 64 of the 69 world bosses
  have local images (Predaxas added from Wowhead); four (Rukhmar, Aggregation of Horrors,
  Cragpine and Lu'ashal) currently use the SVG emblem fallback.
- **Alternative art for the last 28 base-roster bosses:** Warcraft Wiki Adventure Guide boss banners
  (the Seven — four faction-leader banners in a 2×2 grid, Opera Hall: Beautiful Beast,
  Ring of Booty's Freehold arena screenshot, Chopper Redhook, Hadal Darkfathom, Jes Howlis,
  The Nine, and the available Midnight dungeon bosses) plus transparent NPC model renders
  from [Wowhead](https://www.wowhead.com)'s model viewer for Worldcore, Gearhold and
  Thraegar's Stand bosses. These were composited onto a dark themed backdrop so they match
  the card art frame.
- **Spell icons** live in `public/spells/` as `<spell-id>.png` (e.g.
  `public/spells/frostnova.png`, matching the spell `id` in `src/data/cards.js`). They are
  classic World of Warcraft ability/item icons sourced from Warcraft Wiki and remain the
  property of Blizzard Entertainment. Each icon also has its original SVG emblem as a
  fallback (`SpellIcon.jsx` hides a missing image so the emblem shows through).
- Cards render like this: `<Portrait id={card.id} />` over a type-colored gradient, and
  `<SpellIcon id={card.id} />` in the spell art frame. If an image is missing it hides
  itself and the emblem shows instead — no code changes needed to swap art.
- **To use your own art:** replace the file at `public/portraits/<boss-id>.jpg` (landscape
  or portrait both work; images are cropped with `object-fit: cover`) or
  `public/spells/<spell-id>.png`. To add portraits/icons for new cards, add the card to
  `src/data/cards.js` with a matching `id` and drop in the image.
- The card frames, type icons, Might icon, spell glyphs, UI, and all code are original to
  this project.

## Tests

```bash
npm test
npm run smoke   # builds, then drives headless Chrome/Edge via CDP
```

The unit suite (190 tests) covers:

- card/deck data integrity (1,136 bosses including 69 world bosses, 24 spells, 24 terrain cards, rarities, 5 AI raid decks)
- all 56 canonical WoW raids and 29 legacy dungeons are mapped to their expansions
- opening hands always contain a boss (mulligan), setup and first-turn draw
- Might attachment limits, bench limits, retreat cost, one-spell-per-turn
- attack damage, weakness doubling, Bloodlust stacking, and the turn-1 rule (1-Might attacks locked, 2+ Might attacks allowed if affordable)
- knockouts, promotion prompts, last-boss win condition
- every spell effect, including Shadow Bolt KOs, Frost Nova board wipes, Cleave splits
  (with promotions and victory), Drain Life heals, Rallying Cry, Disarm, Sprint and
  Resurrection, plus Prayer of Healing across all friendly bosses
- full games played to completion for every AI deck pairing and a player-built starter deck
- starter profile, starter collection, 12 expansion theme decks (validity + expansion mapping), existing-save theme grant migration and deck validation (counts, ownership, copy limit)
- deck tools: Auto-Build/Smart Fill legality and ownership, deck filters/search/sort/unfinished
  toggle, and normal AI mixing preset + expansion theme decks
- PvP Duel: canonical host/guest state creation, side-swap view mapping, action side mapping,
  participant/opponent naming, invite links and once-per-match PvP record/streak tracking
- improvements batch: opening-hand simulator determinism, deck duplication/cap, trade invite
  links + wishlist matching, battle result summaries, new achievements and Raid Boss leaderboard
- content/shop batch: 10 Raid Bosses incl. Nefarian & Azshara, fastest-clear turn tracking,
  coin cosmetic shop/card backs/themes, 13 puzzle boards and new puzzle solutions
- `canAddCard` limit explanations and all deck CRUD helpers (create/rename/delete/active)
- expansion packs: 10 bosses (9 from the selected expansion + 1 Rare+ wildcard) for 50 coins,
  no spells or terrain, deterministic seeds, duplicate-softening, unknown-expansion rejection
  and the 20-pack Legendary pity timer
- `openPack` coin deduction, collection updates, “new card” flags and pity counter resets
- battle reward constants (+200 win / +100 loss) and save-data repair/normalization
- terrain deck rules: exactly 1 terrain slot per deck, terrain craft/ownership/duplicate
  limits, 12-card deck share codes, starter collection with 8 common terrains, v2/v3 → v4
  terrain migration (grants starter terrains + default terrain on old decks) and v4 → v5
  campaign/achievement/title save fields
- expansion data: 12 expansions (Classic through Midnight) with at least 50 bosses each and
  all four rarities, correct expansion pools, every boss mapped to an expansion
- 8-type wheel (strong/weak links form a complete 8-type cycle), 8 types represented, and
  every boss has valid HP (90–150), two attacks, Might cost 1–3 and damage 20–90
- Terrain / Battle Arenas: 24 terrain cards covering every type, both decks' terrains applied
  at `createGame`, and all four modifiers (+10 attack damage by type, +1 Might on enter, +1
  Might at start of turn, 10 HP heal at start of turn) — including weakness stacking and
  no-op cases for non-matching bosses
- crafting & dusting: 2-copy limit, dust values by rarity, dust one card, dust all extras,
  craft costs, insufficient dust and max-copy errors
- daily free pack from the selected pack type (once per day, next-day reset, coin-free,
  pity/collection updates) and daily quest progress/claims/reset across wins, spells,
  bosses and packs
- save migration from version-2 saves to the current dust/daily schema
- Arena Draft: 6 boss + 5 spell rounds, 3 distinct options, no third copies, entry fee,
  battle deck shape, 3-win/2-loss run end and payout table
- AI speed cycling and action delay scaling, plus deck share code encoding/decoding and
  malformed/illegal code rejection
- boss keywords: data validity & spread, Battlecry triggers, Enrage +10 while damaged,
  Regenerate turn-start healing, Momentum turn-start Might, Taunt blocking
  retreat/Shadowstep, and Spell Shield absorbing the first targeted enemy spell then breaking
- bench matchup helper (strong / weak / neutral type pairs against the opposing active boss)
- battle modifiers: normalized per-side rules, HP/attack/start-Might bonuses in
  `createGame`, `chooseStarter`, `maxHp`/`effectiveHp` and `previewAttack`
- Campaign: 12 chapters × 4 deterministic decks & modifiers, sequential unlock rules,
  first-clear rewards, chapter completion card + bonus, replay no-reward and loss handling
- Boss Rush: payout schedule, wave scaling, opponent deck shape, wave advancement, loss and
  champion settlement, best-streak tracking and retire/finish helpers
- Raid Boss: 10 synthetic card roster/type coverage, single-boss deck shape, engine KO victory,
  AI turn handling, Phase 2 triggers (Might/heal/Spell Shield/attack bonus/damage/adds),
  Enrage triggers (20% HP, turn timer, no double-stack), one-time first-clear rewards,
  all-clear bonus and Raid Breaker card back, achievements, best-turn tracking and save sanitation
- Achievements: completion metrics, one-time claims, title unlocks/equipping and rewards
- save version 5 migration from v4 with campaign/achievement/title sanitization
- Raid Leaders: 8 leaders / 8 types, per-deck leader resolution, every power effect,
  once-per-game lock (no reset), AI
  leader usage and leader-powered games
- AI difficulty: normalization, Easy skipping spells/leader powers, Normal using them and
  mixing the 5 classic presets with the 12 expansion theme decks
- new spells: Pyroblast, Shield Breaker, Execute (25/40), Mend, Warhorn, Overload + shield
  interactions
- world bosses (69) + new terrains integrated into the catalog with valid stats
- profile XP/levels, match history trimming, best hit, leader/settings sanitization and
  level-gated cosmetics
- Campaign Hard mode rules/rewards, 3★ bonus + star tracking; Rush next-wave preview and
  Endless Mode past wave 8; Daily Challenge determinism and one-time first-clear rewards
- Summon keyword tokens (bench room checks, 50 HP tokens), boss passives (Ferocious, Thorns,
  Undying, Spell Power, Giant Slayer), and deck analyzer metrics/warnings
- RB2 deck share codes with Raid Leader + legacy RB1 compatibility
- Weekly Tavern Brawl determinism/first-clear rewards, rotation schedule and cleared-brawl
  history; all 13 puzzle boards solved through the real engine and their red-herring/bad-order
  lines verified as losing; weekly Puzzle Rush bonus; guided tutorial steps
- Daily login streak/gap behavior, daily quest pool rerolls, new achievement metrics, and
  history metadata sanitization
- improvements batch 2: weekly quests/reset, wishlist bulk craft, collection rarity/kind
  filters, favorite decks, trade expiry/summary helpers, daily login preview, and foil toggle
- improvements batch 3: Matchup Lab simulation, mastery tiers/achievements, bulk claim helpers,
  PvP logs, replay controls, offline fallback page and achievement filters
- Trading Post: escrow/cancel/accept/claim state transitions, server-success-only escrow,
  daily Trade Caravan generation/claims, and trade save normalization
- Cloud sync: disabled-without-config, push/pull/none/conflict decisions and sync metadata
  persistence

The browser smoke suite (`scripts/browser-smoke.mjs`) starts Vite preview + headless Chrome/Edge
over the Chrome DevTools Protocol and checks: Battle hub load, cloud sync chip, Deck Builder
opening-hand simulator + Duplicate, Deck Builder search/Matchup Lab, Collection Owned/Missing
filters + owned sort + rarity/kind filters, legendary foil render + preview, Packs weekly
quests/login calendar/claim-all/pity meter, Trade Post,
PvP Duel route, Awards, mobile bottom-nav/no horizontal overflow, no uncaught exceptions and
no error-boundary trigger.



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

- Future raids/dungeons from patches beyond Midnight 12.2.0 (and the Forever expansion)
- Online asynchronous or real-time multiplayer (Netlify Functions + database/WebSockets)
- Holographic legendary cards, alternative card arts and animated battle boards
- Multi-action raid boss turns and more raid bosses
- More keyword/passive combos and additional puzzle sets
- GitHub repository link for automatic Netlify deploys on push
