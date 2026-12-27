// ---------------------------------------------------------------------------
// Raidbound TCG — Puzzle progress + rewards
// ---------------------------------------------------------------------------

import { PUZZLES, PUZZLE_BY_ID } from '../data/puzzles.js';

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
export function recordPuzzleSolve(profile, puzzleId) {
  const puzzle = PUZZLE_BY_ID[puzzleId];
  if (!puzzle) throw new Error('Unknown puzzle.');
  const already = isPuzzleSolved(profile, puzzleId);
  if (already) {
    return { profile, firstSolve: false, rewards: { coins: 0, dust: 0, xp: 0 } };
  }
  const solved = { ...(profile.puzzles?.solved || {}), [puzzleId]: true };
  return {
    profile: {
      ...profile,
      coins: (profile.coins || 0) + puzzle.rewardCoins,
      dust: (profile.dust || 0) + puzzle.rewardDust,
      xp: (profile.xp || 0) + 40,
      puzzles: { ...(profile.puzzles || {}), solved },
    },
    firstSolve: true,
    rewards: { coins: puzzle.rewardCoins, dust: puzzle.rewardDust, xp: 40 },
  };
}
