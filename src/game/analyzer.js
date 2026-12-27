// ---------------------------------------------------------------------------
// Raidbound TCG — Deck analyzer (pure helpers for the Deck Builder)
// ---------------------------------------------------------------------------

import { CARDS, TYPES, TYPE_ORDER } from '../data/cards.js';
import { hasKeyword } from '../data/keywords.js';

const HEALING_EFFECTS = new Set(['heal', 'healAll', 'drain', 'mend']);
const OPENING_HAND_SIZE = 5;

function seededRng(seed) {
  let a = (Number(seed) || 1) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng(list, rng) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Simulate opening hands for a deck (same mulligan rule as the engine):
 * draw 5, keep mulliganing until a boss is in hand.
 */
export function simulateOpeningHands(cardIds = [], options = {}) {
  const iterations = Math.max(1, Math.min(5000, Math.floor(options.iterations || 400)));
  const seed = Number.isFinite(options.seed) ? options.seed : 1;
  const rng = options.rng || seededRng(seed);
  const cards = (cardIds || []).filter((id) => CARDS[id]);
  if (cards.length === 0) {
    return {
      iterations: 0,
      handSize: 0,
      naturalBossRate: 0,
      bossRate: 0,
      avgBosses: 0,
      avgSpells: 0,
      samples: [],
    };
  }
  const handSize = Math.min(OPENING_HAND_SIZE, cards.length);
  let naturalBossHands = 0;
  let finalBossHands = 0;
  let totalBosses = 0;
  let totalSpells = 0;
  const samples = [];
  for (let i = 0; i < iterations; i += 1) {
    let deck = shuffleWithRng(cards, rng);
    let hand = deck.splice(0, handSize);
    if (hand.some((id) => CARDS[id]?.kind === 'boss')) naturalBossHands += 1;
    let guard = 0;
    while (!hand.some((id) => CARDS[id]?.kind === 'boss') && deck.length > 0 && guard < 20) {
      deck.push(...hand);
      deck = shuffleWithRng(deck, rng);
      hand = deck.splice(0, handSize);
      guard += 1;
    }
    const hasBoss = hand.some((id) => CARDS[id]?.kind === 'boss');
    if (hasBoss) finalBossHands += 1;
    totalBosses += hand.filter((id) => CARDS[id]?.kind === 'boss').length;
    totalSpells += hand.filter((id) => CARDS[id]?.kind === 'spell').length;
    if (samples.length < 2 && i % Math.max(1, Math.floor(iterations / 2)) === 0) {
      samples.push([...hand]);
    }
  }
  return {
    iterations,
    handSize,
    naturalBossRate: naturalBossHands / iterations,
    bossRate: finalBossHands / iterations,
    avgBosses: Math.round((totalBosses / iterations) * 10) / 10,
    avgSpells: Math.round((totalSpells / iterations) * 10) / 10,
    samples,
  };
}

export function analyzeDeck(cardIds = []) {
  const bosses = [];
  const spells = [];
  let terrain = null;
  for (const id of cardIds) {
    const card = CARDS[id];
    if (!card) continue;
    if (card.kind === 'boss') bosses.push(card);
    else if (card.kind === 'spell') spells.push(card);
    else if (card.kind === 'terrain' && !terrain) terrain = card;
  }

  const bossCount = bosses.length;
  const spellCount = spells.length;
  const terrainCount = terrain ? 1 : 0;

  const sumHp = bosses.reduce((s, b) => s + b.hp, 0);
  const avgHp = bossCount ? Math.round(sumHp / bossCount) : 0;

  const bestDamage = (b) => Math.max(...b.attacks.map((a) => a.damage));
  const maxCost = (b) => Math.max(...b.attacks.map((a) => a.cost));
  const sumDamage = bosses.reduce((s, b) => s + bestDamage(b), 0);
  const sumCost = bosses.reduce((s, b) => s + maxCost(b), 0);
  const avgDamage = bossCount ? Math.round(sumDamage / bossCount) : 0;
  const avgCost = bossCount ? Math.round((sumCost / bossCount) * 10) / 10 : 0;

  const mightCurve = { 1: 0, 2: 0, 3: 0 };
  for (const b of bosses) {
    for (const atk of b.attacks) {
      const cost = Math.max(1, Math.min(3, atk.cost));
      mightCurve[cost] += 1;
    }
  }

  const typeCounts = {};
  for (const b of bosses) typeCounts[b.type] = (typeCounts[b.type] || 0) + 1;
  const coveredTypes = TYPE_ORDER.filter((t) => typeCounts[t]);
  const missingTypes = TYPE_ORDER.filter((t) => !typeCounts[t]);

  const healingSpells = spells.filter((s) => HEALING_EFFECTS.has(s.effect)).length;
  const healingBosses = bosses.filter(
    (b) => hasKeyword(b, 'regenerate') || b.passive === 'undying',
  ).length;

  // How many bosses are weak to each type (what the deck is vulnerable to).
  const weaknessCounts = {};
  for (const b of bosses) {
    const weakType = TYPES[b.type].weak;
    weaknessCounts[weakType] = (weaknessCounts[weakType] || 0) + 1;
  }
  let worstWeakness = null;
  for (const type of TYPE_ORDER) {
    const n = weaknessCounts[type] || 0;
    if (n > 0 && (!worstWeakness || n > worstWeakness.count)) {
      worstWeakness = { type, count: n };
    }
  }

  const warnings = [];
  if (bossCount > 0 && spellCount > 0) {
    if (healingSpells === 0 && healingBosses === 0) {
      warnings.push('No healing or sustain — consider Healing Potion, Mend or a Regenerate boss.');
    }
    if (avgHp > 0 && avgHp < 105) {
      warnings.push(`Low average HP (${avgHp}) — your bosses may fall quickly.`);
    }
    if (worstWeakness && worstWeakness.count >= 2) {
      warnings.push(
        `${worstWeakness.count} bosses are weak to ${TYPES[worstWeakness.type].name} — watch out for ${TYPES[worstWeakness.type].name} decks.`,
      );
    }
    if (terrain && !typeCounts[terrain.type]) {
      warnings.push(
        `${terrain.name} boosts ${TYPES[terrain.type].name}, but this deck has no ${TYPES[terrain.type].name} bosses.`,
      );
    }
  }

  return {
    bossCount,
    spellCount,
    terrainCount,
    avgHp,
    avgDamage,
    avgCost,
    mightCurve,
    typeCounts,
    coveredTypes,
    missingTypes,
    healingSpells,
    healingBosses,
    worstWeakness,
    warnings,
  };
}
