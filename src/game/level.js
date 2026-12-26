// ---------------------------------------------------------------------------
// Raidbound TCG — account level / XP helpers
// XP is earned from battles, packs, crafting, Campaign, Rush and daily wins.
// ---------------------------------------------------------------------------

export const MAX_LEVEL = 30;

/** XP needed to advance FROM level n to n+1 (1-indexed). */
export function xpToNext(level) {
  const l = Math.max(1, Math.floor(level || 1));
  return 80 + (l - 1) * 45;
}

export function levelInfo(xp = 0) {
  let remaining = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  let level = 1;
  while (level < MAX_LEVEL) {
    const need = xpToNext(level);
    if (remaining < need) break;
    remaining -= need;
    level += 1;
  }
  const need = level >= MAX_LEVEL ? 0 : xpToNext(level);
  return {
    level,
    xp: Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0)),
    levelXp: remaining,
    nextLevelXp: need,
    progress: need > 0 ? Math.min(1, remaining / need) : 1,
    maxLevel: level >= MAX_LEVEL,
  };
}
