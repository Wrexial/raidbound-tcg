// ---------------------------------------------------------------------------
// Raidbound TCG — Weekly Tavern Brawl
// One rotating ruleset per ISO week; both players share the modifier. First
// clear each week pays coins + dust + XP, replays are for practice.
// ---------------------------------------------------------------------------

import { BOSS_LIST, SPELL_IDS, getCard } from '../data/cards.js';
import { EXPANSIONS, EXPANSION_BOSS_POOLS } from '../data/expansions.js';
import { ARENAS } from '../data/arenas.js';
import { recordQuestProgress } from './collection.js';

export const BRAWL_REWARD_COINS = 200;
export const BRAWL_REWARD_DUST = 25;
export const BRAWL_REWARD_XP = 80;

export const BRAWL_MODIFIERS = [
  {
    id: 'reinforced',
    name: 'Reinforced Ranks',
    blurb: 'Everyone brought extra armor. All bosses have +20 HP.',
    rules: { playerHpBonus: 20, aiHpBonus: 20 },
  },
  {
    id: 'molten-mayhem',
    name: 'Molten Mayhem',
    blurb: 'The arena is on fire. All attacks deal +10 damage.',
    rules: { playerAttackBonus: 10, aiAttackBonus: 10 },
  },
  {
    id: 'might-surge',
    name: 'Might Surge',
    blurb: 'Both starting bosses begin with +2 Might. Open strong!',
    rules: { playerStartMight: 2, aiStartMight: 2 },
  },
  {
    id: 'opening-volley',
    name: 'Opening Volley',
    blurb: 'Start with +1 Might and all attacks deal +5 damage.',
    rules: {
      playerStartMight: 1,
      aiStartMight: 1,
      playerAttackBonus: 5,
      aiAttackBonus: 5,
    },
  },
  {
    id: 'glass-cannon',
    name: 'Glass Cannon',
    blurb: 'No armor, all offense. All attacks deal +15 damage.',
    rules: { playerAttackBonus: 15, aiAttackBonus: 15 },
  },
  {
    id: 'unyielding',
    name: 'Unyielding Horde',
    blurb: 'Enemy bosses have +20 HP and +5 attack; your bosses have +10 HP.',
    rules: { playerHpBonus: 10, aiHpBonus: 20, aiAttackBonus: 5 },
  },
  {
    id: 'ashen-siege',
    name: 'Ashen Siege',
    blurb: 'Enemy bosses have +30 HP, but your attacks deal +10 damage.',
    rules: { playerAttackBonus: 10, aiHpBonus: 30 },
  },
  {
    id: 'twin-fury',
    name: 'Twin Fury',
    blurb: 'Both sides start with +1 Might and +10 HP.',
    rules: {
      playerHpBonus: 10,
      aiHpBonus: 10,
      playerStartMight: 1,
      aiStartMight: 1,
    },
  },
];

const BRAWL_MODIFIER_BY_ID = Object.fromEntries(BRAWL_MODIFIERS.map((m) => [m.id, m]));

const BRAWL_PATTERN = [
  ['common', 1],
  ['rare', 2],
  ['epic', 2],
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

export function brawlWeekKey(date = new Date()) {
  const src = date instanceof Date ? date : new Date(date);
  const d = new Date(src.getFullYear(), src.getMonth(), src.getDate());
  const day = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - day);
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

function pickBrawlBosses(pools, rng) {
  const picked = [];
  const used = new Set();
  for (const [rarity, count] of BRAWL_PATTERN) {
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

export function getWeeklyBrawl(date = new Date()) {
  const key = brawlWeekKey(date);
  const rng = seededRng(hashString(`brawl-${key}`) || 1);
  const exp = EXPANSIONS[Math.floor(rng() * EXPANSIONS.length)] || EXPANSIONS[0];
  const pools = EXPANSION_BOSS_POOLS[exp.id];
  const bosses = pickBrawlBosses(pools, rng);
  const spells = shuffled(SPELL_IDS, rng).slice(0, 5);
  const expArenas = ARENAS.filter((a) => a.expansionId === exp.id);
  const terrain = expArenas.length
    ? expArenas[Math.floor(rng() * expArenas.length)].id
    : shuffled(ARENAS.map((a) => a.id), rng)[0];
  const modifier = BRAWL_MODIFIERS[Math.floor(rng() * BRAWL_MODIFIERS.length)];
  return {
    id: `brawl-${key}`,
    weekKey: key,
    name: `Tavern Brawl: ${modifier.name}`,
    modifierId: modifier.id,
    modifierName: modifier.name,
    blurb: modifier.blurb,
    rules: { ...modifier.rules },
    expansionId: exp.id,
    expansionName: exp.name,
    enemyDeck: {
      id: `brawl-${key}`,
      name: `Brawl · ${exp.name}`,
      bosses,
      spells,
      terrain,
    },
    rewardCoins: BRAWL_REWARD_COINS,
    rewardDust: BRAWL_REWARD_DUST,
    rewardXp: BRAWL_REWARD_XP,
    leadBoss: getCard(bosses[0]),
  };
}

export function isBrawlCleared(profile, date = new Date()) {
  return profile?.weeklyBrawl?.clearedWeek === brawlWeekKey(date);
}

/** Cleared brawls recorded on the profile, newest week first. */
export function getBrawlHistory(profile) {
  const history = profile?.weeklyBrawl?.history;
  if (!history || typeof history !== 'object') return [];
  return Object.entries(history)
    .filter(([weekKey, modifierId]) => {
      return (
        /^\d{4}-W\d{2}$/.test(weekKey) &&
        typeof modifierId === 'string' &&
        !!BRAWL_MODIFIER_BY_ID[modifierId]
      );
    })
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([weekKey, modifierId]) => {
      const mod = BRAWL_MODIFIER_BY_ID[modifierId];
      return { weekKey, modifierId, modifierName: mod.name, blurb: mod.blurb };
    });
}

/** Upcoming rotation starting with the current week. */
export function getBrawlSchedule(date = new Date(), weeks = 3) {
  const src = date instanceof Date ? date : new Date(date);
  const out = [];
  for (let i = 0; i < weeks; i += 1) {
    const brawl = getWeeklyBrawl(new Date(src.getTime() + i * 7 * 86400000));
    out.push({
      weekKey: brawl.weekKey,
      modifierId: brawl.modifierId,
      modifierName: brawl.modifierName,
      blurb: brawl.blurb,
      expansionName: brawl.expansionName,
      isCurrent: i === 0,
    });
  }
  return out;
}

export function recordBrawlResult(profile, winner, date = new Date()) {
  const key = brawlWeekKey(date);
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

  const alreadyCleared = profile?.weeklyBrawl?.clearedWeek === key;
  const firstClear = won && !alreadyCleared;
  const rewards = {
    coins: firstClear ? BRAWL_REWARD_COINS : 0,
    dust: firstClear ? BRAWL_REWARD_DUST : 0,
    xp: firstClear ? BRAWL_REWARD_XP : won ? 35 : 20,
    firstClear,
  };

  if (firstClear) {
    updated = {
      ...updated,
      coins: (updated.coins || 0) + rewards.coins,
      dust: (updated.dust || 0) + rewards.dust,
      weeklyBrawl: {
        ...(profile.weeklyBrawl || {}),
        clearedWeek: key,
        history: {
          ...((profile.weeklyBrawl && profile.weeklyBrawl.history) || {}),
          [key]: getWeeklyBrawl(date).modifierId,
        },
      },
      stats: {
        ...updated.stats,
        brawlClears: (updated.stats.brawlClears || 0) + 1,
      },
    };
  }
  updated = { ...updated, xp: (updated.xp || 0) + rewards.xp };
  return { profile: updated, rewards, firstClear };
}
