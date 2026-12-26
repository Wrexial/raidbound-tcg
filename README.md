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
- **156 bosses** — raid bosses plus **30 dungeon bosses** — across **6 elemental types**
  (Fire, Frost, Nature, Shadow, Arcane, Fel — 26 per type). Every raid in WoW history (all
  56 instances from Classic through The War Within) is represented alongside 29 dungeons,
  with at least 13 bosses in every expansion.
  with a clean rock-paper-scissors-style type wheel: strong attacks deal **double damage** —
  each with a character portrait on its card and board unit, and spell cards use classic
  WoW ability/item icons (SVG emblems remain as a fallback if an image is missing).
- **Collection, packs & deck building** — earn coins from battles, open illustrated booster
  packs with an animated card-flip reveal, collect cards by rarity (Common / Rare / Epic /
  Legendary), and build your own legal decks in a full deck builder. Progress is saved
  automatically in `localStorage` — no account needed.
- **5 preset raid decks** (11 cards each: 6 bosses + 5 spells, one boss of each type) are
  used by the AI opponent.
- **14 spells** — Healing Potion, Arcane Intellect, Shadow Bolt, Bloodlust, Shadowstep,
  Prayer of Healing, Frost Nova, Innervate, Rallying Cry, Disarm, Cleave, Drain Life,
  Sprint, Resurrection.
- **11 expansion packs** — choose any expansion (Classic, TBC, Wrath, Cataclysm, MoP, WoD,
  Legion, BFA, Shadowlands, Dragonflight or The War Within). Each 60-coin pack contains 3
  boss cards: 2 from your chosen expansion + 1 wildcard boss (Rare or better) from any
  expansion. **Spells are crafted only** and no longer appear in packs.
- **Collection tab with crafting & dusting** — browse all 170 cards with type filters and
  search; extra copies beyond 2 can be dusted for **Arcane Dust** and spent to craft the
  cards (and spells) you're missing.
- **Arena Draft mode** — pay 100 coins to draft 6 bosses and 5 spells from scratch (pick 1 of
  3 each round), then fight preset raid decks until 3 wins or 2 losses for up to 400 coins.
- **Deck share codes** — share any complete deck as a text code (`RB1:…`) and import decks
  from friends in the Decks tab.
- **AI speed toggle** — switch AI turn pacing between 1×, 2× and instant in the battle topbar;
  the setting is remembered.
- **Daily rewards & quests** — claim a free booster pack every day and complete four daily
  quests (win a battle, cast spells, play bosses, open packs) for bonus coins.
- **Sound effects with a mute toggle** — synthesized Web Audio SFX for packs, battles,
  crafting and rewards (no audio files needed), with a sound button in the nav and battle
  topbar.
- **84 unit tests** covering the battle engine, AI, expansion packs, the 156-boss roster,
  raid/dungeon coverage, crafting, daily quests, Arena drafting, deck codes, deck validation
  and save data.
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
- Decks have exactly **6 bosses + 5 spells** (11 cards) with at most **2 copies** of any
  card you own. If your deck runs out you simply stop drawing — no penalty.
- Retreating is the only thing that consumes Might.
- Battles earn coins: **+200 for a win and +100 for a loss**. An expansion pack costs
  **60 coins** and contains 3 boss cards. Spells don't drop from packs — craft them with
  Arcane Dust.

---

## Cards

> **Complete WoW boss catalog:** see [`docs/wow-boss-catalog.md`](docs/wow-boss-catalog.md)
> (machine-readable: [`docs/wow-boss-catalog.json`](docs/wow-boss-catalog.json)) for all
> **1,081 raid / lair / dungeon boss entries from Classic through Midnight** (including the
> 7 Midnight raids, 2 lairs and 10 dungeons) plus 70 world bosses, with a proposed **8-type**
> assignment (adds **Holy** and **Physical**) while keeping the 6-boss deck limit. That
> catalog is a planning document — the live game currently has the 156 bosses below.

### Bosses (156 — 26 per type)

| Type | Bosses |
| --- | --- |
| **Fire** | Ragnaros, Deathwing, Fyrakk, Nefarian, Onyxia, Baron Geddon, Alysrazor, Sartharion, Blackhand, Halion, Magmaw, Baleroc, Flamebender Ka'graz, Painsmith Raznal, Tindral Sageswift, Sprocketmonger Lockenstock, Majordomo Executus, Majordomo Staghelm, Operator Thogar, Wrathion, Magmorax, Epoch Hunter, Liu Flameheart, High Sage Viryx, Shade of Medivh, Prioress Murrpray |
| **Frost** | The Lich King, Kel'Thuzad, Sindragosa, Helya, Sapphiron, Hodir, Anub'arak, Lady Vashj, Toravon the Ice Watcher, Jaina Proudmoore, Queen Azshara, Hagara, Mistress Sassz'ine, Remnant of Ner'zhul, Broodkeeper Diurna, Rasha'nan, Patchwerk, Blood-Queen Lana'thel, Lei Shi, Orgozoa, The Tarragrue, Ymiron, Ozumat, Skylord Tovra, Lord Stormsong, Nalthor the Rimebinder |
| **Nature** | G'huun, Raszageth, Queen Ansurek, Cenarius, Hakkar, Al'Akir, Freya, Gruul the Dragonkiller, Zul'jin, Lei Shen, Grand Empress Shek'zeer, Garalon, Eonar, Ra-den, Kurog Grimtotem, Broodtwister Ovi'nax, Thorim, Tectus, Odyn, Huntsman Altimor, Dathea, Ascended, Hogger, Loken, Yan-Zhu the Uncasked, Decatriarch Wratheye, Ki'katal the Harvester |
| **Shadow** | C'Thun, Yogg-Saron, N'Zoth, Garrosh Hellscream, Sire Denathrius, Sylvanas Windrunner, Xavius, Cho'gall, Sha of Fear, Uu'nat, Dimensius the All-Devouring, Thaddius, Sha of Pride, King Rastakhan, Anduin Wrynn, Scalecommander Sarkareth, Ultraxion, Gara'jal the Spiritbinder, Shadow-Lord Iskar, Echo of Neltharion, The Bloodbound Horror, Edwin VanCleef, Herald Volazj, Sha of Doubt, Gorak Tul, Mueh'zala |
| **Arcane** | Argus the Unmaker, Algalon the Observer, The Jailer, Malygos, Kael'thas Sunstrider, Kalecgos, Prince Malchezaar, Ossirian the Unscarred, Elegon, Imperator Mar'gok, Chrome King Gallywix, Tsulong, High Tinker Mekkatorque, Artificer Xy'mox, Nymue, Plexus Sentinel, Shade of Aran, Dark Animus, Elisande, Fatescribe Roh-Kalo, Nexus-King Salhadaar, Murozond, High Priestess Azil, King Mechagon, Devos, Echo of Doragosa |
| **Fel** | Illidan Stormrage, Kil'jaeden, Archimonde, Gul'dan, Mannoroth, Magtheridon, Tichondrius, Argaloth, Fallen Avatar, Kazzara, Lord Jaraxxus, Xhul'horac, Tyrant Velhari, Zakuun, Soulrender Dormazain, Soulbinder Naazindhri, Brutallus, Occu'thar, Varimathras, Vectis, Forgeweaver Araz, Balnazzar, Keli'dan the Breaker, Teron'gor, Cordana Felsong, Mephistroth |

Each boss has two attacks with a Might cost (1–3) and base damage (20–85). Boss cards show
their raid or dungeon beneath the stats.

### Raid & dungeon coverage (56 raids + 29 dungeons)

Every instanced raid in WoW history — from Classic through The War Within — has at least one
boss card in Raidbound, joined by 29 dungeon bosses. The roster is spread across **11
expansions** with at least 13 bosses per expansion: Classic 15, TBC 14, Wrath 17, Cataclysm
14, MoP 14, WoD 14, Legion 14, BFA 14, Shadowlands 14, Dragonflight 13, The War Within 13.

| Raid / Dungeon | Boss(es) in Raidbound |
| --- | --- |
| **Classic** | |
| Molten Core *(raid)* | Ragnaros, Baron Geddon, Majordomo Executus |
| Onyxia's Lair *(raid)* | Onyxia |
| Blackwing Lair *(raid)* | Nefarian |
| Zul'Gurub *(raid)* | Hakkar |
| Ruins of Ahn'Qiraj *(raid)* | Ossirian the Unscarred |
| Temple of Ahn'Qiraj *(raid)* | C'Thun |
| Naxxramas *(raid)* | Kel'Thuzad, Sapphiron, Thaddius, Patchwerk |
| Deadmines *(dungeon)* | Edwin VanCleef |
| Stratholme *(dungeon)* | Balnazzar |
| Stormwind Stockade *(dungeon)* | Hogger |
| **The Burning Crusade** | |
| Karazhan *(raid)* | Prince Malchezaar, Shade of Aran |
| Gruul's Lair *(raid)* | Gruul the Dragonkiller |
| Magtheridon's Lair *(raid)* | Magtheridon |
| Serpentshrine Cavern *(raid)* | Lady Vashj |
| Tempest Keep *(raid)* | Kael'thas Sunstrider |
| Battle for Mount Hyjal *(raid)* | Tichondrius |
| Black Temple *(raid)* | Illidan Stormrage |
| Sunwell Plateau *(raid)* | Kil'jaeden, Kalecgos, Brutallus |
| Zul'Aman *(raid)* | Zul'jin |
| Old Hillsbrad Foothills *(dungeon)* | Epoch Hunter |
| The Blood Furnace *(dungeon)* | Keli'dan the Breaker |
| **Wrath of the Lich King** | |
| Eye of Eternity *(raid)* | Malygos |
| Obsidian Sanctum *(raid)* | Sartharion |
| Ulduar *(raid)* | Yogg-Saron, Algalon the Observer, Hodir, Freya, Thorim |
| Trial of the Crusader *(raid)* | Anub'arak, Lord Jaraxxus |
| Icecrown Citadel *(raid)* | The Lich King, Sindragosa, Blood-Queen Lana'thel |
| Vault of Archavon *(raid)* | Toravon the Ice Watcher |
| Ruby Sanctum *(raid)* | Halion |
| Utgarde Pinnacle *(dungeon)* | Ymiron |
| Halls of Lightning *(dungeon)* | Loken |
| Ahn'kahet *(dungeon)* | Herald Volazj |
| **Cataclysm** | |
| Blackwing Descent *(raid)* | Magmaw |
| Bastion of Twilight *(raid)* | Cho'gall |
| Throne of the Four Winds *(raid)* | Al'Akir |
| Firelands *(raid)* | Alysrazor, Baleroc, Majordomo Staghelm |
| Dragon Soul *(raid)* | Deathwing, Hagara, Ultraxion |
| Baradin Hold *(raid)* | Argaloth, Occu'thar |
| End Time *(dungeon)* | Murozond |
| Throne of the Tides *(dungeon)* | Ozumat |
| The Stonecore *(dungeon)* | High Priestess Azil |
| **Mists of Pandaria** | |
| Mogu'shan Vaults *(raid)* | Elegon, Gara'jal the Spiritbinder |
| Heart of Fear *(raid)* | Grand Empress Shek'zeer, Garalon |
| Terrace of Endless Spring *(raid)* | Sha of Fear, Tsulong, Lei Shi |
| Throne of Thunder *(raid)* | Lei Shen, Dark Animus |
| Siege of Orgrimmar *(raid)* | Garrosh Hellscream, Sha of Pride |
| Temple of the Jade Serpent *(dungeon)* | Liu Flameheart, Sha of Doubt |
| Stormstout Brewery *(dungeon)* | Yan-Zhu the Uncasked |
| **Warlords of Draenor** | |
| Highmaul *(raid)* | Imperator Mar'gok, Tectus |
| Blackrock Foundry *(raid)* | Blackhand, Flamebender Ka'graz, Operator Thogar |
| Hellfire Citadel *(raid)* | Archimonde, Mannoroth, Xhul'horac, Tyrant Velhari, Zakuun, Shadow-Lord Iskar |
| Grimrail Depot *(dungeon)* | Skylord Tovra |
| Skyreach *(dungeon)* | High Sage Viryx |
| Auchindoun *(dungeon)* | Teron'gor |
| **Legion** | |
| Emerald Nightmare *(raid)* | Cenarius, Xavius |
| Trial of Valor *(raid)* | Helya, Odyn |
| The Nighthold *(raid)* | Gul'dan, Elisande |
| Tomb of Sargeras *(raid)* | Fallen Avatar, Mistress Sassz'ine |
| Antorus *(raid)* | Argus the Unmaker, Eonar, Varimathras |
| Vault of the Wardens *(dungeon)* | Cordana Felsong |
| Return to Karazhan *(dungeon)* | Shade of Medivh |
| Cathedral of Eternal Night *(dungeon)* | Mephistroth |
| **Battle for Azeroth** | |
| Uldir *(raid)* | G'huun, Vectis |
| Battle of Dazar'alor *(raid)* | Jaina Proudmoore, King Rastakhan, High Tinker Mekkatorque |
| Crucible of Storms *(raid)* | Uu'nat |
| The Eternal Palace *(raid)* | Queen Azshara, Orgozoa |
| Ny'alotha *(raid)* | N'Zoth, Ra-den, Wrathion |
| Waycrest Manor *(dungeon)* | Gorak Tul |
| Shrine of the Storm *(dungeon)* | Lord Stormsong |
| Operation: Mechagon *(dungeon)* | King Mechagon |
| **Shadowlands** | |
| Castle Nathria *(raid)* | Sire Denathrius, Artificer Xy'mox, Huntsman Altimor |
| Sanctum of Domination *(raid)* | Sylvanas Windrunner, Soulrender Dormazain, Painsmith Raznal, Remnant of Ner'zhul, Fatescribe Roh-Kalo, The Tarragrue |
| Sepulcher of the First Ones *(raid)* | The Jailer, Anduin Wrynn |
| The Necrotic Wake *(dungeon)* | Nalthor the Rimebinder |
| Spires of Ascension *(dungeon)* | Devos |
| De Other Side *(dungeon)* | Mueh'zala |
| **Dragonflight** | |
| Vault of the Incarnates *(raid)* | Raszageth, Broodkeeper Diurna, Kurog Grimtotem, Dathea, Ascended |
| Aberrus *(raid)* | Kazzara, Scalecommander Sarkareth, Echo of Neltharion, Magmorax |
| Amirdrassil *(raid)* | Fyrakk, Tindral Sageswift, Nymue |
| Brackenhide Hollow *(dungeon)* | Decatriarch Wratheye |
| Algeth'ar Academy *(dungeon)* | Echo of Doragosa |
| **The War Within** | |
| Nerub-ar Palace *(raid)* | Queen Ansurek, Rasha'nan, Broodtwister Ovi'nax, The Bloodbound Horror |
| Liberation of Undermine *(raid)* | Chrome King Gallywix, Sprocketmonger Lockenstock |
| Manaforge Omega *(raid)* | Dimensius the All-Devouring, Soulbinder Naazindhri, Plexus Sentinel, Nexus-King Salhadaar, Forgeweaver Araz |
| Ara-Kara, City of Echoes *(dungeon)* | Ki'katal the Harvester |
| Priory of the Sacred Flame *(dungeon)* | Prioress Murrpray |

Trial of the Crusader also includes Lord Jaraxxus as an extra boss from an already-covered
raid.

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
| Open an expansion pack (3 bosses) | **−60** |

You start with **1000 coins** (enough for 16 packs), a **Starter Deck**, 12 starter bosses
(two of each type, one copy each) and **2 copies of the 5 original spells**. Spells no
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
and a searchable, type-filterable grid of all 156 bosses and 14 spells with a card preview.
Spells are crafted only (apart from the starter spells), so dusting duplicate bosses is the
main way to build your spell collection.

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

### Expansion packs (11 expansions)

Every pack costs **60 coins** and contains **3 boss cards**:

- **2 bosses from your selected expansion** (slots 1–2)
- **1 wildcard boss from any expansion** (slot 3), always **Rare or better**
- **No spells** — spells are crafted only in the Collection tab

| Pack slot | Common | Rare | Epic | Legendary |
| --- | --- | --- | --- | --- |
| Expansion slots 1–2 | 70% | 24% | 5% | 1% |
| Wildcard slot 3 (Rare+) | — | 72% | 23% | 5% |

Choose the expansion pack on the Packs tab (Classic 15 bosses, TBC 14, Wrath 17, Cataclysm
14, MoP 14, WoD 14, Legion 14, BFA 14, Shadowlands 14, Dragonflight 13, The War Within 13).
The daily free pack uses the same selected expansion, and the selection is remembered.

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

### Rarity breakdown (170 cards)

- **Legendary (17):** Deathwing, The Lich King, C'Thun, Argus the Unmaker, Illidan Stormrage, Al'Akir, Sylvanas Windrunner, Blackhand, Jaina Proudmoore, Queen Azshara, Lei Shen, Dimensius the All-Devouring, Chrome King Gallywix, Lord Jaraxxus, Scalecommander Sarkareth, Echo of Neltharion, Murozond
- **Epic (37):** Ragnaros, Kel'Thuzad, G'huun, N'Zoth, The Jailer, Kil'jaeden, Baron Geddon, Xavius, Kalecgos, Sartharion, Lady Vashj, Grand Empress Shek'zeer, Cho'gall, Imperator Mar'gok, Fallen Avatar, Sha of Pride, Zakuun, Eonar, Anduin Wrynn, Kurog Grimtotem, Nymue, Plexus Sentinel, Broodtwister Ovi'nax, Patchwerk, Brutallus, Blood-Queen Lana'thel, Ultraxion, Dark Animus, Elisande, Nexus-King Salhadaar, Balnazzar, Ymiron, Ozumat, Sha of Doubt, Teron'gor, Mephistroth, King Mechagon
- **Rare (56):** Nefarian, Helya, Raszageth, Queen Ansurek, Yogg-Saron, Garrosh Hellscream, Malygos, Kael'thas Sunstrider, Archimonde, Gul'dan, Alysrazor, Anub'arak, Prince Malchezaar, Magtheridon, Halion, Gruul the Dragonkiller, Sha of Fear, Elegon, Argaloth, Thaddius, Baleroc, Xhul'horac, Tyrant Velhari, Mistress Sassz'ine, King Rastakhan, Remnant of Ner'zhul, Artificer Xy'mox, Broodkeeper Diurna, Soulbinder Naazindhri, Majordomo Executus, Shade of Aran, Thorim, Majordomo Staghelm, Gara'jal the Spiritbinder, Shadow-Lord Iskar, Odyn, Wrathion, Fatescribe Roh-Kalo, Dathea, Ascended, Edwin VanCleef, Epoch Hunter, Loken, Liu Flameheart, High Sage Viryx, Shade of Medivh, Lord Stormsong, Devos, Mueh'zala, Echo of Doragosa, Shadow Bolt, Shadowstep, Innervate, Frost Nova, Rallying Cry, Drain Life, Sprint
- **Common (60):** Fyrakk, Onyxia, Sindragosa, Sapphiron, Cenarius, Hakkar, Sire Denathrius, Algalon the Observer, Mannoroth, Hodir, Freya, Tichondrius, Magmaw, Toravon the Ice Watcher, Zul'jin, Uu'nat, Ossirian the Unscarred, Kazzara, Hagara, Garalon, Tsulong, Flamebender Ka'graz, High Tinker Mekkatorque, Ra-den, Soulrender Dormazain, Painsmith Raznal, Tindral Sageswift, Sprocketmonger Lockenstock, Rasha'nan, Occu'thar, Lei Shi, Tectus, Operator Thogar, Varimathras, Vectis, Orgozoa, Huntsman Altimor, The Tarragrue, Magmorax, The Bloodbound Horror, Forgeweaver Araz, Hogger, Keli'dan the Breaker, Herald Volazj, High Priestess Azil, Yan-Zhu the Uncasked, Skylord Tovra, Cordana Felsong, Gorak Tul, Nalthor the Rimebinder, Decatriarch Wratheye, Ki'katal the Harvester, Prioress Murrpray, Healing Potion, Arcane Intellect, Bloodlust, Prayer of Healing, Disarm, Cleave, Resurrection

### Arena Draft

The **Arena** tab is a self-contained draft mode that doesn't use your collection:

- Entry costs **100 coins**.
- Draft **6 bosses** (picks 1–6) and **5 spells** (picks 7–11). Each round offers 3 distinct
  cards to choose from, and you can never be offered a third copy of a card already picked.
- Fight a random preset raid deck each round until you reach **3 wins** or **2 losses**.
- Arena battles don't pay the normal battle coins — your prize is paid automatically when
  the run ends. Daily quest progress still counts (wins, spells cast, bosses played).

| Run result | Prize |
| --- | --- |
| 3 wins | 400 coins |
| 2 wins | 200 coins |
| 1 win | 100 coins |
| 0 wins | 50 coins |

### Deck rules

A legal deck has **exactly 6 bosses and 5 spells**, with **at most 2 copies of any card**,
and you can only use cards you own. Collection copies are shared across decks, so you never
“spend” cards by putting them in a deck.

In the **Decks** tab you can:

- Create up to 12 decks (`+ New Deck`), rename them inline, delete them, and mark one as
  your **Active Deck** (used by default on the Battle tab).
- Browse all 156 bosses (filterable by type) and all 14 spells — unowned cards are shown
  greyed out so you can see what to seek in packs or craft in the Collection tab.
- See owned count, how many copies are in the deck, and each boss's attack summary
  (Might cost + damage) right on the tile; hover a card for a full card preview.
- Add/remove copies with **− / +**; the builder tracks `Bosses x/6` and `Spells x/5` live
  and explains why a card can't be added (not owned, copy limit, slot full).
- Click **Go to Battle** once the deck is complete.
- Click **Share** on any complete deck to get a code like
  `RB1:fyrakk.helya.cenarius.denathrius.algalon.mannoroth.potion.potion.intellect.shadowbolt.bloodlust`.
  **Import** on the Decks tab accepts a pasted code (validated for 6 bosses + 5 spells, max
  2 copies, known cards) and creates a new deck. Imported decks containing cards you don't
  own yet are saved but can't be used until you collect them.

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
│  ├─ portraits/              # 156 boss portrait images (<boss-id>.jpg)
│  └─ spells/                 # 14 spell icon images (<spell-id>.png)
├─ docs/                      # README screenshots
├─ src/
│  ├─ main.jsx                # React bootstrap
│  ├─ App.jsx                 # Menu ↔ Game screen switch
│  ├─ audio.js                # Tiny Web Audio synth for sound effects + mute setting
│  ├─ styles.css              # Full visual design (fantasy TCG theme, responsive)
│  ├─ data/
│  │  ├─ cards.js             # Type chart, 156 bosses, 14 spells, lookup helpers
│  │  ├─ decks.js             # 5 preset decks
│  │  └─ expansions.js        # 11 expansions, raid/dungeon maps, expansion pack pools
│  ├─ game/
│  │  ├─ engine.js            # Pure game state machine (no React, no DOM)
│  │  ├─ ai.js                # Heuristic AI (returns the next action for either side)
│  │  ├─ arena.js             # Arena draft, run tracking and payouts (pure helpers)
│  │  ├─ speed.js             # AI speed setting + action delay helpers
│  │  └─ collection.js        # Coins, dust, packs, deck validation, share codes, save data
│  └─ components/
│     ├─ TopNav.jsx           # Battle / Arena / Decks / Collection / Packs nav, coins, dust
│     ├─ PlayScreen.jsx       # Battle tab: pick a deck, preview it, start a battle
│     ├─ ArenaScreen.jsx      # Arena tab: draft 6 bosses + 5 spells, run battles, results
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
│  └─ expansions.test.js      # Expansion mapping, pack pools and roster balance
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

The suite (84 tests) covers:

- card/deck data integrity (156 bosses, 14 spells, rarities, 5 AI raid decks)
- every WoW raid instance (all 56, Classic through The War Within) has at least one boss card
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
- expansion packs: 3 bosses (2 from the selected expansion + 1 Rare+ wildcard), no spells,
  deterministic seeds, duplicate-softening, unknown-expansion rejection and the 20-pack
  Legendary pity timer
- `openPack` coin deduction, collection updates, “new card” flags and pity counter resets
- battle reward constants (+200 win / +100 loss) and save-data repair/normalization
- expansion data: 11 expansions covering all 56 raids + 29 dungeons, every expansion has at
  least 13 bosses and all four rarities, correct expansion pools, 26 bosses per type and even
  HP totals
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

- Boss keywords / signature mechanics (Taunt, Spell Shield, Battlecry, Enrage, summoning)
- Raid leaders / hero powers for extra deck identity
- More bosses, raids and dungeons (e.g. Midnight expansion)
- Daily challenge mode with special rules or seeded modifiers
- Puzzle challenges ("win this turn" boards)
- Background music, attack animations and holographic legendary cards
- Interactive first-time tutorial / onboarding
- PWA/offline support
- Local pass-and-play or online multiplayer (Netlify Functions + WebSockets/Firebase)
- GitHub repository link for automatic Netlify deploys on push
