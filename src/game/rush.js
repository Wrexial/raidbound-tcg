// ---------------------------------------------------------------------------
// Raidbound TCG — Boss Rush / Gauntlet mode
// Eight escalating waves. Clear waves to build a payout, or retire early to
// bank it. Losing ends the run, but waves already cleared still pay out.
// ---------------------------------------------------------------------------

import { SPELL_IDS, TERRAIN_IDS, getCard, getEliteBossId } from '../data/cards.js';
import { EXPANSIONS, EXPANSION_BOSS_POOLS } from '../data/expansions.js';
import { ARENAS } from '../data/arenas.js';

export const RUSH_MAX_WAVES = 8;
export const RUSH_COIN_PER_WAVE = 40;
export const RUSH_DUST_PER_WAVE = 5;
export const RUSH_CHAMPION_BONUS = 150;
export const RUSH_CHAMPION_DUST = 25;

function shuffled(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Rules applied to the AI opponent on a given wave (1-indexed). */
export function rushWaveRules(wave) {
  const w = Math.max(1, Math.floor(wave || 1));
  return {
    aiHpBonus: (w - 1) * 5,
    aiAttackBonus: Math.floor((w - 1) / 2) * 5,
  };
}

export function rushModifierText(wave) {
  const rules = rushWaveRules(wave);
  const parts = [];
  if (rules.aiHpBonus) parts.push(`+${rules.aiHpBonus} enemy HP`);
  if (rules.aiAttackBonus) parts.push(`+${rules.aiAttackBonus} enemy attack`);
  return parts.length ? parts.join(' · ') : 'Standard stats';
}

export function rushPayout(cleared) {
  const c = Math.max(0, Math.floor(cleared || 0));
  const champion = c >= RUSH_MAX_WAVES;
  return {
    cleared: c,
    coins: c * RUSH_COIN_PER_WAVE + (champion ? RUSH_CHAMPION_BONUS : 0),
    dust: c * RUSH_DUST_PER_WAVE + (champion ? RUSH_CHAMPION_DUST : 0),
    champion,
  };
}

const WAVE_PATTERNS = [
  // Waves 1-2: entry level
  [
    ['common', 4],
    ['rare', 2],
  ],
  // Waves 3-4: veteran
  [
    ['common', 2],
    ['rare', 3],
    ['epic', 1],
  ],
  // Waves 5-6: elite
  [
    ['common', 1],
    ['rare', 2],
    ['epic', 2],
    ['legendary', 1],
  ],
  // Waves 7-8: champion
  [
    ['rare', 1],
    ['epic', 3],
    ['legendary', 2],
  ],
];

function pickWaveBosses(pools, wave, rng) {
  const w = Math.max(1, Math.floor(wave || 1));
  const pattern = WAVE_PATTERNS[Math.min(WAVE_PATTERNS.length - 1, Math.floor((w - 1) / 2))];
  const picked = [];
  const used = new Set();
  for (const [rarity, count] of pattern) {
    let got = 0;
    for (const id of shuffled(pools[rarity] || [], rng)) {
      if (got >= count || picked.length >= 6) break;
      if (used.has(id)) continue;
      used.add(id);
      picked.push(id);
      got += 1;
    }
  }
  const fallback = shuffled(Object.values(pools).flat(), rng);
  for (const id of fallback) {
    if (picked.length >= 6) break;
    if (!used.has(id)) {
      used.add(id);
      picked.push(id);
    }
  }
  return picked;
}

/**
 * Roll the opponent for a wave. Each wave uses a random expansion's bosses
 * (rarity weighted by wave), random spells and an arena from that expansion
 * (falling back to any arena).
 */
export function generateRushOpponent(wave = 1, rng = Math.random) {
  const exp = EXPANSIONS[Math.floor(rng() * EXPANSIONS.length)] || EXPANSIONS[0];
  const pools = EXPANSION_BOSS_POOLS[exp.id];
  const pickedBosses = pickWaveBosses(pools, wave, rng);
  // Endless waves past 8 field Elite variants (+20 HP, +5 second-attack damage).
  const bosses = wave > 8 ? pickedBosses.map((id) => getEliteBossId(id)) : pickedBosses;
  const spells = shuffled(SPELL_IDS, rng).slice(0, 5);
  const expArenas = ARENAS.filter((a) => a.expansionId === exp.id);
  const terrain = expArenas.length
    ? expArenas[Math.floor(rng() * expArenas.length)].id
    : shuffled(TERRAIN_IDS, rng)[0];
  return {
    id: `rush-${wave}-${exp.id}`,
    name: `Wave ${wave} · ${exp.short}`,
    expansionId: exp.id,
    expansionName: exp.name,
    bosses,
    spells,
    terrain,
  };
}

export function createRushRun(deckId, rng = Math.random, options = {}) {
  return {
    deckId,
    endless: !!options.endless,
    wave: 1,
    cleared: 0,
    finished: false,
    champion: false,
    payout: null,
    opponentDeck: generateRushOpponent(1, rng),
    nextOpponentDeck: generateRushOpponent(2, rng),
    waveRules: rushWaveRules(1),
    nextWaveRules: rushWaveRules(2),
  };
}

export function finishRushRun(run) {
  if (!run || run.finished) return run;
  const payout = rushPayout(run.cleared);
  return {
    ...run,
    finished: true,
    champion: payout.champion,
    payout,
  };
}

export function advanceRushRun(run, won, rng = Math.random) {
  if (!run || run.finished) return run;
  if (!won) return finishRushRun(run);
  const cleared = run.cleared + 1;
  if (cleared >= RUSH_MAX_WAVES && !run.endless) {
    return finishRushRun({ ...run, cleared, wave: Math.max(run.wave, RUSH_MAX_WAVES) });
  }
  const wave = run.wave + 1;
  const opponentDeck = run.nextOpponentDeck || generateRushOpponent(wave, rng);
  return {
    ...run,
    cleared,
    wave,
    opponentDeck,
    nextOpponentDeck: generateRushOpponent(wave + 1, rng),
    waveRules: rushWaveRules(wave),
    nextWaveRules: rushWaveRules(wave + 1),
  };
}

/** Add a finished run's payout + records to the profile (pure). */
export function settleRushRun(profile, run) {
  if (!run?.finished || !run.payout) throw new Error('Rush run is not finished.');
  const payout = run.payout;
  const stats = profile.stats || {};
  const best = Math.max(stats.rushBest || 0, run.cleared);
  return {
    profile: {
      ...profile,
      coins: (profile.coins || 0) + payout.coins,
      dust: (profile.dust || 0) + payout.dust,
      xp: (profile.xp || 0) + run.cleared * 12 + (run.champion ? 40 : 0),
      stats: {
        ...stats,
        rushRuns: (stats.rushRuns || 0) + 1,
        rushBest: best,
        rushChampions: (stats.rushChampions || 0) + (run.champion ? 1 : 0),
      },
    },
    payout,
  };
}

export function rushOpponentSummary(deck) {
  if (!deck) return [];
  return deck.bosses.map((id) => getCard(id));
}
