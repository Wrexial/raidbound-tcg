// ---------------------------------------------------------------------------
// Raidbound TCG — Deck analyzer (pure helpers for the Deck Builder)
// ---------------------------------------------------------------------------

import { CARDS, TYPES, TYPE_ORDER } from '../data/cards.js';
import { hasKeyword } from '../data/keywords.js';

const HEALING_EFFECTS = new Set(['heal', 'healAll', 'drain', 'mend']);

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
