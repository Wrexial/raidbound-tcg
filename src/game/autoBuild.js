// ---------------------------------------------------------------------------
// Raidbound TCG — Auto-Build & Smart Fill deck helpers
// Deterministic construction from the cards a player owns. Used by the Deck
// Builder buttons; also handy for tests and future "recommended deck" flows.
// ---------------------------------------------------------------------------

import {
  CARDS,
  SPELL_LIST,
  TERRAIN_LIST,
  RARITIES,
  TYPE_ORDER,
  getCard,
} from '../data/cards.js';
import { hasKeyword } from '../data/keywords.js';
import { passiveOf } from '../data/passives.js';
import { LEADERS, DEFAULT_LEADER_ID, normalizeLeaderId } from '../data/leaders.js';

const DECK_BOSSES = 6;
const DECK_SPELLS = 5;
const DECK_TERRAINS = 1;
const MAX_COPIES = 2;

export const HEALING_SPELL_EFFECTS = new Set(['heal', 'healAll', 'drain', 'mend']);

function owned(profile, id) {
  return Math.max(0, Math.floor(profile?.collection?.[id] || 0));
}

function bossScore(card) {
  const maxDamage = Math.max(0, ...card.attacks.map((a) => a.damage));
  const maxCost = Math.max(0, ...card.attacks.map((a) => a.cost));
  const rarity = RARITIES[card.rarity]?.rank || 0;
  const passive = passiveOf(card)?.id;
  let bonus = rarity * 3;
  if (hasKeyword(card, 'regenerate') || hasKeyword(card, 'lifesteal') || passive === 'undying') {
    bonus += 8;
  }
  if (passive === 'ferocious' || hasKeyword(card, 'thorns')) bonus += 5;
  if (hasKeyword(card, 'spellshield')) bonus += 4;
  if (hasKeyword(card, 'taunt')) bonus += 3;
  return card.hp * 0.6 + maxDamage * 0.9 + maxCost * 2 + bonus;
}

const SPELL_SCORES = {
  pyroblast: 55,
  execute: 52,
  potion: 50,
  mend: 48,
  drain: 46,
  bloodlust: 44,
  shieldbreak: 38,
  cleave: 38,
  prayer: 37,
  frostnova: 36,
  shadowbolt: 36,
  warhorn: 34,
  rally: 32,
  overload: 32,
  sprint: 32,
  innervate: 31,
  disarm: 30,
  silence: 30,
  intellect: 30,
  shadowstep: 27,
  revive: 24,
};

function spellScore(card) {
  if (SPELL_SCORES[card.id]) return SPELL_SCORES[card.id];
  if (HEALING_SPELL_EFFECTS.has(card.effect)) return 40;
  if (card.effect === 'damage' || card.effect === 'sweep' || card.effect === 'cleave') return 34;
  return 26;
}

function terrainScore(card, bossTypeCounts) {
  const matchingBosses = bossTypeCounts[card.type] || 0;
  let score = matchingBosses * 22;
  const amounts = card.amount || 0;
  if (card.effect === 'damage') score += 12 + amounts * 0.5;
  else if (card.effect === 'mightStart') score += 10 + amounts * 3;
  else if (card.effect === 'keywordDamage') score += 9;
  else if (card.effect === 'mightOnPlay') score += 8 + amounts * 2;
  else if (card.effect === 'healStart') score += 6;
  return score + (RARITIES[card.rarity]?.rank || 0);
}

function byScoreThenName(scoreFn) {
  return (a, b) => {
    const diff = scoreFn(b) - scoreFn(a);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  };
}

function pickBosses(profile, count, usedCounts = {}) {
  const picked = [];
  const counts = { ...usedCounts };
  const ownedBosses = Object.values(CARDS)
    .filter((c) => c.kind === 'boss' && owned(profile, c.id) > 0)
    .sort(byScoreThenName(bossScore));

  const capacityLeft = (card) =>
    Math.min(MAX_COPIES, owned(profile, card.id)) - (counts[card.id] || 0);
  const canAdd = (card) => capacityLeft(card) > 0;
  const add = (card) => {
    picked.push(card.id);
    counts[card.id] = (counts[card.id] || 0) + 1;
  };

  // Prefer one boss from each type for matchup coverage.
  const byType = {};
  for (const card of ownedBosses) {
    if (!byType[card.type]) byType[card.type] = [];
    byType[card.type].push(card);
  }
  const typeBest = Object.entries(byType)
    .map(([type, list]) => ({ type, top: list[0] }))
    .sort((a, b) => {
      const diff = bossScore(b.top) - bossScore(a.top);
      if (diff !== 0) return diff;
      const ta = TYPE_ORDER.indexOf(a.type);
      const tb = TYPE_ORDER.indexOf(b.type);
      return ta - tb;
    });
  for (const { top } of typeBest) {
    if (picked.length >= count) break;
    if (canAdd(top)) add(top);
  }

  // If we still need more, prefer unique bosses by score (for very small collections).
  for (const card of ownedBosses) {
    if (picked.length >= count) break;
    if (picked.includes(card.id)) continue;
    if (canAdd(card)) add(card);
  }

  // Last resort: allow legal duplicate copies (max 2 owned/played).
  for (const card of ownedBosses) {
    if (picked.length >= count) break;
    if (canAdd(card)) add(card);
  }

  if (picked.length < count) {
    throw new Error('Not enough owned boss cards to auto-build a deck.');
  }
  return picked;
}

function pickSpells(profile, count, usedCounts = {}, requireHealing = true) {
  const picked = [];
  const counts = { ...usedCounts };
  const available = SPELL_LIST.filter((spell) => owned(profile, spell.id) > 0)
    .slice()
    .sort(byScoreThenName(spellScore));
  const capacityLeft = (card) =>
    Math.min(MAX_COPIES, owned(profile, card.id)) - (counts[card.id] || 0);
  const add = (card) => {
    picked.push(card.id);
    counts[card.id] = (counts[card.id] || 0) + 1;
  };

  if (requireHealing) {
    const healers = available.filter((s) => HEALING_SPELL_EFFECTS.has(s.effect));
    if (healers.length && capacityLeft(healers[0]) > 0) add(healers[0]);
  }

  // Greedy fill by value, allowing up to 2 copies of the best spells.
  let guard = 0;
  while (picked.length < count && guard < 200) {
    guard += 1;
    let added = false;
    for (const spell of available) {
      if (picked.length >= count) break;
      if (capacityLeft(spell) > 0) {
        add(spell);
        added = true;
        if ((counts[spell.id] || 0) < 2 && capacityLeft(spell) > 0) {
          if (picked.length < count) add(spell);
        }
      }
    }
    if (!added) break;
  }

  if (picked.length < count) {
    throw new Error('Not enough owned spell cards to auto-build a deck.');
  }
  return picked;
}

function pickTerrain(profile, bossTypes) {
  const ownedTerrains = TERRAIN_LIST.filter((t) => owned(profile, t.id) > 0);
  if (ownedTerrains.length === 0) {
    throw new Error('You need an owned terrain card to auto-build a deck.');
  }
  return ownedTerrains.sort(byScoreThenName((card) => terrainScore(card, bossTypes)))[0].id;
}

function majorityLeaderId(bossIds, fallback = null) {
  if (fallback) return normalizeLeaderId(fallback);
  const counts = {};
  for (const id of bossIds) {
    const type = CARDS[id]?.type;
    if (type) counts[type] = (counts[type] || 0) + 1;
  }
  let bestType = null;
  for (const type of TYPE_ORDER) {
    if (!bestType || (counts[type] || 0) > (counts[bestType] || 0)) bestType = type;
  }
  const leader = LEADERS.find((l) => l.type === bestType) || LEADERS[0];
  return leader?.id || DEFAULT_LEADER_ID;
}

function keepExistingCards(profile, existingCards = []) {
  const kept = [];
  const counts = {};
  const slots = { boss: 0, spell: 0, terrain: 0 };
  const limits = { boss: DECK_BOSSES, spell: DECK_SPELLS, terrain: DECK_TERRAINS };
  const ownedSoFar = {};
  for (const id of existingCards || []) {
    const card = CARDS[id];
    if (!card || !['boss', 'spell', 'terrain'].includes(card.kind)) continue;
    if (slots[card.kind] >= limits[card.kind]) continue;
    if ((counts[id] || 0) >= MAX_COPIES) continue;
    if ((ownedSoFar[id] || 0) >= owned(profile, id)) continue;
    kept.push(id);
    counts[id] = (counts[id] || 0) + 1;
    ownedSoFar[id] = (ownedSoFar[id] || 0) + 1;
    slots[card.kind] += 1;
  }
  return kept;
}

/**
 * Build a complete legal deck from the player's collection.
 * - `fillOnly: true` keeps owned existing cards (up to slot/copy limits) and fills gaps.
 * - `leaderId` preserves a chosen leader; otherwise picks one matching the deck's main type.
 */
export function autoBuildDeck(profile, options = {}) {
  const fillOnly = !!options.fillOnly;
  const existing = fillOnly ? keepExistingCards(profile, options.existingCards || []) : [];
  const counts = {};
  for (const id of existing) counts[id] = (counts[id] || 0) + 1;
  const keptBosses = existing.filter((id) => CARDS[id]?.kind === 'boss');
  const keptSpells = existing.filter((id) => CARDS[id]?.kind === 'spell');
  const keptTerrains = existing.filter((id) => CARDS[id]?.kind === 'terrain');

  const needBosses = DECK_BOSSES - keptBosses.length;
  const needSpells = DECK_SPELLS - keptSpells.length;

  let addedBosses = [];
  if (needBosses > 0) {
    addedBosses = pickBosses(profile, needBosses, counts);
    for (const id of addedBosses) counts[id] = (counts[id] || 0) + 1;
  }

  const alreadyHasHealer = keptSpells.some(
    (id) => HEALING_SPELL_EFFECTS.has(CARDS[id]?.effect),
  );
  let addedSpells = [];
  if (needSpells > 0) {
    addedSpells = pickSpells(profile, needSpells, counts, !alreadyHasHealer);
    for (const id of addedSpells) counts[id] = (counts[id] || 0) + 1;
  }

  let addedTerrain = [];
  if (keptTerrains.length === 0) {
    const allBosses = [...keptBosses, ...addedBosses];
    const bossTypes = {};
    for (const id of allBosses) {
      const type = CARDS[id]?.type;
      if (type) bossTypes[type] = (bossTypes[type] || 0) + 1;
    }
    addedTerrain = [pickTerrain(profile, bossTypes)];
  }

  const cards = [
    ...keptBosses,
    ...addedBosses,
    ...keptSpells,
    ...addedSpells,
    ...keptTerrains,
    ...addedTerrain,
  ];
  const allBosses = cards.filter((id) => CARDS[id]?.kind === 'boss');
  return {
    cards,
    leaderId: majorityLeaderId(allBosses, options.leaderId),
    addedCount: addedBosses.length + addedSpells.length + addedTerrain.length,
  };
}

export function getDeckCardCounts(cards = []) {
  const out = { boss: 0, spell: 0, terrain: 0 };
  for (const id of cards) {
    const kind = CARDS[id]?.kind;
    if (kind && out[kind] !== undefined) out[kind] += 1;
  }
  return out;
}

export { DECK_BOSSES as AUTO_DECK_BOSSES, DECK_SPELLS as AUTO_DECK_SPELLS };
