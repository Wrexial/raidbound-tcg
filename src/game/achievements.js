// ---------------------------------------------------------------------------
// Raidbound TCG — Achievements (pure evaluation, claim and title helpers)
// ---------------------------------------------------------------------------

import { BOSS_LIST, CARDS } from '../data/cards.js';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_BY_ID,
  ACHIEVEMENT_TITLES,
} from '../data/achievements.js';
import { CAMPAIGN_CHAPTERS, CAMPAIGN_MISSION_IDS } from '../data/campaign.js';
import { levelInfo } from './level.js';

const LEGENDARY_BOSS_IDS = BOSS_LIST.filter((b) => b.rarity === 'legendary').map((b) => b.id);
const ALL_CARD_VALUES = Object.values(CARDS);
const SPELL_IDS = ALL_CARD_VALUES.filter((c) => c.kind === 'spell').map((c) => c.id);
const TERRAIN_IDS = ALL_CARD_VALUES.filter((c) => c.kind === 'terrain').map((c) => c.id);

function claimedSet(profile) {
  const claimed = profile?.achievements?.claimed;
  return new Set(Array.isArray(claimed) ? claimed : []);
}

export function metricValue(profile, metric) {
  const stats = profile?.stats || {};
  const collection = profile?.collection || {};
  const cleared = profile?.campaign?.cleared || {};
  switch (metric) {
    case 'wins':
      return stats.wins || 0;
    case 'level':
      return levelInfo(profile?.xp || 0).level;
    case 'arenaRuns':
      return stats.arenaRuns || 0;
    case 'dailyClears':
      return stats.dailyClears || 0;
    case 'brawlClears':
      return stats.brawlClears || 0;
    case 'crawlWins':
      return stats.crawlWins || 0;
    case 'raidBossClears':
      return stats.raidBossClears || 0;
    case 'pvpWins':
      return stats.pvpWins || 0;
    case 'pvpBestStreak':
      return stats.pvpBestStreak || 0;
    case 'tradesCompleted':
      return stats.tradesCompleted || 0;
    case 'loginBest':
      return profile?.login?.best || 0;
    case 'puzzlesSolved':
      return Object.keys(profile?.puzzles?.solved || {}).filter((id) => profile.puzzles.solved[id]).length;
    case 'packsOpened':
      return stats.packsOpened || 0;
    case 'uniqueCards':
      return Object.keys(collection).filter((id) => CARDS[id] && collection[id] > 0).length;
    case 'legendaryBosses':
      return LEGENDARY_BOSS_IDS.filter((id) => (collection[id] || 0) > 0).length;
    case 'spellsOwned':
      return SPELL_IDS.filter((id) => (collection[id] || 0) > 0).length;
    case 'terrainsOwned':
      return TERRAIN_IDS.filter((id) => (collection[id] || 0) > 0).length;
    case 'arenaChampions':
      return stats.arenaChampions || 0;
    case 'campaignMissions':
      return Object.keys(cleared).filter((id) => CAMPAIGN_MISSION_IDS.includes(id)).length;
    case 'chaptersComplete':
      return CAMPAIGN_CHAPTERS.filter((ch) =>
        ch.missions.every((m) => cleared[m.id]),
      ).length;
    case 'rushBest':
      return stats.rushBest || 0;
    case 'rushChampions':
      return stats.rushChampions || 0;
    case 'crafted':
      return stats.cardsCrafted || 0;
    case 'dusted':
      return stats.cardsDusted || 0;
    default:
      return 0;
  }
}

export function getAchievementsState(profile) {
  const claimed = claimedSet(profile);
  return ACHIEVEMENTS.map((achievement) => {
    const rawValue = metricValue(profile, achievement.metric);
    const value = Math.min(rawValue, achievement.goal);
    return {
      ...achievement,
      value,
      rawValue,
      complete: rawValue >= achievement.goal,
      claimed: claimed.has(achievement.id),
    };
  });
}

export function isAchievementComplete(profile, achievementId) {
  const a = ACHIEVEMENT_BY_ID[achievementId];
  if (!a) return false;
  return metricValue(profile, a.metric) >= a.goal;
}

export function claimAchievement(profile, achievementId) {
  const achievement = ACHIEVEMENT_BY_ID[achievementId];
  if (!achievement) throw new Error('Unknown achievement.');
  const claimed = claimedSet(profile);
  if (claimed.has(achievementId)) throw new Error('Achievement reward already claimed.');
  if (metricValue(profile, achievement.metric) < achievement.goal) {
    throw new Error('Achievement is not complete yet.');
  }
  const nextClaimed = [...claimed, achievementId];
  let updated = {
    ...profile,
    coins: (profile.coins || 0) + (achievement.coins || 0),
    dust: (profile.dust || 0) + (achievement.dust || 0),
    achievements: { ...(profile.achievements || {}), claimed: nextClaimed },
  };
  if (achievement.title && !updated.activeTitle) {
    updated = { ...updated, activeTitle: achievement.title };
  }
  return {
    profile: updated,
    reward: {
      coins: achievement.coins || 0,
      dust: achievement.dust || 0,
      title: achievement.title || null,
    },
  };
}

export function getUnlockedTitles(profile) {
  const claimed = claimedSet(profile);
  return ACHIEVEMENTS.filter((a) => a.title && claimed.has(a.id)).map((a) => a.title);
}

export function equipTitle(profile, title) {
  if (!title) return { ...profile, activeTitle: '' };
  if (!ACHIEVEMENT_TITLES.includes(title)) throw new Error('Unknown title.');
  if (!getUnlockedTitles(profile).includes(title)) {
    throw new Error('Title is not unlocked yet.');
  }
  return { ...profile, activeTitle: title };
}


/** Claim every completed, unclaimed achievement in one pass. */
export function claimAllReadyAchievements(profile) {
  let current = profile;
  const claimed = [];
  let coins = 0;
  let dust = 0;
  for (const achievement of getAchievementsState(profile)) {
    if (!achievement.complete || achievement.claimed) continue;
    const res = claimAchievement(current, achievement.id);
    current = res.profile;
    claimed.push(achievement.id);
    coins += res.reward.coins || 0;
    dust += res.reward.dust || 0;
  }
  return { profile: current, claimed, reward: { coins, dust } };
}
