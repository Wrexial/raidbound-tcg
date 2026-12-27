// ---------------------------------------------------------------------------
// Raidbound TCG — Puzzle progress + rewards
// ---------------------------------------------------------------------------

import { PUZZLES, PUZZLE_BY_ID } from '../data/puzzles.js';

export const PUZZLE_RUSH_BONUS_COINS = 100;
export const PUZZLE_RUSH_BONUS_DUST = 25;

export function weekKeyFor(date = new Date()) {
  const src = date instanceof Date ? date : new Date(date);
  const d = new Date(src.getFullYear(), src.getMonth(), src.getDate());
  const day = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - day);
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function getWeeklyRushPuzzle(date = new Date()) {
  const key = weekKeyFor(date);
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const puzzle = PUZZLES[(h >>> 0) % PUZZLES.length];
  return { weekKey: key, puzzleId: puzzle.id, puzzle };
}

export function isWeeklyRushCleared(profile, date = new Date()) {
  return profile?.puzzles?.weeklyClearedWeek === weekKeyFor(date);
}

export function isPuzzleSolved(profile, puzzleId) {
  return !!profile?.puzzles?.solved?.[puzzleId];
}

export function getSolvedPuzzles(profile) {
  const solved = profile?.puzzles?.solved || {};
  return PUZZLES.filter((p) => solved[p.id]).map((p) => p.id);
}

export function getSolvedCount(profile) {
  return getSolvedPuzzles(profile).length;
}

/**
 * Mark a puzzle solved. Only the first solve pays coins/dust/XP; returns
 * `{ profile, firstSolve, rewards }` without mutating the input.
 */
export function recordPuzzleSolve(profile, puzzleId, date = new Date()) {
  const puzzle = PUZZLE_BY_ID[puzzleId];
  if (!puzzle) throw new Error('Unknown puzzle.');
  const weekly = getWeeklyRushPuzzle(date);
  const weeklyCleared = isWeeklyRushCleared(profile, date);
  const weeklyBonus = weekly.puzzleId === puzzleId && !weeklyCleared;
  const already = isPuzzleSolved(profile, puzzleId);
  if (already && !weeklyBonus) {
    return {
      profile,
      firstSolve: false,
      weeklyBonus: false,
      rewards: { coins: 0, dust: 0, xp: 0 },
    };
  }
  const solved = already
    ? { ...(profile.puzzles?.solved || {}) }
    : { ...(profile.puzzles?.solved || {}), [puzzleId]: true };
  const coins = (already ? 0 : puzzle.rewardCoins) + (weeklyBonus ? PUZZLE_RUSH_BONUS_COINS : 0);
  const dust = (already ? 0 : puzzle.rewardDust) + (weeklyBonus ? PUZZLE_RUSH_BONUS_DUST : 0);
  const xp = (already ? 0 : 40) + (weeklyBonus ? 50 : 0);
  return {
    profile: {
      ...profile,
      coins: (profile.coins || 0) + coins,
      dust: (profile.dust || 0) + dust,
      xp: (profile.xp || 0) + xp,
      puzzles: {
        ...(profile.puzzles || {}),
        solved,
        weeklyClearedWeek: weeklyBonus ? weekly.weekKey : profile.puzzles?.weeklyClearedWeek || '',
      },
    },
    firstSolve: !already,
    weeklyBonus,
    rewards: { coins, dust, xp },
  };
}
