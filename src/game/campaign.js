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
export function getMissionRewardPreview(profile, missionId) {
  const mission = CAMPAIGN_MISSION_BY_ID[missionId];
  if (!mission) return { coins: 0, dust: 0, cardId: null, firstClear: false, chapterComplete: false };
  const cleared = clearedMap(profile);
  const firstClear = !cleared[missionId];
  const chapter = CAMPAIGN_CHAPTER_BY_ID[mission.chapterId];
  const chapterComplete =
    firstClear &&
    chapter.missions.every((m) => m.id === missionId || cleared[m.id]) &&
    !rewardedMap(profile)[chapter.id];
  let coins = firstClear ? mission.rewardCoins : 0;
  let dust = firstClear ? mission.rewardDust : 0;
  if (chapterComplete) {
    coins += chapter.completionCoins;
    dust += chapter.completionDust;
  }
  return {
    coins,
    dust,
    cardId: chapterComplete ? chapter.rewardCardId : null,
    firstClear,
    chapterComplete,
  };
}

/**
 * Record a campaign battle result. A first win grants the mission reward; the
 * final mission of a chapter also grants the one-time chapter bonus + card.
 * Losses still count on the battle record; no coins are awarded for a loss.
 */
export function recordCampaignResult(profile, missionId, winner, date = new Date()) {
  const mission = CAMPAIGN_MISSION_BY_ID[missionId];
  if (!mission) throw new Error('Unknown campaign mission.');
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
    return { profile: updated, rewards };
  }

  updated = recordQuestProgress(updated, 'wins', 1, date);

  const cleared = { ...clearedMap(profile), [missionId]: true };
  const chapterRewarded = { ...rewardedMap(profile) };
  const firstClear = !clearedMap(profile)[missionId];
  rewards.firstClear = firstClear;

  if (firstClear) {
    rewards.coins += mission.rewardCoins;
    rewards.dust += mission.rewardDust;
  }

  const chapter = CAMPAIGN_CHAPTER_BY_ID[mission.chapterId];
  const chapterComplete = chapter.missions.every((m) => cleared[m.id]);
  if (chapterComplete && !chapterRewarded[chapter.id]) {
    chapterRewarded[chapter.id] = true;
    rewards.chapterComplete = true;
    rewards.chapterCoins = chapter.completionCoins;
    rewards.chapterDust = chapter.completionDust;
    rewards.cardId = chapter.rewardCardId;
    rewards.coins += chapter.completionCoins;
    rewards.dust += chapter.completionDust;
  }

  let collection = profile.collection || {};
  if (rewards.cardId) {
    collection = { ...collection, [rewards.cardId]: (collection[rewards.cardId] || 0) + 1 };
  }

  const campaign = { cleared, chapterRewarded };
  const totals = getCampaignTotals({ ...profile, campaign });
  updated = {
    ...updated,
    coins: (updated.coins || 0) + rewards.coins,
    dust: (updated.dust || 0) + rewards.dust,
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
