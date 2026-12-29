import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  BOSS_LIST,
  SPELL_LIST,
  TERRAIN_LIST,
  CARDS,
  RARITIES,
  BOSS_POOLS,
  SPELL_POOLS,
  RARITY_ORDER,
  getCard,
} from '../src/data/cards.js';
import { DECKS } from '../src/data/decks.js';
import { THEME_DECKS } from '../src/data/themeDecks.js';
import {
  EXPANSIONS,
  EXPANSION_BOSS_POOLS,
  expansionForBoss,
} from '../src/data/expansions.js';
import {
  DECK_BOSSES,
  DECK_SPELLS,
  DECK_TERRAINS,
  MAX_COPIES,
  MAX_DECKS,
  PACK_COST,
  PACK_SIZE,
  PACK_EXPANSION_SLOTS,
  RANDOM_PACK_ID,
  RANDOM_PACK_SIZE,
  RANDOM_PACK_SLOTS,
  packSizeFor,
  LEGENDARY_PITY,
  WIN_REWARD,
  LOSS_REWARD,
  STARTING_COINS,
  STARTER_BOSSES,
  STARTER_SPELLS,
  STARTER_TERRAINS,
  STARTER_DECK_BOSSES,
  STARTER_DECK_SPELLS,
  createStarterProfile,
  starterCollection,
  grantThemeStarterContent,
  validateDeck,
  canAddCard,
  createDeck,
  renameDeck,
  deleteDeck,
  setActiveDeck,
  setDeckCards,
  getValidDecks,
  deckToBattleDeck,
  presetToBattleDeck,
  generatePack,
  openPack,
  recordGameResult,
  normalizeProfile,
  loadProfile,
  saveProfile,
  SAVE_VERSION,
  DUST_VALUES,
  CRAFT_COST,
  DAILY_QUESTS,
  getExtrasSummary,
  dustExtras,
  dustAllExtras,
  craftCard,
  claimDailyPack,
  getDailyState,
  recordQuestProgress,
  claimQuestReward,
} from '../src/game/collection.js';
import {
  PLAYER,
  AI,
  createGame,
  chooseStarter,
  applyAction,
} from '../src/game/engine.js';
import { nextAiAction, chooseAiStarter } from '../src/game/ai.js';

function seededRng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Rarity data
// ---------------------------------------------------------------------------

test('every card has a valid rarity', () => {
  for (const card of [...BOSS_LIST, ...SPELL_LIST]) {
    assert.ok(RARITIES[card.rarity], `${card.id} has invalid rarity`);
  }
  assert.equal(BOSS_LIST.length, 1136);
  assert.equal(SPELL_LIST.length, 24);
  assert.deepEqual(
    RARITY_ORDER.map((r) => BOSS_POOLS[r].length),
    [430, 353, 230, 123],
  );
  assert.deepEqual(
    RARITY_ORDER.map((r) => SPELL_POOLS[r].length),
    [7, 14, 3, 0],
  );
  const total =
    Object.values(BOSS_POOLS).flat().length +
    Object.values(SPELL_POOLS).flat().length +
    TERRAIN_LIST.length;
  assert.equal(TERRAIN_LIST.length, 24);
  for (const terrain of TERRAIN_LIST) assert.ok(RARITIES[terrain.rarity], terrain.id);
  assert.equal(total, 1184);
});

// ---------------------------------------------------------------------------
// Starter profile
// ---------------------------------------------------------------------------

test('starter profile has coins, a valid starter deck and a starter collection', () => {
  const profile = createStarterProfile();
  assert.equal(profile.coins, STARTING_COINS);
  assert.equal(profile.version, SAVE_VERSION);
  assert.equal(profile.dust, 0);
  assert.equal(profile.stats.wins, 0);
  assert.equal(profile.stats.packsOpened, 0);
  assert.deepEqual(profile.daily.progress, { wins: 0, spells: 0, bosses: 0, packs: 0 });
  assert.deepEqual(profile.daily.claimed, []);

  const totalOwned = Object.values(profile.collection).reduce((a, b) => a + b, 0);
  assert.equal(totalOwned, Object.values(starterCollection()).reduce((a, b) => a + b, 0));
  for (const id of STARTER_BOSSES) assert.equal(profile.collection[id], 1);
  for (const id of STARTER_SPELLS) assert.equal(profile.collection[id], 2);
  for (const id of STARTER_TERRAINS) assert.equal(profile.collection[id], 2);

  // starter collection includes all starter deck cards
  for (const id of [...STARTER_DECK_BOSSES, ...STARTER_DECK_SPELLS, 'molten-core']) {
    assert.ok(profile.collection[id] >= 1, id);
  }

  // Starter Deck + one preconstructed expansion theme deck per expansion (12)
  assert.equal(profile.decks.length, 1 + THEME_DECKS.length);
  const deck = profile.decks[0];
  assert.equal(profile.activeDeckId, deck.id);
  for (const d of profile.decks) {
    const dv = validateDeck(d.cards, profile.collection);
    assert.equal(dv.valid, true, `${d.id}: ${dv.errors.join('; ')}`);
    assert.equal(dv.bossCount, DECK_BOSSES);
    assert.equal(dv.spellCount, DECK_SPELLS);
    assert.equal(dv.terrainCount, DECK_TERRAINS);
  }
  const v = validateDeck(deck.cards, profile.collection);
  // one boss of each of the original 6 boss types
  const types = new Set(
    deck.cards
      .filter((id) => getCard(id).kind === 'boss')
      .map((id) => getCard(id).type),
  );
  assert.equal(types.size, 6);
});

test('expansion theme decks are valid and belong to their expansions', () => {
  const profile = createStarterProfile();
  assert.equal(THEME_DECKS.length, 12);
  for (const theme of THEME_DECKS) {
    const deck = profile.decks.find((d) => d.id === theme.id);
    assert.ok(deck, theme.id);
    assert.equal(deck.name, theme.name);
    const v = validateDeck(deck.cards, profile.collection);
    assert.equal(v.valid, true, `${theme.id}: ${v.errors.join('; ')}`);
    for (const bossId of theme.bosses) {
      assert.equal(expansionForBoss(getCard(bossId)), theme.expansionId, bossId);
    }
    assert.ok(CARDS[theme.terrain], theme.terrain);
  }
});

test('grantThemeStarterContent migrates existing saves with theme decks and cards', () => {
  const base = createStarterProfile();
  const old = {
    ...base,
    collection: { fyrakk: 2, potion: 2 },
    decks: [{ id: 'legacy-deck', name: 'My Deck', leaderId: base.leaderId, cards: ['fyrakk'] }],
    activeDeckId: 'legacy-deck',
  };
  delete old.starterThemeGranted;
  const migrated = grantThemeStarterContent(old);
  assert.equal(migrated.starterThemeGranted, true);
  assert.equal(migrated.collection.fyrakk, 2);
  assert.ok(migrated.collection.ragnaros >= 1);
  assert.ok(migrated.collection.potion >= 2);
  assert.ok(migrated.decks.some((d) => d.id === 'legacy-deck'));
  for (const theme of THEME_DECKS) {
    assert.ok(migrated.decks.some((d) => d.id === theme.id), theme.id);
  }
  assert.equal(migrated.activeDeckId, 'legacy-deck');
  assert.equal(grantThemeStarterContent(migrated), migrated);
});

test('starterCollection is independent from the profile copy', () => {
  const a = starterCollection();
  const b = starterCollection();
  a.nefarian = 2;
  assert.equal(b.nefarian, undefined);
});

// ---------------------------------------------------------------------------
// Deck validation
// ---------------------------------------------------------------------------

test('validateDeck accepts the starter deck and rejects illegal decks', () => {
  const profile = createStarterProfile();
  const col = profile.collection;
  const valid = [...STARTER_DECK_BOSSES, ...STARTER_DECK_SPELLS, 'molten-core'];

  assert.equal(validateDeck(valid, col).valid, true);

  // too few bosses
  let v = validateDeck([...STARTER_DECK_BOSSES.slice(1), ...STARTER_DECK_SPELLS, 'molten-core'], col);
  assert.equal(v.valid, false);
  assert.equal(v.bossCount, 5);
  assert.ok(v.errors.some((e) => /Add 1 more boss/i.test(e)));

  // too many spells
  v = validateDeck([...valid, 'potion'], col);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some((e) => /Remove 1 spell/i.test(e)));

  // missing terrain
  v = validateDeck([...STARTER_DECK_BOSSES, ...STARTER_DECK_SPELLS], col);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some((e) => /Add 1 more terrain/i.test(e)));

  // too many terrains
  v = validateDeck([...valid, 'icecrown-citadel'], col);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some((e) => /Remove 1 terrain card/i.test(e)));

  // unowned card
  const rich = { ...col };
  delete rich.ragnaros;
  v = validateDeck(['ragnaros', ...valid.slice(1)], rich);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some((e) => /don't own Ragnaros/i.test(e)));

  // only own 1 copy, deck tries to use 2
  const withOne = [...valid];
  withOne[1] = 'fyrakk'; // fyrakk appears twice now; owned 1
  v = validateDeck(withOne, col);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some((e) => /only own 1 copy of Fyrakk/i.test(e)));

  // max 2 copies even when owning more
  const manyPots = { ...col, potion: 5 };
  const threePots = [
    ...STARTER_DECK_BOSSES,
    'potion', 'potion', 'potion', 'intellect', 'shadowbolt',
    'molten-core',
  ];
  v = validateDeck(threePots, manyPots);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some((e) => /at most 2 copies of Healing Potion/i.test(e)));

  // unknown card
  v = validateDeck(['mystery-card', ...valid.slice(1)], col);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some((e) => /unknown card/i.test(e)));
});

test('canAddCard enforces ownership, copy limit and slot limits', () => {
  const profile = createStarterProfile();
  const col = profile.collection;
  const empty = [];

  assert.equal(canAddCard(empty, 'fyrakk', col).ok, true);
  assert.equal(canAddCard(empty, 'nefarian', col).ok, false); // not owned
  assert.match(canAddCard(empty, 'nefarian', col).reason, /don't own/i);
  assert.equal(canAddCard(empty, 'unknown', col).ok, false);

  // only own 1 fyrakk → cannot add a second
  assert.equal(canAddCard(['fyrakk'], 'fyrakk', col).ok, false);
  assert.match(canAddCard(['fyrakk'], 'fyrakk', col).reason, /only own 1 copy/i);

  // owning 2 lets you add up to 2
  assert.equal(canAddCard(['potion'], 'potion', col).ok, true);
  assert.equal(canAddCard(['potion', 'potion'], 'potion', col).ok, false);
  assert.match(canAddCard(['potion', 'potion'], 'potion', col).reason, /at most 2 copies/i);

  // boss slot limit
  const sixBosses = [...STARTER_DECK_BOSSES];
  const addBoss = canAddCard(sixBosses, 'ragnaros', { ...col, ragnaros: 2 });
  assert.equal(addBoss.ok, false);
  assert.match(addBoss.reason, /only hold 6 bosses/i);

  // spell slot limit (Shadowstep is owned twice but not yet in the deck)
  const fiveSpells = [...STARTER_DECK_SPELLS];
  const addSpell = canAddCard(fiveSpells, 'shadowstep', col);
  assert.equal(addSpell.ok, false);
  assert.match(addSpell.reason, /only hold 5 spells/i);

  // terrain slot limit
  const withTerrain = [...sixBosses, ...STARTER_DECK_SPELLS, 'molten-core'];
  const addTerrain = canAddCard(withTerrain, 'icecrown-citadel', col);
  assert.equal(addTerrain.ok, false);
  assert.match(addTerrain.reason, /only hold 1 terrain/i);
  // rare terrain not owned by starter must be crafted
  assert.match(canAddCard(empty, 'ulduar', col).reason, /craft it/i);
  // common terrain owned by starter can be added
  assert.equal(canAddCard(empty, 'molten-core', col).ok, true);
});

// ---------------------------------------------------------------------------
// Deck CRUD helpers
// ---------------------------------------------------------------------------

test('deck helpers: create, rename, edit, delete, active deck', () => {
  let profile = createStarterProfile();
  const starterId = profile.activeDeckId;

  const initialDecks = profile.decks.length;
  profile = createDeck(profile);
  assert.equal(profile.decks.length, initialDecks + 1);
  const created = profile.decks[profile.decks.length - 1];
  assert.equal(created.cards.length, 0);
  assert.notEqual(created.id, starterId);
  // new deck is not auto-activated and is invalid
  assert.equal(profile.activeDeckId, starterId);
  assert.equal(validateDeck(created.cards, profile.collection).valid, false);

  // setActiveDeck refuses invalid decks
  profile = setActiveDeck(profile, created.id);
  assert.equal(profile.activeDeckId, starterId);

  // rename truncates long names
  profile = renameDeck(profile, created.id, 'A very long deck name that should be cut');
  assert.equal(profile.decks[profile.decks.length - 1].name.length, 24);

  // fill the new deck with a valid list and activate it
  const validCards = [
    'fyrakk',
    'onyxia',
    'helya',
    'sindragosa',
    'cenarius',
    'raszageth',
    'potion',
    'potion',
    'intellect',
    'intellect',
    'shadowbolt',
    'molten-core',
  ];
  profile = setDeckCards(profile, created.id, validCards);
  assert.equal(
    validateDeck(profile.decks.find((d) => d.id === created.id).cards, profile.collection).valid,
    true,
  );
  profile = setActiveDeck(profile, created.id);
  assert.equal(profile.activeDeckId, created.id);
  assert.equal(getValidDecks(profile).length, initialDecks + 1);

  // deleting the active deck promotes another deck
  profile = deleteDeck(profile, created.id);
  assert.equal(profile.decks.length, initialDecks);
  assert.equal(profile.activeDeckId, starterId);

  // cannot delete the last deck
  let lastOne = { ...profile, decks: [profile.decks[0]] };
  const same = deleteDeck(lastOne, starterId);
  assert.equal(same.decks.length, 1);
  assert.equal(same.activeDeckId, starterId);
});

test('createDeck stops at MAX_DECKS', () => {
  let profile = createStarterProfile();
  while (profile.decks.length < MAX_DECKS) profile = createDeck(profile);
  assert.equal(profile.decks.length, MAX_DECKS);
  const capped = createDeck(profile);
  assert.equal(capped, profile);
});

test('deckToBattleDeck splits bosses and spells; presetToBattleDeck copies presets', () => {
  const profile = createStarterProfile();
  const battle = deckToBattleDeck(profile.decks[0]);
  assert.equal(battle.bosses.length, 6);
  assert.equal(battle.spells.length, 5);
  assert.equal(battle.terrain, 'molten-core');
  assert.equal(battle.name, 'Starter Deck');

  const preset = DECKS[0];
  const copy = presetToBattleDeck(preset);
  assert.deepEqual(copy.bosses, preset.bosses);
  assert.deepEqual(copy.spells, preset.spells);
  assert.equal(copy.terrain, preset.terrain);
  assert.ok(preset.terrain);
  copy.bosses.push('x');
  assert.equal(preset.bosses.length, 6);
});

// ---------------------------------------------------------------------------
// Pack generation
// ---------------------------------------------------------------------------

test('every raid instance in WoW history is represented by at least one boss', () => {
  const raids = [
    // Classic
    'Molten Core', "Onyxia's Lair", 'Blackwing Lair', "Zul'Gurub",
    "Ruins of Ahn'Qiraj", "Temple of Ahn'Qiraj", 'Naxxramas',
    // The Burning Crusade
    'Karazhan', "Gruul's Lair", "Magtheridon's Lair", 'Serpentshrine Cavern',
    'Tempest Keep', 'Battle for Mount Hyjal', 'Black Temple', 'Sunwell Plateau',
    "Zul'Aman",
    // Wrath of the Lich King
    'Eye of Eternity', 'Obsidian Sanctum', 'Ulduar', 'Trial of the Crusader',
    'Icecrown Citadel', 'Vault of Archavon', 'Ruby Sanctum',
    // Cataclysm
    'Blackwing Descent', 'Bastion of Twilight', 'Throne of the Four Winds',
    'Firelands', 'Dragon Soul', 'Baradin Hold',
    // Mists of Pandaria
    "Mogu'shan Vaults", 'Heart of Fear', 'Terrace of Endless Spring',
    'Throne of Thunder', 'Siege of Orgrimmar',
    // Warlords of Draenor
    'Highmaul', 'Blackrock Foundry', 'Hellfire Citadel',
    // Legion
    'Emerald Nightmare', 'Trial of Valor', 'The Nighthold', 'Tomb of Sargeras',
    'Antorus',
    // Battle for Azeroth
    'Uldir', "Battle of Dazar'alor", 'Crucible of Storms', 'The Eternal Palace',
    "Ny'alotha",
    // Shadowlands
    'Castle Nathria', 'Sanctum of Domination', 'Sepulcher of the First Ones',
    // Dragonflight
    'Vault of the Incarnates', 'Aberrus', 'Amirdrassil',
    // The War Within
    'Nerub-ar Palace', 'Liberation of Undermine', 'Manaforge Omega',
  ];
  const covered = new Set(BOSS_LIST.map((b) => b.raid).filter(Boolean));
  const missing = raids.filter((raid) => !covered.has(raid));
  assert.deepEqual(missing, []);
  assert.equal(raids.length, 56);
  assert.ok(covered.size >= 56);
});

test('expansion packs contain 6 bosses: 5 from the chosen expansion + 1 Rare+ wildcard', () => {
  const profile = createStarterProfile();
  assert.equal(PACK_SIZE, 6);
  for (const exp of EXPANSIONS) {
    for (let seed = 1; seed <= 8; seed += 1) {
      const pack = generatePack(profile, exp.id, seededRng(seed));
      assert.equal(pack.length, PACK_SIZE);
      for (const id of pack) {
        assert.ok(CARDS[id], `unknown id ${id}`);
        assert.equal(CARDS[id].kind, 'boss');
      }
      // first five cards come from the selected expansion
      for (let i = 0; i < PACK_EXPANSION_SLOTS; i += 1) {
        assert.equal(expansionForBoss(CARDS[pack[i]]), exp.id);
      }
      // the wildcard slot is guaranteed Rare or better
      assert.ok(['rare', 'epic', 'legendary'].includes(CARDS[pack[PACK_SIZE - 1]].rarity));
      // spells and terrains never appear in packs
      assert.equal(pack.some((id) => CARDS[id].kind !== 'boss'), false);
    }
  }
});

test('random packs contain 7 bosses from any expansion + 1 Rare+ wildcard for the same price', () => {
  const profile = createStarterProfile();
  assert.equal(RANDOM_PACK_SIZE, 7);
  assert.equal(RANDOM_PACK_SLOTS, 6);
  assert.equal(packSizeFor(RANDOM_PACK_ID), RANDOM_PACK_SIZE);
  assert.equal(packSizeFor('classic'), PACK_SIZE);

  const expansionsSeen = new Set();
  for (let seed = 1; seed <= 40; seed += 1) {
    const pack = generatePack(profile, RANDOM_PACK_ID, seededRng(seed));
    assert.equal(pack.length, RANDOM_PACK_SIZE);
    for (const id of pack) {
      assert.ok(CARDS[id], `unknown id ${id}`);
      assert.equal(CARDS[id].kind, 'boss');
      expansionsSeen.add(expansionForBoss(CARDS[id]));
    }
    assert.ok(
      ['rare', 'epic', 'legendary'].includes(CARDS[pack[RANDOM_PACK_SIZE - 1]].rarity),
    );
  }
  assert.ok(expansionsSeen.size > 1, 'random packs should draw from multiple expansions');

  // The shared Legendary pity timer also applies to the Random Pack.
  const lucky = {
    ...profile,
    stats: { ...profile.stats, packsSinceLegendary: LEGENDARY_PITY - 1 },
  };
  const pityPack = generatePack(lucky, RANDOM_PACK_ID, () => 0);
  assert.equal(pityPack.length, RANDOM_PACK_SIZE);
  assert.equal(CARDS[pityPack[RANDOM_PACK_SIZE - 1]].rarity, 'legendary');
});

test('openPack random pack costs the same coins and adds 7 cards', () => {
  const profile = createStarterProfile();
  const result = openPack(profile, RANDOM_PACK_ID, seededRng(11));
  const total = (collection) => Object.values(collection).reduce((a, b) => a + b, 0);

  assert.equal(result.profile.coins, profile.coins - PACK_COST);
  assert.equal(result.cards.length, RANDOM_PACK_SIZE);
  assert.equal(result.profile.stats.packsOpened, 1);
  assert.ok(result.cards.every((c) => CARDS[c.id].kind === 'boss'));
  assert.equal(
    total(result.profile.collection),
    total(profile.collection) + RANDOM_PACK_SIZE,
  );
});

test('generatePack is deterministic with a seeded rng', () => {
  const profile = createStarterProfile();
  assert.deepEqual(
    generatePack(profile, 'tww', seededRng(123)),
    generatePack(profile, 'tww', seededRng(123)),
  );
  assert.deepEqual(
    generatePack(profile, 'classic', seededRng(123)),
    generatePack(profile, 'classic', seededRng(123)),
  );
  assert.deepEqual(
    generatePack(profile, RANDOM_PACK_ID, seededRng(123)),
    generatePack(profile, RANDOM_PACK_ID, seededRng(123)),
  );
});

test('generatePack prefers cards the player owns fewer than 2 copies of', () => {
  const target = EXPANSION_BOSS_POOLS.classic.common[0];
  const collection = { ...starterCollection() };
  for (const id of EXPANSION_BOSS_POOLS.classic.common) collection[id] = 2;
  collection[target] = 0;
  const profile = { ...createStarterProfile(), collection };
  // rng constant 0 → common for expansion slots, rare for wildcard, first preferred card
  const pack = generatePack(profile, 'classic', () => 0);
  assert.deepEqual(
    pack.slice(0, PACK_EXPANSION_SLOTS),
    Array(PACK_EXPANSION_SLOTS).fill(target),
  );
  const expectedWildcard = BOSS_POOLS.rare.find((id) => (collection[id] || 0) < MAX_COPIES);
  assert.equal(pack[PACK_SIZE - 1], expectedWildcard);
  assert.equal(CARDS[pack[PACK_SIZE - 1]].rarity, 'rare');
});

test('legendary pity forces a legendary on the 20th pack', () => {
  const base = createStarterProfile();
  const lucky = {
    ...base,
    stats: { ...base.stats, packsSinceLegendary: LEGENDARY_PITY - 1 },
  };
  const pack = generatePack(lucky, 'classic', () => 0);
  assert.equal(CARDS[pack[PACK_SIZE - 1]].rarity, 'legendary');
  assert.equal(pack.filter((id) => CARDS[id].rarity === 'legendary').length >= 1, true);

  // 18 packs since a legendary does not force one
  const notYet = {
    ...base,
    stats: { ...base.stats, packsSinceLegendary: LEGENDARY_PITY - 2 },
  };
  const pack2 = generatePack(notYet, 'classic', () => 0);
  assert.equal(CARDS[pack2[PACK_SIZE - 1]].rarity, 'rare');
});

test('generatePack rejects an unknown expansion', () => {
  assert.throws(
    () => generatePack(createStarterProfile(), 'nope', seededRng(1)),
    /unknown expansion/i,
  );
  assert.throws(
    () => openPack(createStarterProfile(), 'nope', seededRng(1)),
    /unknown expansion/i,
  );
});

test('openPack deducts coins, adds boss cards to the collection and flags new cards', () => {
  const profile = createStarterProfile();
  const before = JSON.parse(JSON.stringify(profile));
  const result = openPack(profile, 'tww', seededRng(42));

  // original profile is untouched (immutable update)
  assert.deepEqual(profile, before);

  assert.equal(result.profile.coins, profile.coins - PACK_COST);
  assert.equal(result.cards.length, PACK_SIZE);
  assert.equal(result.profile.stats.packsOpened, 1);
  for (let i = 0; i < PACK_EXPANSION_SLOTS; i += 1) {
    assert.equal(expansionForBoss(CARDS[result.cards[i].id]), 'tww');
  }
  for (const card of result.cards) {
    assert.equal(CARDS[card.id].kind, 'boss');
    const beforeCount = profile.collection[card.id] || 0;
    assert.equal(card.isNew, beforeCount === 0);
    assert.equal(card.copiesBefore, beforeCount);
    assert.equal(card.copiesAfter, beforeCount + 1);
  }
  // total copies increased by exactly PACK_SIZE
  const total = (c) => Object.values(c).reduce((a, b) => a + b, 0);
  assert.equal(total(result.profile.collection), total(profile.collection) + PACK_SIZE);
});

test('openPack pity counter increments without a legendary and resets on one', () => {
  const base = createStarterProfile();

  // rng constant 0 gives only common/rare results → no legendary, counter increments
  const noLeg = openPack(base, 'classic', () => 0);
  const hasLegendary = noLeg.cards.some((c) => CARDS[c.id].rarity === 'legendary');
  assert.equal(hasLegendary, false);
  assert.equal(noLeg.profile.stats.packsSinceLegendary, 1);

  // when the pity timer triggers, a legendary is included and the counter resets
  const forced = {
    ...base,
    stats: { ...base.stats, packsSinceLegendary: LEGENDARY_PITY - 1 },
  };
  const opened = openPack(forced, 'classic', () => 0);
  assert.ok(opened.cards.some((c) => CARDS[c.id].rarity === 'legendary'));
  assert.equal(opened.profile.stats.packsSinceLegendary, 0);
});

test('openPack throws when the player cannot afford a pack', () => {
  const broke = { ...createStarterProfile(), coins: PACK_COST - 1 };
  assert.throws(() => openPack(broke, 'classic'), /need 50 coins/i);
  const ok = { ...createStarterProfile(), coins: PACK_COST };
  const result = openPack(ok, 'classic', seededRng(1));
  assert.equal(result.profile.coins, 0);
});

// ---------------------------------------------------------------------------
// Rewards
// ---------------------------------------------------------------------------

test('economy constants: pack cost, starting coins and battle rewards', () => {
  assert.equal(PACK_COST, 50);
  assert.equal(PACK_SIZE, 6);
  assert.equal(WIN_REWARD, 200);
  assert.equal(LOSS_REWARD, 100);
  assert.equal(STARTING_COINS, 1500);
});

test('recordGameResult awards coins and tracks wins/losses', () => {
  const profile = createStarterProfile();
  let res = recordGameResult(profile, PLAYER);
  assert.equal(res.coinsEarned, WIN_REWARD);
  assert.equal(res.profile.coins, profile.coins + WIN_REWARD);
  assert.equal(res.profile.stats.wins, 1);
  assert.equal(res.profile.stats.losses, 0);

  res = recordGameResult(res.profile, AI);
  assert.equal(res.coinsEarned, LOSS_REWARD);
  assert.equal(res.profile.coins, profile.coins + WIN_REWARD + LOSS_REWARD);
  assert.equal(res.profile.stats.wins, 1);
  assert.equal(res.profile.stats.losses, 1);
  // other stats survive
  assert.equal(res.profile.stats.packsOpened, 0);
});

// ---------------------------------------------------------------------------
// Crafting & dusting
// ---------------------------------------------------------------------------

test('dustExtras only dusts copies beyond the 2-copy limit', () => {
  const profile = {
    ...createStarterProfile(),
    dust: 0,
    collection: { ...starterCollection(), fyrakk: 4, potion: 2 },
  };
  assert.deepEqual(getExtrasSummary(profile), {
    copies: 2,
    dust: 2 * DUST_VALUES.common,
  });

  const res = dustExtras(profile, 'fyrakk');
  assert.equal(res.dusted, 2);
  assert.equal(res.gained, 2 * DUST_VALUES.common);
  assert.equal(res.profile.collection.fyrakk, 2);
  assert.equal(res.profile.dust, 2 * DUST_VALUES.common);
  // original profile is untouched
  assert.equal(profile.collection.fyrakk, 4);
  assert.equal(profile.dust, 0);

  assert.throws(() => dustExtras(profile, 'potion'), /no extra copies/i);
  assert.throws(() => dustExtras(profile, 'bogus'), /unknown card/i);
});

test('dustAllExtras converts every extra copy in one go', () => {
  const profile = {
    ...createStarterProfile(),
    collection: {
      ...starterCollection(),
      fyrakk: 5, // 3 common extras
      ragnaros: 3, // 1 epic extra
      kelthuzad: 4, // 2 epic extras
      deathwing: 3, // 1 legendary extra
    },
  };
  const expected =
    3 * DUST_VALUES.common + 3 * DUST_VALUES.epic + 1 * DUST_VALUES.legendary;
  const res = dustAllExtras(profile);
  assert.equal(res.dusted, 7);
  assert.equal(res.gained, expected);
  assert.equal(res.profile.dust, expected);
  assert.equal(res.profile.collection.fyrakk, 2);
  assert.equal(res.profile.collection.ragnaros, 2);
  assert.equal(res.profile.collection.kelthuzad, 2);
  assert.equal(res.profile.collection.deathwing, 2);

  const none = dustAllExtras(createStarterProfile());
  assert.equal(none.dusted, 0);
  assert.equal(none.gained, 0);
  assert.equal(none.profile.dust, 0);
});

test('craftCard spends dust and enforces copy and dust limits', () => {
  const profile = {
    ...createStarterProfile(),
    dust: 100,
    collection: { ...starterCollection(), fyrakk: 0 },
  };

  const first = craftCard(profile, 'fyrakk');
  assert.equal(first.profile.collection.fyrakk, 1);
  assert.equal(first.profile.dust, 100 - CRAFT_COST.common);
  assert.equal(first.spent, CRAFT_COST.common);
  assert.equal(profile.dust, 100); // original profile untouched

  const second = craftCard(first.profile, 'fyrakk');
  assert.equal(second.profile.collection.fyrakk, 2);
  assert.equal(second.profile.dust, 100 - CRAFT_COST.common * 2);

  assert.throws(() => craftCard(second.profile, 'fyrakk'), /maximum/i);
  assert.throws(() => craftCard(profile, 'potion'), /maximum/i);
  assert.throws(() => craftCard(profile, 'deathwing'), /more dust/i);
  assert.throws(() => craftCard(profile, 'bogus'), /unknown card/i);
});

// ---------------------------------------------------------------------------
// Daily rewards & quests
// ---------------------------------------------------------------------------

test('daily free pack can be claimed once per day and adds cards', () => {
  const day = '2026-03-10';
  const base = createStarterProfile();
  const res = claimDailyPack(base, 'sl', seededRng(7), day);
  const total = (collection) => Object.values(collection).reduce((a, b) => a + b, 0);

  assert.equal(res.cards.length, PACK_SIZE);
  assert.equal(res.profile.coins, base.coins); // packs are free
  assert.equal(res.profile.stats.packsOpened, 1);
  assert.equal(res.profile.daily.lastPackDate, day);
  assert.equal(res.profile.daily.progress.packs, 1);
  assert.equal(res.profile.daily.questDate, day);
  assert.equal(total(res.profile.collection), total(base.collection) + PACK_SIZE);
  for (let i = 0; i < PACK_EXPANSION_SLOTS; i += 1) {
    assert.equal(expansionForBoss(CARDS[res.cards[i].id]), 'sl');
  }

  assert.throws(
    () => claimDailyPack(res.profile, 'sl', seededRng(8), day),
    /already claimed/i,
  );

  // available again the next day, from the selected expansion
  const next = claimDailyPack(res.profile, 'df', seededRng(8), '2026-03-11');
  assert.equal(next.profile.daily.lastPackDate, '2026-03-11');
  assert.equal(next.profile.stats.packsOpened, 2);
  assert.equal(next.profile.daily.progress.packs, 1); // new day, new quest progress
  for (let i = 0; i < PACK_EXPANSION_SLOTS; i += 1) {
    assert.equal(expansionForBoss(CARDS[next.cards[i].id]), 'df');
  }

  // the Random Pack can also be selected for the free daily pack (7 cards, no coins)
  const random = claimDailyPack(next.profile, RANDOM_PACK_ID, seededRng(9), '2026-03-12');
  assert.equal(random.cards.length, RANDOM_PACK_SIZE);
  assert.equal(random.profile.coins, next.profile.coins);
  assert.equal(
    total(random.profile.collection),
    total(next.profile.collection) + RANDOM_PACK_SIZE,
  );
});

test('daily quests track battles, spells, bosses and packs', () => {
  const day = '2026-03-10';
  let p = createStarterProfile();
  const initial = getDailyState(p, day);
  assert.equal(initial.packAvailable, true);
  assert.equal(initial.quests.length, DAILY_QUESTS.length);
  assert.ok(initial.quests.every((q) => q.progress === 0 && !q.complete && !q.claimed));
  assert.equal(
    getDailyState(p, day).quests.find((q) => q.id === 'spells').target,
    DAILY_QUESTS.find((q) => q.id === 'spells').target,
  );

  p = recordQuestProgress(p, 'spells', 2, day);
  p = recordQuestProgress(p, 'spells', 1, day);
  p = recordQuestProgress(p, 'bosses', 5, day);
  p = recordGameResult(p, PLAYER, day).profile; // win adds coins + win quest progress
  p = openPack(p, 'classic', seededRng(3), day).profile;
  p = openPack(p, 'classic', seededRng(4), day).profile;

  const state = getDailyState(p, day);
  const byId = Object.fromEntries(state.quests.map((q) => [q.id, q]));
  assert.equal(byId.spells.progress, 3);
  assert.equal(byId.spells.complete, true);
  assert.equal(byId.bosses.progress, 5);
  assert.equal(byId.packs.progress, 2);
  assert.equal(byId.win.progress, 1);

  const spellsQuest = DAILY_QUESTS.find((q) => q.id === 'spells');
  const coinsBefore = p.coins;
  const claimed = claimQuestReward(p, 'spells', day);
  assert.equal(claimed.coins, coinsBefore + spellsQuest.reward);
  assert.ok(claimed.daily.claimed.includes('spells'));
  assert.equal(getDailyState(claimed, day).quests.find((q) => q.id === 'spells').claimed, true);

  assert.throws(() => claimQuestReward(claimed, 'spells', day), /already claimed/i);
  assert.throws(() => claimQuestReward(claimed, 'bogus', day), /unknown quest/i);
  assert.throws(() => claimQuestReward(createStarterProfile(), 'spells', day), /not complete/i);
});

test('quests reset on a new day while the free pack claim date persists', () => {
  const day1 = '2026-03-10';
  const day2 = '2026-03-11';
  let p = recordQuestProgress(createStarterProfile(), 'spells', 3, day1);
  p = claimQuestReward(p, 'spells', day1);
  p = claimDailyPack(p, 'legion', seededRng(9), day1).profile;
  assert.ok(p.daily.claimed.includes('spells'));
  assert.equal(p.daily.lastPackDate, day1);

  const nextDay = getDailyState(p, day2);
  assert.equal(nextDay.packAvailable, true);
  assert.ok(nextDay.quests.every((q) => q.progress === 0 && !q.claimed));

  // opening a pack on the new day resets the daily quest block but keeps lastPackDate
  const opened = openPack(p, 'legion', seededRng(5), day2).profile;
  assert.equal(opened.daily.questDate, day2);
  assert.equal(opened.daily.progress.spells, 0);
  assert.equal(opened.daily.progress.packs, 1);
  assert.deepEqual(opened.daily.claimed, []);
  assert.equal(opened.daily.lastPackDate, day1);
});

// ---------------------------------------------------------------------------
// Save / load
// ---------------------------------------------------------------------------

test('normalizeProfile repairs bad or incomplete saves', () => {
  const starter = createStarterProfile();

  assert.deepEqual(normalizeProfile(null), starter);
  assert.deepEqual(normalizeProfile('nonsense'), starter);
  assert.deepEqual(normalizeProfile({ version: 99 }), starter);

  // saves from an older game version reset to the new starter profile
  const legacy = normalizeProfile({ version: 1, coins: 350, collection: { fyrakk: 2 } });
  assert.deepEqual(legacy, starter);
  assert.equal(legacy.coins, STARTING_COINS);

  const repaired = normalizeProfile({
    version: SAVE_VERSION,
    coins: -50,
    collection: { fyrakk: 2, ragnaros: 0, bogus: 4, helya: 'x' },
    decks: [{ id: 'd1', name: 'Mine', cards: ['fyrakk', 'bogus', 'potion'] }],
    activeDeckId: 'nope',
    stats: { wins: 3, losses: -2 },
  });
  assert.equal(repaired.coins, starter.coins); // invalid negative → default
  assert.equal(repaired.collection.fyrakk, 2);
  assert.equal(repaired.collection.ragnaros, undefined);
  assert.equal(repaired.collection.bogus, undefined);
  assert.equal(repaired.collection.helya, undefined);
  assert.deepEqual(repaired.decks[0].cards, ['fyrakk', 'potion']);
  assert.equal(repaired.activeDeckId, 'd1');
  assert.equal(repaired.stats.wins, 3);
  assert.equal(repaired.stats.losses, 0);
  assert.equal(repaired.stats.packsOpened, 0);
});

test('normalizeProfile migrates version 2 saves and repairs dust/daily fields', () => {
  const starter = createStarterProfile();
  const migrated = normalizeProfile({
    version: 2,
    coins: 450,
    stats: { wins: 4, losses: 2, packsOpened: 6, packsSinceLegendary: 3 },
    collection: { fyrakk: 2, potion: 2 },
    decks: [{ id: 'd1', name: 'Mine', cards: ['fyrakk', 'potion'] }],
    activeDeckId: 'd1',
  });
  assert.equal(migrated.version, SAVE_VERSION);
  assert.equal(migrated.coins, 450);
  assert.equal(migrated.dust, 0);
  assert.equal(migrated.collection.fyrakk, 2);
  assert.equal(migrated.stats.wins, 4);
  assert.equal(migrated.stats.packsOpened, 6);
  assert.equal(migrated.activeDeckId, 'd1');
  assert.deepEqual(migrated.daily, starter.daily);
  // migrated saves receive starter terrains and a default terrain on old decks
  assert.deepEqual(migrated.decks[0].cards, ['fyrakk', 'potion', 'molten-core']);
  assert.equal(migrated.collection['molten-core'], 2);
  assert.equal(migrated.collection.ulduar, undefined);

  const repaired = normalizeProfile({
    version: SAVE_VERSION,
    coins: 50,
    dust: -5,
    daily: {
      lastPackDate: 5,
      questDate: '2026-03-10',
      progress: { wins: -2, spells: 4, bosses: 'x', packs: 3 },
      claimed: ['nope', 'spells', 'spells'],
    },
  });
  assert.equal(repaired.dust, 0);
  assert.equal(repaired.daily.lastPackDate, '');
  assert.equal(repaired.daily.questDate, '2026-03-10');
  assert.deepEqual(repaired.daily.progress, { wins: 0, spells: 4, bosses: 0, packs: 3 });
  assert.deepEqual(repaired.daily.claimed, ['spells']);
});

test('loadProfile returns the starter profile when no localStorage exists', () => {
  const profile = loadProfile();
  assert.equal(profile.coins, STARTING_COINS);
  assert.equal(profile.decks.length, 1 + THEME_DECKS.length);
  // saveProfile must not throw without localStorage
  assert.doesNotThrow(() => saveProfile(profile));
});

// ---------------------------------------------------------------------------
// A player-built starter deck plays a full game
// ---------------------------------------------------------------------------

test('starter deck plays a full game against an AI preset', () => {
  const profile = createStarterProfile();
  const playerDeck = deckToBattleDeck(profile.decks[0]);
  assert.ok(playerDeck.bosses.length > 0);
  const gameDeck = { ...playerDeck, bosses: playerDeck.bosses, spells: playerDeck.spells };
  const aiDeck = presetToBattleDeck(DECKS[0]);

  let game = createGame({
    playerDeck: [...gameDeck.bosses, ...gameDeck.spells],
    aiDeck: [...aiDeck.bosses, ...aiDeck.spells],
    rng: seededRng(31),
  });
  game = chooseStarter(game, PLAYER, chooseAiStarter(game, PLAYER));
  game = chooseStarter(game, AI, chooseAiStarter(game, AI));

  let guard = 0;
  while (!game.winner && guard < 3000) {
    guard += 1;
    const side = game.pending ? game.pending.player : game.activePlayer;
    const action = nextAiAction(game, side);
    game = applyAction(game, action);
  }
  assert.ok(game.winner, 'game should finish');
});
