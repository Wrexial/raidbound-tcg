// ---------------------------------------------------------------------------
// Raidbound TCG — Daily Challenge (seeded daily encounter)
// Everyone gets the same deterministic enemy deck, terrain and rules each day.
// First clear pays coins + dust + XP once per local calendar day.
// ---------------------------------------------------------------------------

import { BOSS_LIST, SPELL_IDS, getCard } from '../data/cards.js';
import { EXPANSIONS, EXPANSION_BOSS_POOLS } from '../data/expansions.js';
import { ARENAS } from '../data/arenas.js';
import { recordQuestProgress } from './collection.js';

export const DAILY_REWARD_COINS = 150;
export const DAILY_REWARD_DUST = 20;
export const DAILY_REWARD_XP = 60;

const DAILY_MODIFIERS = [
  { key: 'fortified', name: 'Fortified', rules: { aiHpBonus: 15 }, text: 'Enemy bosses have +15 HP.' },
  { key: 'frenzied', name: 'Frenzied', rules: { aiAttackBonus: 10 }, text: 'Enemy attacks deal +10 damage.' },
  {
    key: 'overcharged',
    name: 'Overcharged',
    rules: { aiHpBonus: 10, aiAttackBonus: 5, aiStartMight: 1 },
    text: 'Enemy bosses have +10 HP, attacks +5 damage, and start with 1 Might.',
  },
];

const DAILY_PATTERN = [
  ['common', 2],
  ['rare', 2],
  ['epic', 1],
  ['legendary', 1],
];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function dailyKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function pickDailyBosses(pools, rng) {
  const picked = [];
  const used = new Set();
  for (const [rarity, count] of DAILY_PATTERN) {
    let got = 0;
    for (const id of shuffled(pools[rarity] || [], rng)) {
      if (got >= count || picked.length >= 6) break;
      if (used.has(id)) continue;
      used.add(id);
      picked.push(id);
      got += 1;
    }
  }
  const fill = [
    ...shuffled(Object.values(pools).flat(), rng),
    ...shuffled(
      BOSS_LIST.map((b) => b.id),
      rng,
    ),
  ];
  for (const id of fill) {
    if (picked.length >= 6) break;
    if (!used.has(id)) {
      used.add(id);
      picked.push(id);
    }
  }
  return picked;
}

/** Build the deterministic daily challenge for a given local date. */
export function getDailyChallenge(date = new Date()) {
  const key = dailyKey(date);
  const rng = seededRng(hashString(`daily-${key}`) || 1);
  const exp = EXPANSIONS[Math.floor(rng() * EXPANSIONS.length)] || EXPANSIONS[0];
  const pools = EXPANSION_BOSS_POOLS[exp.id];
  const bosses = pickDailyBosses(pools, rng);
  const spells = shuffled(SPELL_IDS, rng).slice(0, 5);
  const expArenas = ARENAS.filter((a) => a.expansionId === exp.id);
  const terrain = expArenas.length
    ? expArenas[Math.floor(rng() * expArenas.length)].id
    : shuffled(ARENAS.map((a) => a.id), rng)[0];
  const modifier = DAILY_MODIFIERS[Math.floor(rng() * DAILY_MODIFIERS.length)];
  return {
    id: `daily-${key}`,
    dateKey: key,
    name: `${exp.name} Incursion`,
    expansionId: exp.id,
    expansionName: exp.name,
    modifierName: modifier.name,
    rules: { ...modifier.rules },
    modifierText: modifier.text,
    enemyDeck: {
      id: `daily-${key}`,
      name: `Daily · ${exp.name}`,
      bosses,
      spells,
      terrain,
    },
    rewardCoins: DAILY_REWARD_COINS,
    rewardDust: DAILY_REWARD_DUST,
    rewardXp: DAILY_REWARD_XP,
    leadBoss: getCard(bosses[0]),
  };
}

export function isDailyCleared(profile, date = new Date()) {
  return profile?.dailyChallenge?.clearedDate === dailyKey(date);
}

export function recordDailyChallengeResult(profile, winner, date = new Date()) {
  const key = dailyKey(date);
  const won = winner === 'player';
  const stats = profile.stats || {};
  let updated = {
    ...profile,
    stats: {
      ...stats,
      wins: (stats.wins || 0) + (won ? 1 : 0),
      losses: (stats.losses || 0) + (won ? 0 : 1),
    },
  };
  if (won) updated = recordQuestProgress(updated, 'wins', 1, date);

  const alreadyCleared = profile?.dailyChallenge?.clearedDate === key;
  const firstClear = won && !alreadyCleared;
  const rewards = {
    coins: firstClear ? DAILY_REWARD_COINS : 0,
    dust: firstClear ? DAILY_REWARD_DUST : 0,
    xp: firstClear ? DAILY_REWARD_XP : won ? 30 : 20,
    firstClear,
  };

  if (firstClear) {
    updated = {
      ...updated,
      coins: (updated.coins || 0) + rewards.coins,
      dust: (updated.dust || 0) + rewards.dust,
      dailyChallenge: { ...(profile.dailyChallenge || {}), clearedDate: key },
      stats: {
        ...updated.stats,
        dailyClears: (updated.stats.dailyClears || 0) + 1,
      },
    };
  }
  updated = { ...updated, xp: (updated.xp || 0) + rewards.xp };
  return { profile: updated, rewards, firstClear };
}
