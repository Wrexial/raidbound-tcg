// ---------------------------------------------------------------------------
// Raidbound TCG — optional cloud leaderboard client (Netlify Function + Blobs)
// Fails gracefully in static/offline previews.
// ---------------------------------------------------------------------------

import { RAID_BOSSES } from '../data/raidBosses.js';

export const LEADERBOARD_MODES = [
  {
    id: 'rush',
    name: 'Boss Rush',
    scoreLabel: 'Best wave',
    getScore: (profile) => profile?.stats?.rushBest || 0,
    getDetail: (profile) => `${profile?.stats?.rushChampions || 0} clears`,
  },
  {
    id: 'crawl',
    name: 'Raid Crawl',
    scoreLabel: 'Best fight',
    getScore: (profile) => profile?.stats?.crawlBest || 0,
    getDetail: (profile) => `${profile?.stats?.crawlWins || 0} full clears`,
  },
  {
    id: 'daily',
    name: 'Daily Challenge',
    scoreLabel: 'Daily clears',
    getScore: (profile) => profile?.stats?.dailyClears || 0,
    getDetail: (profile) => `${profile?.xp || 0} XP`,
  },
  {
    id: 'brawl',
    name: 'Tavern Brawl',
    scoreLabel: 'Brawl clears',
    getScore: (profile) => profile?.stats?.brawlClears || 0,
    getDetail: (profile) => `${profile?.stats?.wins || 0} total wins`,
  },
  {
    id: 'pvp',
    name: 'PvP Duel',
    scoreLabel: 'PvP wins',
    getScore: (profile) => profile?.stats?.pvpWins || 0,
    getDetail: (profile) => `${profile?.stats?.pvpBestStreak || 0} best streak`,
  },
  {
    id: 'raidboss',
    name: 'Raid Boss',
    scoreLabel: 'Bosses defeated',
    getScore: (profile) => profile?.stats?.raidBossClears || 0,
    getDetail: (profile) =>
      `${profile?.stats?.raidBossClears || 0} / ${RAID_BOSSES.length}${profile?.raidBosses?.allClearClaimed ? ' · All-clear' : ''}`,
  },
];

export async function fetchLeaderboard(mode, options = {}) {
  const timeoutMs = options.timeoutMs ?? 6000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/leaderboard?mode=${encodeURIComponent(mode)}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Leaderboard request failed.');
    return Array.isArray(data.entries) ? data.entries : [];
  } finally {
    clearTimeout(timer);
  }
}

export async function submitLeaderboard(mode, { name, score, detail }, options = {}) {
  const timeoutMs = options.timeoutMs ?? 6000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/leaderboard?mode=${encodeURIComponent(mode)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode, name, score, detail }),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Could not submit score.');
    return Array.isArray(data.entries) ? data.entries : [];
  } finally {
    clearTimeout(timer);
  }
}
