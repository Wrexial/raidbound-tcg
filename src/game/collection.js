// ---------------------------------------------------------------------------
// Raidbound TCG — collection, packs, decks and save data
// Pure helpers plus localStorage persistence for the single-player meta game.
// ---------------------------------------------------------------------------

import {
  CARDS,
  BOSS_POOLS,
  SPELL_POOLS,
  RARITIES,
  RARITY_ORDER,
  getCard,
} from '../data/cards.js';

export const DECK_BOSSES = 6;
export const DECK_SPELLS = 5;
export const MAX_COPIES = 2;
export const MAX_DECKS = 12;

export const PACK_SIZE = 5;
export const PACK_BOSS_SLOTS = 4;
export const PACK_COST = 100;
export const LEGENDARY_PITY = 20;

export const WIN_REWARD = 200;
export const LOSS_REWARD = 100;
export const STARTING_COINS = 1000;

export const SAVE_VERSION = 2;
export const STORAGE_KEY = 'raidbound-save-v1';

// ---------------------------------------------------------------------------
// Starter set
// ---------------------------------------------------------------------------

/** 12 bosses (2 per type) the player begins with — one copy of each. */
export const STARTER_BOSSES = [
  'fyrakk',
  'onyxia',
  'helya',
  'sindragosa',
  'cenarius',
  'raszageth',
  'denathrius',
  'garrosh',
  'algalon',
  'malygos',
  'mannoroth',
  'guldan',
];

/** Every spell, 2 copies each. */
export const STARTER_SPELLS = ['potion', 'intellect', 'shadowbolt', 'bloodlust', 'shadowstep'];

/** The pre-built starter deck (one boss of each type + 5 spells). */
export const STARTER_DECK_BOSSES = [
  'fyrakk',
  'helya',
  'cenarius',
  'denathrius',
  'algalon',
  'mannoroth',
];
export const STARTER_DECK_SPELLS = ['potion', 'potion', 'intellect', 'shadowbolt', 'bloodlust'];

export function starterCollection() {
  const collection = {};
  for (const id of STARTER_BOSSES) collection[id] = 1;
  for (const id of STARTER_SPELLS) collection[id] = 2;
  return collection;
}

export function createStarterProfile() {
  const deck = {
    id: 'starter-deck',
    name: 'Starter Deck',
    cards: [...STARTER_DECK_BOSSES, ...STARTER_DECK_SPELLS],
  };
  return {
    version: SAVE_VERSION,
    coins: STARTING_COINS,
    stats: { wins: 0, losses: 0, packsOpened: 0, packsSinceLegendary: 0 },
    collection: starterCollection(),
    decks: [deck],
    activeDeckId: deck.id,
  };
}

// ---------------------------------------------------------------------------
// Deck validation & editing
// ---------------------------------------------------------------------------

/**
 * Check whether a deck list is legal and affordable from the collection.
 * A legal deck has exactly 6 bosses + 5 spells, at most 2 copies of each card,
 * and never more copies than the player owns.
 */
export function validateDeck(cards, collection = {}) {
  const counts = {};
  for (const id of cards) counts[id] = (counts[id] || 0) + 1;

  const errors = [];
  let bossCount = 0;
  let spellCount = 0;
  for (const [id, n] of Object.entries(counts)) {
    const card = CARDS[id];
    if (!card) {
      errors.push('This deck contains an unknown card.');
      continue;
    }
    if (card.kind === 'boss') bossCount += n;
    else spellCount += n;
  }

  if (bossCount !== DECK_BOSSES) {
    const diff = DECK_BOSSES - bossCount;
    errors.push(
      diff > 0
        ? `Add ${diff} more boss${diff === 1 ? '' : 'es'} (a deck needs ${DECK_BOSSES}).`
        : `Remove ${-diff} boss${diff === -1 ? '' : 'es'} (a deck needs ${DECK_BOSSES}).`,
    );
  }
  if (spellCount !== DECK_SPELLS) {
    const diff = DECK_SPELLS - spellCount;
    errors.push(
      diff > 0
        ? `Add ${diff} more spell${diff === 1 ? '' : 's'} (a deck needs ${DECK_SPELLS}).`
        : `Remove ${-diff} spell${diff === -1 ? '' : 's'} (a deck needs ${DECK_SPELLS}).`,
    );
  }

  for (const [id, n] of Object.entries(counts)) {
    const card = CARDS[id];
    if (!card) continue;
    if (n > MAX_COPIES) {
      errors.push(`You can include at most ${MAX_COPIES} copies of ${card.name}.`);
    }
    const owned = collection[id] || 0;
    if (n > owned) {
      errors.push(
        owned === 0
          ? `You don't own ${card.name} — find it in packs.`
          : `You only own ${owned} cop${owned === 1 ? 'y' : 'ies'} of ${card.name}.`,
      );
    }
  }

  return { valid: errors.length === 0, errors, bossCount, spellCount };
}

/** Can one more copy of cardId be added to this deck list? */
export function canAddCard(cards, cardId, collection = {}) {
  const card = CARDS[cardId];
  if (!card) return { ok: false, reason: 'Unknown card.' };

  let bosses = 0;
  let spells = 0;
  let current = 0;
  for (const id of cards) {
    if (id === cardId) current += 1;
    if (CARDS[id]?.kind === 'boss') bosses += 1;
    else spells += 1;
  }

  const owned = collection[cardId] || 0;
  if (owned === 0) {
    return { ok: false, reason: `You don't own ${card.name} — find it in packs.` };
  }
  if (current >= MAX_COPIES) {
    return { ok: false, reason: `You can include at most ${MAX_COPIES} copies of ${card.name}.` };
  }
  if (current >= owned) {
    return {
      ok: false,
      reason: `You only own ${owned} cop${owned === 1 ? 'y' : 'ies'} of ${card.name}.`,
    };
  }
  if (card.kind === 'boss' && bosses >= DECK_BOSSES) {
    return { ok: false, reason: `A deck can only hold ${DECK_BOSSES} bosses.` };
  }
  if (card.kind === 'spell' && spells >= DECK_SPELLS) {
    return { ok: false, reason: `A deck can only hold ${DECK_SPELLS} spells.` };
  }
  return { ok: true, reason: null };
}

function nextDeckId(profile) {
  let n = profile.decks.length + 1;
  let id = `deck-${n}`;
  while (profile.decks.some((d) => d.id === id)) {
    n += 1;
    id = `deck-${n}`;
  }
  return id;
}

export function createDeck(profile, name = null) {
  if (profile.decks.length >= MAX_DECKS) return profile;
  const deck = {
    id: nextDeckId(profile),
    name: name || `Deck ${profile.decks.length + 1}`,
    cards: [],
  };
  return { ...profile, decks: [...profile.decks, deck] };
}

export function renameDeck(profile, deckId, name) {
  const clean = String(name).slice(0, 24);
  return {
    ...profile,
    decks: profile.decks.map((d) => (d.id === deckId ? { ...d, name: clean } : d)),
  };
}

export function deleteDeck(profile, deckId) {
  if (profile.decks.length <= 1) return profile;
  const decks = profile.decks.filter((d) => d.id !== deckId);
  let activeDeckId = profile.activeDeckId;
  if (!decks.some((d) => d.id === activeDeckId)) {
    const valid = decks.find((d) => validateDeck(d.cards, profile.collection).valid);
    activeDeckId = (valid || decks[0]).id;
  }
  return { ...profile, decks, activeDeckId };
}

export function setActiveDeck(profile, deckId) {
  const deck = profile.decks.find((d) => d.id === deckId);
  if (!deck) return profile;
  if (!validateDeck(deck.cards, profile.collection).valid) return profile;
  return { ...profile, activeDeckId: deckId };
}

export function setDeckCards(profile, deckId, cards) {
  return {
    ...profile,
    decks: profile.decks.map((d) => (d.id === deckId ? { ...d, cards: [...cards] } : d)),
  };
}

export function getValidDecks(profile) {
  return profile.decks.filter((d) => validateDeck(d.cards, profile.collection).valid);
}

/** Convert a saved deck into the shape the game engine / AI presets use. */
export function deckToBattleDeck(deck) {
  const bosses = [];
  const spells = [];
  for (const id of deck.cards) {
    const card = CARDS[id];
    if (!card) continue;
    if (card.kind === 'boss') bosses.push(id);
    else spells.push(id);
  }
  return { id: deck.id, name: deck.name || 'Deck', bosses, spells };
}

/** Convert a preset deck (from data/decks.js) into the same battle shape. */
export function presetToBattleDeck(preset) {
  return {
    id: preset.id,
    name: preset.name,
    bosses: [...preset.bosses],
    spells: [...preset.spells],
  };
}

// ---------------------------------------------------------------------------
// Packs
// ---------------------------------------------------------------------------

// Rarity odds per slot. Boss slots 1-3 are standard; boss slot 4 is always
// Rare or better; the 5th slot is a spell.
const BOSS_SLOT_WEIGHTS = [
  { common: 70, rare: 24, epic: 5, legendary: 1 },
  { common: 70, rare: 24, epic: 5, legendary: 1 },
  { common: 70, rare: 24, epic: 5, legendary: 1 },
  { rare: 72, epic: 23, legendary: 5 },
];
const SPELL_SLOT_WEIGHTS = { common: 65, rare: 35 };

function pickRarity(weights, pools, rng) {
  const options = RARITY_ORDER.filter((r) => (pools[r]?.length ?? 0) > 0 && weights[r] > 0);
  const total = options.reduce((sum, r) => sum + weights[r], 0);
  let roll = rng() * total;
  for (const r of options) {
    roll -= weights[r];
    if (roll < 0) return r;
  }
  return options[options.length - 1];
}

function pickCard(poolIds, collection, rng) {
  // Soft-duplicate protection: prefer cards the player owns fewer than 2 of.
  const preferred = poolIds.filter((id) => (collection[id] || 0) < MAX_COPIES);
  const pool = preferred.length ? preferred : poolIds;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

/**
 * Roll the 5 card ids in a pack. `profile.stats.packsSinceLegendary` drives
 * the legendary pity timer (a legendary is forced on the 20th pack).
 */
export function generatePack(profile, rng = Math.random) {
  const collection = profile.collection || {};
  const sinceLegendary = profile.stats?.packsSinceLegendary || 0;
  const pityPack = sinceLegendary + 1 >= LEGENDARY_PITY;
  const cards = [];

  for (let i = 0; i < PACK_BOSS_SLOTS; i += 1) {
    const isHitSlot = i === PACK_BOSS_SLOTS - 1;
    const rarity =
      isHitSlot && pityPack
        ? 'legendary'
        : pickRarity(BOSS_SLOT_WEIGHTS[i], BOSS_POOLS, rng);
    cards.push(pickCard(BOSS_POOLS[rarity], collection, rng));
  }

  const spellRarity = pickRarity(SPELL_SLOT_WEIGHTS, SPELL_POOLS, rng);
  cards.push(pickCard(SPELL_POOLS[spellRarity], collection, rng));

  return cards;
}

/**
 * Buy and open one pack: deducts coins, adds cards to the collection and
 * returns the updated profile plus per-card reveal info.
 */
export function openPack(profile, rng = Math.random) {
  if (profile.coins < PACK_COST) {
    throw new Error(`You need ${PACK_COST} coins to open a pack.`);
  }

  const sinceLegendary = profile.stats?.packsSinceLegendary || 0;
  const ids = generatePack(profile, rng);
  const collection = { ...profile.collection };
  const cards = ids.map((id) => {
    const before = collection[id] || 0;
    const after = before + 1;
    collection[id] = after;
    return { id, isNew: before === 0, copiesBefore: before, copiesAfter: after };
  });

  const gotLegendary = cards.some((c) => getCard(c.id).rarity === 'legendary');
  const stats = profile.stats || {};
  const nextProfile = {
    ...profile,
    coins: profile.coins - PACK_COST,
    collection,
    stats: {
      wins: stats.wins || 0,
      losses: stats.losses || 0,
      packsOpened: (stats.packsOpened || 0) + 1,
      packsSinceLegendary: gotLegendary ? 0 : sinceLegendary + 1,
    },
  };

  return { profile: nextProfile, cards };
}

// ---------------------------------------------------------------------------
// Battle rewards
// ---------------------------------------------------------------------------

export function recordGameResult(profile, winner) {
  const won = winner === 'player';
  const coinsEarned = won ? WIN_REWARD : LOSS_REWARD;
  const stats = profile.stats || {};
  return {
    profile: {
      ...profile,
      coins: profile.coins + coinsEarned,
      stats: {
        wins: (stats.wins || 0) + (won ? 1 : 0),
        losses: (stats.losses || 0) + (won ? 0 : 1),
        packsOpened: stats.packsOpened || 0,
        packsSinceLegendary: stats.packsSinceLegendary || 0,
      },
    },
    coinsEarned,
  };
}

// ---------------------------------------------------------------------------
// Save / load (localStorage)
// ---------------------------------------------------------------------------

/** Repair a parsed save so bad/missing fields fall back to safe defaults. */
export function normalizeProfile(raw) {
  const base = createStarterProfile();
  if (!raw || typeof raw !== 'object' || raw.version !== SAVE_VERSION) return base;

  const collection = {};
  if (raw.collection && typeof raw.collection === 'object') {
    for (const [id, count] of Object.entries(raw.collection)) {
      if (CARDS[id] && Number.isFinite(count) && count > 0) {
        collection[id] = Math.floor(count);
      }
    }
  }

  let decks = base.decks;
  if (Array.isArray(raw.decks) && raw.decks.length > 0) {
    const cleaned = raw.decks
      .filter((d) => d && typeof d.id === 'string' && Array.isArray(d.cards))
      .map((d) => ({
        id: d.id,
        name: typeof d.name === 'string' ? d.name.slice(0, 24) : 'Deck',
        cards: d.cards.filter((id) => typeof id === 'string' && CARDS[id]),
      }));
    if (cleaned.length > 0) decks = cleaned.slice(0, MAX_DECKS);
  }

  let activeDeckId =
    typeof raw.activeDeckId === 'string' ? raw.activeDeckId : decks[0]?.id;
  if (!decks.some((d) => d.id === activeDeckId)) {
    const valid = decks.find((d) => validateDeck(d.cards, collection).valid);
    activeDeckId = (valid || decks[0]).id;
  }

  const rawStats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  const statNum = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

  return {
    version: SAVE_VERSION,
    coins: Number.isFinite(raw.coins) && raw.coins >= 0 ? Math.floor(raw.coins) : base.coins,
    stats: {
      wins: statNum(rawStats.wins),
      losses: statNum(rawStats.losses),
      packsOpened: statNum(rawStats.packsOpened),
      packsSinceLegendary: statNum(rawStats.packsSinceLegendary),
    },
    collection: Object.keys(collection).length > 0 ? collection : base.collection,
    decks,
    activeDeckId,
  };
}

export function loadProfile() {
  try {
    if (typeof localStorage === 'undefined') return createStarterProfile();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createStarterProfile();
    return normalizeProfile(JSON.parse(raw));
  } catch {
    return createStarterProfile();
  }
}

export function saveProfile(profile) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Storage might be blocked (private mode / quota) — the game still works.
  }
}

export { RARITIES };
