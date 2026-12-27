// ---------------------------------------------------------------------------
// Raidbound TCG — Raid Boss mode (single overpowered boss vs a full deck)
// Raid bosses are synthetic cards (see data/raidBosses.js). First clear of each
// boss pays coins + dust + XP once; replays pay reduced XP for practice.
// ---------------------------------------------------------------------------

import { RAID_BOSSES, RAID_BOSS_BY_ID } from '../data/raidBosses.js';
import { recordQuestProgress } from './collection.js';

export const RAID_BOSS_COUNT = RAID_BOSSES.length;
export const RAID_BOSS_ALL_CLEAR_COINS = 500;
export const RAID_BOSS_ALL_CLEAR_DUST = 75;
export const RAID_BOSS_ALL_CLEAR_CARD_BACK = 'raid-breaker';

export function getRaidBoss(id) {
  return RAID_BOSS_BY_ID[id] || null;
}

export function getAllRaidBosses() {
  return RAID_BOSSES;
}

/** Single-card battle deck for the AI side. */
export function getRaidBossDeck(raidBoss) {
  const raid = typeof raidBoss === 'string' ? RAID_BOSS_BY_ID[raidBoss] : raidBoss;
  if (!raid) throw new Error('Unknown raid boss.');
  return {
    id: `raid-${raid.id}`,
    name: `Raid Boss · ${raid.name}`,
    bosses: [raid.cardId],
    spells: [],
    terrain: raid.terrain || null,
  };
}

export function isRaidBossCleared(profile, raidId) {
  return !!profile?.raidBosses?.cleared?.[raidId];
}

export function getRaidBossClearedCount(profile) {
  const cleared = profile?.raidBosses?.cleared || {};
  return RAID_BOSSES.filter((r) => cleared[r.id]).length;
}

export function getRaidBossBestTurns(profile, raidId) {
  const turns = profile?.raidBosses?.bestTurns?.[raidId];
  return Number.isFinite(turns) && turns > 0 ? Math.floor(turns) : 0;
}

export function recordRaidBossResult(profile, raidId, winner, date = new Date(), turns = 0) {
  const raid = RAID_BOSS_BY_ID[raidId];
  if (!raid) throw new Error('Unknown raid boss.');
  const won = winner === 'player';
  const turnCount = Number.isFinite(turns) && turns > 0 ? Math.floor(turns) : 0;
  const alreadyCleared = isRaidBossCleared(profile, raidId);
  const firstClear = won && !alreadyCleared;
  const stats = profile.stats || {};
  const bestTurnsMap = {
    ...((profile.raidBosses && profile.raidBosses.bestTurns) || {}),
  };
  const prevBestTurns = getRaidBossBestTurns(profile, raidId);
  const newBestTurns =
    won && turnCount > 0 && (!prevBestTurns || turnCount < prevBestTurns);
  if (newBestTurns) bestTurnsMap[raidId] = turnCount;
  let updated = {
    ...profile,
    stats: {
      ...stats,
      wins: (stats.wins || 0) + (won ? 1 : 0),
      losses: (stats.losses || 0) + (won ? 0 : 1),
    },
  };
  if (won) updated = recordQuestProgress(updated, 'wins', 1, date);

  const rewards = {
    coins: firstClear ? raid.rewardCoins : 0,
    dust: firstClear ? raid.rewardDust : 0,
    xp: firstClear ? raid.rewardXp : won ? Math.round(raid.rewardXp * 0.25) : 20,
    firstClear,
    allClear: false,
    allClearCoins: 0,
    allClearDust: 0,
    cardBack: null,
    turns: turnCount,
    bestTurns: newBestTurns ? turnCount : prevBestTurns,
    newBestTurns,
  };

  if (firstClear) {
    const cleared = {
      ...((profile.raidBosses && profile.raidBosses.cleared) || {}),
      [raidId]: true,
    };
    const allCleared = RAID_BOSSES.every((r) => cleared[r.id]);
    const allClear = allCleared && !profile?.raidBosses?.allClearClaimed;
    updated = {
      ...updated,
      coins: (updated.coins || 0) + rewards.coins,
      dust: (updated.dust || 0) + rewards.dust,
      raidBosses: {
        ...(profile.raidBosses || {}),
        cleared,
        allClearClaimed: !!(profile.raidBosses && profile.raidBosses.allClearClaimed) || allClear,
      },
      stats: {
        ...updated.stats,
        raidBossClears: (updated.stats.raidBossClears || 0) + 1,
      },
    };
    if (allClear) {
      rewards.allClear = true;
      rewards.allClearCoins = RAID_BOSS_ALL_CLEAR_COINS;
      rewards.allClearDust = RAID_BOSS_ALL_CLEAR_DUST;
      rewards.cardBack = RAID_BOSS_ALL_CLEAR_CARD_BACK;
      rewards.coins += RAID_BOSS_ALL_CLEAR_COINS;
      rewards.dust += RAID_BOSS_ALL_CLEAR_DUST;
      updated = {
        ...updated,
        coins: updated.coins + RAID_BOSS_ALL_CLEAR_COINS,
        dust: updated.dust + RAID_BOSS_ALL_CLEAR_DUST,
        bonusCardBacks: [
          ...new Set([...(updated.bonusCardBacks || []), RAID_BOSS_ALL_CLEAR_CARD_BACK]),
        ],
      };
    }
  }
  if (newBestTurns) {
    updated = {
      ...updated,
      raidBosses: {
        ...((updated.raidBosses) || (profile.raidBosses) || {}),
        cleared: {
          ...(((updated.raidBosses) || (profile.raidBosses) || {}).cleared || {}),
        },
        bestTurns: bestTurnsMap,
      },
    };
  }
  updated = { ...updated, xp: (updated.xp || 0) + rewards.xp };
  return { profile: updated, rewards, firstClear };
}
