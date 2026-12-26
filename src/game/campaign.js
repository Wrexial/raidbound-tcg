// ---------------------------------------------------------------------------
// Raidbound TCG — Campaign progression (pure helpers)
// Tracks cleared missions, chapter unlocks, one-time rewards and card grants.
// ---------------------------------------------------------------------------

import {
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_CHAPTER_BY_ID,
  CAMPAIGN_MISSION_BY_ID,
  CAMPAIGN_MISSIONS,
} from '../data/campaign.js';
import { recordQuestProgress } from './collection.js';

function clearedMap(profile) {
  const c = profile?.campaign?.cleared;
  return c && typeof c === 'object' ? c : {};
}

function rewardedMap(profile) {
  const c = profile?.campaign?.chapterRewarded;
  return c && typeof c === 'object' ? c : {};
}

function difficultyMap(profile) {
  const c = profile?.campaign?.difficulty;
  return c && typeof c === 'object' ? c : {};
}

function starsMap(profile) {
  const c = profile?.campaign?.stars;
  return c && typeof c === 'object' ? c : {};
}

export const CAMPAIGN_DIFFICULTIES = ['normal', 'hard'];

export function getChapterDifficulty(profile, chapterId) {
  const value = difficultyMap(profile)[chapterId];
  return value === 'hard' ? 'hard' : 'normal';
}

export function setChapterDifficulty(profile, chapterId, difficulty) {
  if (!CAMPAIGN_CHAPTER_BY_ID[chapterId]) return profile;
  const value = difficulty === 'hard' ? 'hard' : 'normal';
  return {
    ...profile,
    campaign: {
      ...(profile.campaign || {}),
      cleared: { ...clearedMap(profile) },
      chapterRewarded: { ...rewardedMap(profile) },
      difficulty: { ...difficultyMap(profile), [chapterId]: value },
      stars: { ...starsMap(profile) },
    },
  };
}

/** Merge a mission's base rules with the chosen difficulty's enemy bonuses. */
export function getMissionRules(mission, difficulty = 'normal') {
  const base = mission?.rules || {};
  const hard = difficulty === 'hard';
  return {
    ...base,
    aiHpBonus: (base.aiHpBonus || 0) + (hard ? 10 : 0),
    aiAttackBonus: (base.aiAttackBonus || 0) + (hard ? 5 : 0),
  };
}

export function getMissionStars(profile, missionId) {
  return starsMap(profile)[missionId] || 0;
}

export function getCampaignProgress(profile, chapterId) {
  const chapter = CAMPAIGN_CHAPTER_BY_ID[chapterId];
  if (!chapter) return { clearedIds: [], clearedCount: 0, total: 0, complete: false, rewarded: false };
  const cleared = clearedMap(profile);
  const clearedIds = chapter.missions.filter((m) => cleared[m.id]).map((m) => m.id);
  return {
    clearedIds,
    clearedCount: clearedIds.length,
    total: chapter.missions.length,
    complete: clearedIds.length === chapter.missions.length,
    rewarded: !!rewardedMap(profile)[chapterId],
  };
}

export function isChapterUnlocked(profile, chapterId) {
  const idx = CAMPAIGN_CHAPTERS.findIndex((c) => c.id === chapterId);
  if (idx < 0) return false;
  if (idx === 0) return true;
  return getCampaignProgress(profile, CAMPAIGN_CHAPTERS[idx - 1].id).complete;
}

export function isMissionUnlocked(profile, missionId) {
  const mission = CAMPAIGN_MISSION_BY_ID[missionId];
  if (!mission) return false;
  const chapter = CAMPAIGN_CHAPTER_BY_ID[mission.chapterId];
  if (!isChapterUnlocked(profile, chapter.id)) return false;
  if (mission.index <= 1) return true;
  const prev = chapter.missions[mission.index - 2];
  return !!clearedMap(profile)[prev.id];
}

export function getCampaignTotals(profile) {
  const cleared = clearedMap(profile);
  let missionsCleared = 0;
  let chaptersComplete = 0;
  for (const chapter of CAMPAIGN_CHAPTERS) {
    const count = chapter.missions.filter((m) => cleared[m.id]).length;
    missionsCleared += count;
    if (count === chapter.missions.length) chaptersComplete += 1;
  }
  return { missionsCleared, chaptersComplete, totalMissions: CAMPAIGN_MISSIONS.length };
}

/** Preview the first-clear/chapter-completion rewards without mutating the profile. */
export function getMissionRewardPreview(profile, missionId, difficulty = 'normal') {
  const mission = CAMPAIGN_MISSION_BY_ID[missionId];
  if (!mission) {
    return {
      coins: 0,
      dust: 0,
      cardId: null,
      firstClear: false,
      chapterComplete: false,
      starBonusCoins: 0,
      starBonusDust: 0,
    };
  }
  const cleared = clearedMap(profile);
  const firstClear = !cleared[missionId];
  const chapter = CAMPAIGN_CHAPTER_BY_ID[mission.chapterId];
  const chapterComplete =
    firstClear &&
    chapter.missions.every((m) => m.id === missionId || cleared[m.id]) &&
    !rewardedMap(profile)[chapter.id];
  const mult = difficulty === 'hard' ? 1.5 : 1;
  let coins = firstClear ? Math.floor(mission.rewardCoins * mult) : 0;
  let dust = firstClear ? Math.floor(mission.rewardDust * mult) : 0;
  if (chapterComplete) {
    coins += Math.floor(chapter.completionCoins * mult);
    dust += Math.floor(chapter.completionDust * mult);
  }
  return {
    coins,
    dust,
    cardId: chapterComplete ? chapter.rewardCardId : null,
    firstClear,
    chapterComplete,
    starBonusCoins: firstClear && coins > 0 ? 60 : 0,
    starBonusDust: firstClear && coins > 0 ? 15 : 0,
  };
}

/**
 * Record a campaign battle result. A first win grants the mission reward; the
 * final mission of a chapter also grants the one-time chapter bonus + card.
 * Losses still count on the battle record; no coins are awarded for a loss.
 */
export function recordCampaignResult(
  profile,
  missionId,
  winner,
  date = new Date(),
  options = {},
) {
  const mission = CAMPAIGN_MISSION_BY_ID[missionId];
  if (!mission) throw new Error('Unknown campaign mission.');
  const won = winner === 'player';
  const difficulty = options.difficulty === 'hard' ? 'hard' : 'normal';
  const rawStars = Number.isFinite(options.stars) ? Math.max(1, Math.min(3, Math.floor(options.stars))) : null;
  const stats = profile.stats || {};
  let updated = {
    ...profile,
    stats: {
      ...stats,
      wins: (stats.wins || 0) + (won ? 1 : 0),
      losses: (stats.losses || 0) + (won ? 0 : 1),
      bestHit: Math.max(stats.bestHit || 0, Number.isFinite(options.maxHit) ? options.maxHit : 0),
    },
  };

  const rewards = {
    coins: 0,
    dust: 0,
    cardId: null,
    chapterComplete: false,
    chapterCoins: 0,
    chapterDust: 0,
    firstClear: false,
  };

  if (!won) {
    updated = { ...updated, xp: (updated.xp || 0) + 25 };
    return { profile: updated, rewards };
  }

  updated = recordQuestProgress(updated, 'wins', 1, date);

  const mult = difficulty === 'hard' ? 1.5 : 1;
  const cleared = { ...clearedMap(profile), [missionId]: true };
  const chapterRewarded = { ...rewardedMap(profile) };
  const stars = { ...starsMap(profile) };
  const firstClear = !clearedMap(profile)[missionId];
  rewards.firstClear = firstClear;
  if (rawStars && rawStars > (stars[missionId] || 0)) stars[missionId] = rawStars;
  rewards.stars = stars[missionId] || rawStars || 1;

  if (firstClear) {
    rewards.coins += Math.floor(mission.rewardCoins * mult);
    rewards.dust += Math.floor(mission.rewardDust * mult);
    if (rawStars === 3) {
      rewards.starBonusCoins = 60;
      rewards.starBonusDust = 15;
      rewards.coins += 60;
      rewards.dust += 15;
    }
  }

  const chapter = CAMPAIGN_CHAPTER_BY_ID[mission.chapterId];
  const chapterComplete = chapter.missions.every((m) => cleared[m.id]);
  if (chapterComplete && !chapterRewarded[chapter.id]) {
    chapterRewarded[chapter.id] = true;
    rewards.chapterComplete = true;
    rewards.chapterCoins = Math.floor(chapter.completionCoins * mult);
    rewards.chapterDust = Math.floor(chapter.completionDust * mult);
    rewards.cardId = chapter.rewardCardId;
    rewards.coins += rewards.chapterCoins;
    rewards.dust += rewards.chapterDust;
  }

  let collection = profile.collection || {};
  if (rewards.cardId) {
    collection = { ...collection, [rewards.cardId]: (collection[rewards.cardId] || 0) + 1 };
  }

  const campaign = {
    cleared,
    chapterRewarded,
    difficulty: { ...difficultyMap(profile) },
    stars,
  };
  const totals = getCampaignTotals({ ...profile, campaign });
  updated = {
    ...updated,
    coins: (updated.coins || 0) + rewards.coins,
    dust: (updated.dust || 0) + rewards.dust,
    xp: (updated.xp || 0) + (firstClear ? 80 : 35) + rewards.stars * 10,
    collection,
    campaign,
    stats: {
      ...updated.stats,
      campaignCleared: totals.missionsCleared,
      chaptersComplete: totals.chaptersComplete,
    },
  };

  return { profile: updated, rewards };
}
