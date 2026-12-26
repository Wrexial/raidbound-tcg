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
- **1,067 bosses** — the full WoW catalog through **Midnight** (raids, lairs and dungeons)
  across **8 types**: Fire, Frost, Nature, Shadow, Arcane, Fel, **Holy** and **Physical**.
  Strong attacks deal **double damage** on an 8-type wheel. Bosses have a character portrait
  on cards and board units (SVG emblems remain as a fallback if an image is missing); spell
  cards use classic WoW ability/item icons.
- **Boss keywords** — **Taunt**, **Spell Shield**, **Battlecry**, **Enrage** and
  **Regenerate** give iconic bosses signature rules. Each is a one-line automatic effect
  shown as a colored badge on cards and board units.
- **Collection, packs & deck building** — earn coins from battles, open illustrated booster
  packs with an animated card-flip reveal (or **Skip Reveal** to see all five instantly),
  collect cards by rarity (Common / Rare / Epic / Legendary), and build your own legal decks
  in a full deck builder. Progress is saved automatically in `localStorage` — no account
  needed.
- **5 preset raid decks** (12 cards each: 6 bosses + 5 spells + 1 terrain) are used by the AI opponent.
- **14 spells** — Healing Potion, Arcane Intellect, Shadow Bolt, Bloodlust, Shadowstep,
  Prayer of Healing, Frost Nova, Innervate, Rallying Cry, Disarm, Cleave, Drain Life,
  Sprint, Resurrection.
- **12 expansion packs** — choose any expansion from Classic through **Midnight**. Each
  50-coin pack contains 5 boss cards: 4 from your chosen expansion + 1 wildcard boss (Rare or
  better) from any expansion. **Spells and terrain cards are crafted only** and no longer
  appear in packs.
- **16 collectible Terrain cards** — a third card kind alongside bosses and spells. Every
  deck has **1 terrain slot**; both decks' terrain cards apply their location modifier to the
  whole battle. Browse all **1,097 cards** with type filters and search in the Collection tab;
  extra copies beyond 2 can be dusted for **Arcane Dust** and spent to craft missing cards,
  spells and terrains.
- **Arena Draft mode** — pay 100 coins to draft 6 bosses, 5 spells and 1 terrain from scratch
  (pick 1 of 3 each round), then fight preset raid decks until 3 wins or 2 losses for up to
  400 coins.
- **Campaign — 12 chapters, 48 missions** — one chapter per expansion through Midnight with
  four fixed encounters each. Later missions add enemy battle modifiers (+HP, +attack,
  starting Might). First clears pay coins and dust; completing a chapter unlocks the next and
  grants a **Legendary card**.
- **Boss Rush / Gauntlet** — no entry fee. Fight eight waves of escalating expansion raid
  decks (+enemy HP and attack each wave). Cleared waves build a coin/dust payout that you can
  bank by retiring or win by surviving; clear all eight for the **Gauntlet Champion** bonus.
- **Achievements & titles** — 16 long-term goals across battles, packs, collection, crafting,
  Arena, Campaign and Boss Rush. Claim coin/dust rewards and equip cosmetic titles shown on
  the Battle screen.
- **Deck share codes** — share any complete deck as a text code (`RB1:…`) and import decks
  from friends in the Decks tab.
- **Battle Arenas / Terrain** — **16 raid/dungeon location cards** (Molten Core, Icecrown
  Citadel, Black Temple, March on Quel'Danas, …) are collectible terrain cards. Each deck
  includes 1 terrain card, and both decks' terrain cards apply their rule modifier to the
  whole fight for both players: matching-type bosses deal +10 attack damage, gain +1 Might
  when they enter play, gain +1 Might at the start of their turn, or heal 10 HP at the start
  of their turn.
- **AI speed toggle** — switch AI turn pacing between 1×, 2× and instant in the battle topbar;
  the setting is remembered.
- **Daily rewards & quests** — claim a free booster pack every day and complete four daily
  quests (win a battle, cast spells, play bosses, open packs) for bonus coins.
- **Sound effects with a mute toggle** — synthesized Web Audio SFX for packs, battles,
  crafting and rewards (no audio files needed), with a sound button in the nav and battle
  topbar.
- **105 unit tests** covering the battle engine, boss keywords, battle modifiers, Terrain
  cards & Battle Arenas, AI, expansion packs, Campaign, Boss Rush, Achievements, the
  1,067-boss roster and 8-type wheel, expansion mapping, crafting, daily quests, Arena
  drafting, deck codes, deck validation and save data.
- **AI opponent** that channels Might, builds a bench, uses spells, retreats wounded bosses,
  promotes wisely, and goes for lethal.
- **Full battle UI** — a centered battlefield with each bench lined up *behind* its active
  boss. Bench bosses still show their attacks (cost pips, name, damage) and highlight any
  attack they already have the Might for. Plus hand cards, live damage previews (including
  ×2 weakness badges), battle log, floating damage numbers, attack lunge / hit shake / flash
  animations, battle modifier chips, targeting highlights, starter choice and promotion
  prompts. Bench bosses show **▲ Strong / ▼ Weak** badges against the opposing active boss's
  type so you can plan promotions and retreats at a glance.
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

- The first player cannot attack on turn 1.
- Spells ignore type matchups.
- Decks have exactly **6 bosses + 5 spells + 1 terrain** (12 cards) with at most **2 copies** of any
  card you own. If your deck runs out you simply stop drawing — no penalty.
- Retreating is the only thing that consumes Might.
- **Boss keywords** are automatic: **Taunt** stops the opposing boss from retreating or
  switching out; **Spell Shield** negates the first enemy spell that targets that boss;
  **Battlecry** triggers a bonus when the boss is played; **Enrage** adds +10 attack damage
  while damaged; **Regenerate** heals 10 HP at the start of its owner's turn.
- Battles earn coins: **+200 for a win and +100 for a loss**. An expansion pack costs
  **50 coins** and contains 5 boss cards. Spells don't drop from packs — craft them with
  Arcane Dust.

---

## Cards

> **Complete WoW boss catalog:** the full research catalog is in
> [`docs/wow-boss-catalog.md`](docs/wow-boss-catalog.md) (machine-readable:
> [`docs/wow-boss-catalog.json`](docs/wow-boss-catalog.json)) — 1,081 raid / lair / dungeon
> boss entries plus 70 world bosses from Classic through Midnight. **The catalog is now
> implemented in-game** as **1,067 boss cards** (the original 156 plus 911 new bosses),
> **14 spells** and **16 terrain cards**, for **1,097 cards** total. Every boss now has a
> local portrait image (alternative official art was sourced for the last 28).

### Bosses (1,067 — 8 types)

| Type | Bosses |
| --- | ---: |
| Fire | 86 |
| Frost | 56 |
| Nature | 205 |
| Shadow | 249 |
| Arcane | 173 |
| Fel | 65 |
| **Holy** | 53 |
| **Physical** | 180 |

| Expansion | Bosses | Expansion | Bosses |
| --- | ---: | --- | ---: |
| Classic | 210 | Legion | 100 |
| The Burning Crusade | 103 | Battle for Azeroth | 90 |
| Wrath of the Lich King | 102 | Shadowlands | 68 |
| Cataclysm | 80 | Dragonflight | 66 |
| Mists of Pandaria | 64 | The War Within | 58 |
| Warlords of Draenor | 63 | **Midnight** | 63 |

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
| **Battlecry** | Triggered when played: gain 1 Might, deal 15 damage to the enemy active boss, heal your active boss 15 HP, or draw 1 card. |
| **Enrage** | While damaged, this boss's attacks deal +10 damage (added before weakness doubling). |
| **Regenerate** | At the start of its owner's turn, heal 10 HP. |

### Spells (14)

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

### Terrain cards — Battle Arenas (16 locations)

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

- Terrain cards are **crafted only** (no packs). The starter collection includes 2 copies of
  all 8 Common terrains; the 8 Rare terrains can be crafted with Arcane Dust.
- Both decks' terrains appear as banners at the top of the battlefield ("Your Terrain" /
  "Enemy Terrain"). Effects stack if both terrains match (e.g., two Fire damage terrains give
  +20). The attack-damage bonus is added before weakness doubling (like Bloodlust).
- A rematch keeps the same two terrain cards; a new battle uses each deck's own terrain.

### AI raid decks (5)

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
| Win a battle | **+200** |
| Lose a battle | **+100** |
| Open an expansion pack (5 bosses) | **−50** |

You start with **1000 coins** (enough for 20 packs), a **Starter Deck** (which includes the
Molten Core terrain), 12 starter bosses (two of each type, one copy each), **2 copies of the
5 original spells** and **2 copies of all 8 Common terrain cards**. Spells no
longer drop from packs: the other 9 spells (Prayer of Healing, Frost Nova, Innervate,
Rallying Cry, Disarm, Cleave, Drain Life, Sprint, Resurrection) must be crafted with Arcane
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
and a searchable, type-filterable grid of all 1,067 bosses and 14 spells with a card preview.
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

Progress (coins, dust, collection, decks, stats, daily quest progress) is stored in
`localStorage` under the key `raidbound-save-v1`. Older version-2 saves are migrated
automatically; version-1 saves reset to the starter profile. To reset progress, clear the
site's local storage or run `localStorage.removeItem('raidbound-save-v1')` in the browser
console.

### Expansion packs (12 expansions)

Every pack costs **50 coins** and contains **5 boss cards**:

- **4 bosses from your selected expansion** (slots 1–4)
- **1 wildcard boss from any expansion** (slot 5), always **Rare or better**
- **No spells or terrain** — spells and terrain cards are crafted only in the Collection tab

| Pack slot | Common | Rare | Epic | Legendary |
| --- | --- | --- | --- | --- |
| Expansion slots 1–4 | 70% | 24% | 5% | 1% |
| Wildcard slot 5 (Rare+) | — | 72% | 23% | 5% |

Choose the expansion pack on the Packs tab (Classic 210 bosses, TBC 103, Wrath 102,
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

### Rarity breakdown (1,097 cards)

| Rarity | Bosses | Spells | Terrains | Total |
| --- | ---: | ---: | ---: | ---: |
| Common | 402 | 7 | 8 | 417 |
| Rare | 326 | 7 | 8 | 341 |
| Epic | 219 | 0 | 0 | 219 |
| Legendary | 120 | 0 | 0 | 120 |
| **Total** | **1,067** | **14** | **16** | **1,097** |

See [`docs/wow-boss-catalog.md`](docs/wow-boss-catalog.md) for the full boss list with
proposed types and instance names.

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
- Enemy difficulty escalates every wave: **+5 enemy boss HP per wave** and **+5 enemy
  attack per two waves** (wave 8: +35 HP, +15 attack).
- Every cleared wave banks **40 coins + 5 dust**. Retire at any time to claim the banked
  payout; losing ends the run but still pays out the waves already cleared.
- Clearing all **8 waves** also awards the champion bonus: **+150 coins + 25 dust** and
  counts toward the Gauntlet Champion achievement. Your best streak is saved.

### Achievements & titles

The **Awards** tab tracks 16 achievements, including First Blood, Raid Veteran, Pack Rat,
Collector, Legend Hunter, Spellbook, World Tour, Arena Champion, Campaign Trail, Chapter
Master, Gauntlet Champion, Master Crafter and Dust Buster. Progress is derived from your
save automatically; completed achievements can be claimed once for coins/dust and, for
some, a cosmetic title. Claimed titles can be equipped from the Awards tab and appear as a
chip on the Battle screen.

### Deck rules

A legal deck has **exactly 6 bosses, 5 spells and 1 terrain**, with **at most 2 copies of
any card**, and you can only use cards you own. Collection copies are shared across decks, so you never
“spend” cards by putting them in a deck.

In the **Decks** tab you can:

- Create up to 12 decks (`+ New Deck`), rename them inline, delete them, and mark one as
  your **Active Deck** (used by default on the Battle tab).
- Browse all 1,067 bosses (filterable by 8 types), 14 spells and 16 terrain cards — unowned
  cards are shown greyed out so you can see what to seek in packs or craft in the Collection
  tab.
- See owned count, how many copies are in the deck, and each boss's attack summary
  (Might cost + damage) right on the tile; hover a card for a full card preview.
- Add/remove copies with **− / +**; the builder tracks `Bosses x/6` and `Spells x/5` live
  and explains why a card can't be added (not owned, copy limit, slot full).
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
├─ public/
│  ├─ favicon.svg
│  ├─ portraits/              # 1,067 boss portrait images (every boss)
│  └─ spells/                 # 14 spell icon images (<spell-id>.png)
├─ docs/                      # README screenshots + wow-boss-catalog.md/.json
├─ src/
│  ├─ main.jsx                # React bootstrap
│  ├─ App.jsx                 # Menu ↔ Game screen switch
│  ├─ audio.js                # Tiny Web Audio synth for sound effects + mute setting
│  ├─ styles.css              # Full visual design (fantasy TCG theme, responsive)
│  ├─ data/
│  │  ├─ cards.js             # 8-type wheel, 1,067 bosses, 14 spells, lookup helpers
│  │  ├─ keywords.js          # Boss keyword definitions, glyphs and Battlecry text
│  │  ├─ achievements.js      # 16 achievement definitions, rewards and titles
│  │  ├─ campaign.js          # 12 expansion chapters, 48 deterministic preset missions
│  │  ├─ decks.js             # 5 preset decks
│  │  ├─ arenas.js            # 16 terrain / Battle Arena location cards
│  │  ├─ expansions.js        # 12 expansions, raid/dungeon maps, expansion pack pools
│  │  └─ missingPortraits.js  # IDs without local art (currently none; fallback skips 404s)
│  ├─ game/
│  │  ├─ engine.js            # Pure game state machine (no React, no DOM)
│  │  ├─ ai.js                # Heuristic AI (returns the next action for either side)
│  │  ├─ arena.js             # Arena draft, run tracking and payouts (pure helpers)
│  │  ├─ campaign.js          # Campaign unlocks, reward previews and clear records
│  │  ├─ rush.js              # Boss Rush waves, scaling, payouts and opponent generator
│  │  ├─ achievements.js      # Achievement evaluation, claim rewards and title equipping
│  │  ├─ rules.js             # Battle modifier normalization + UI rule lines/chips
│  │  ├─ speed.js             # AI speed setting + action delay helpers
│  │  └─ collection.js        # Coins, dust, packs, deck validation, share codes, save data
│  └─ components/
│     ├─ TopNav.jsx           # Battle / Campaign / Rush / Arena / Decks / Collection / Packs / Awards
│     ├─ PlayScreen.jsx       # Battle tab: pick a deck, preview it, start a battle
│     ├─ CampaignScreen.jsx   # Campaign tab: 12 chapters, mission cards, deck picker
│     ├─ RushScreen.jsx       # Rush tab: gauntlet intro, wave tracker, opponent, payouts
│     ├─ AchievementsScreen.jsx # Awards tab: progress, claims, equippable titles
│     ├─ ModeDeckPicker.jsx   # Shared battle-ready deck picker for Campaign & Rush
│     ├─ ArenaScreen.jsx      # Arena tab: draft 6 bosses + 5 spells + 1 terrain, run battles
│     ├─ ArenaBanner.jsx      # Terrain banner shown at the top of the battlefield
│     ├─ DeckBuilder.jsx      # Decks tab: edit decks, share/import codes
│     ├─ CollectionScreen.jsx # Collection tab: browse, craft and dust cards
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
  Entertainment and is used here for a non-commercial fan project.
- **Alternative art for the last 28 bosses:** Warcraft Wiki Adventure Guide boss banners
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
```

The suite (105 tests) covers:

- card/deck data integrity (1,067 bosses, 14 spells, 16 terrain cards, rarities, 5 AI raid decks)
- all 56 canonical WoW raids and 29 legacy dungeons are mapped to their expansions
- opening hands always contain a boss (mulligan), setup and first-turn draw
- Might attachment limits, bench limits, retreat cost, one-spell-per-turn
- attack damage, weakness doubling, Bloodlust stacking, first-turn restriction
- knockouts, promotion prompts, last-boss win condition
- every spell effect, including Shadow Bolt KOs, Frost Nova board wipes, Cleave splits
  (with promotions and victory), Drain Life heals, Rallying Cry, Disarm, Sprint and
  Resurrection, plus Prayer of Healing across all friendly bosses
- full games played to completion for every AI deck pairing and a player-built starter deck
- starter profile, starter collection and deck validation (counts, ownership, copy limit)
- `canAddCard` limit explanations and all deck CRUD helpers (create/rename/delete/active)
- expansion packs: 5 bosses (4 from the selected expansion + 1 Rare+ wildcard), no spells or terrain,
  deterministic seeds, duplicate-softening, unknown-expansion rejection and the 20-pack
  Legendary pity timer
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
- Terrain / Battle Arenas: 16 terrain cards covering every type, both decks' terrains applied
  at `createGame`, and all four modifiers (+10 attack damage by type, +1 Might on enter, +1
  Might at start of turn, 10 HP heal at start of turn) — including weakness stacking and
  no-op cases for non-matching bosses
- crafting & dusting: 2-copy limit, dust values by rarity, dust one card, dust all extras,
  craft costs, insufficient dust and max-copy errors
- daily free pack from the selected expansion (once per day, next-day reset, coin-free,
  pity/collection updates) and daily quest progress/claims/reset across wins, spells,
  bosses and packs
- save migration from version-2 saves to the current dust/daily schema
- Arena Draft: 6 boss + 5 spell rounds, 3 distinct options, no third copies, entry fee,
  battle deck shape, 3-win/2-loss run end and payout table
- AI speed cycling and action delay scaling, plus deck share code encoding/decoding and
  malformed/illegal code rejection
- boss keywords: data validity & spread, Battlecry triggers, Enrage +10 while damaged,
  Regenerate turn-start healing, Taunt blocking retreat/Shadowstep, and Spell Shield
  absorbing the first targeted enemy spell then breaking
- bench matchup helper (strong / weak / neutral type pairs against the opposing active boss)
- battle modifiers: normalized per-side rules, HP/attack/start-Might bonuses in
  `createGame`, `chooseStarter`, `maxHp`/`effectiveHp` and `previewAttack`
- Campaign: 12 chapters × 4 deterministic decks & modifiers, sequential unlock rules,
  first-clear rewards, chapter completion card + bonus, replay no-reward and loss handling
- Boss Rush: payout schedule, wave scaling, opponent deck shape, wave advancement, loss and
  champion settlement, best-streak tracking and retire/finish helpers
- Achievements: completion metrics, one-time claims, title unlocks/equipping and rewards
- save version 5 migration from v4 with campaign/achievement/title sanitization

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

- Raid leaders / hero powers for extra deck identity (and more keyword variety, e.g. summoning)
- Future raids/dungeons from patches beyond Midnight 12.2.0 (and the Forever expansion)
- Daily challenge mode with special rules or seeded modifiers
- Puzzle challenges ("win this turn" boards)
- Background music and holographic legendary cards
- Interactive first-time tutorial / onboarding
- PWA/offline support
- Local pass-and-play or online multiplayer (Netlify Functions + WebSockets/Firebase)
- GitHub repository link for automatic Netlify deploys on push
