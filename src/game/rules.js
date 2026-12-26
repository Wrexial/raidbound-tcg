// ---------------------------------------------------------------------------
// Raidbound TCG — optional battle modifiers (Campaign and Boss Rush)
// Flat input shape -> per-side normalized rules stored on the game state.
// ---------------------------------------------------------------------------

export const DEFAULT_SIDE_RULES = { hpBonus: 0, attackBonus: 0, startMight: 0 };

function int(v) {
  return Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
}

export function normalizeRules(raw = {}) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    player: {
      hpBonus: int(r.playerHpBonus),
      attackBonus: int(r.playerAttackBonus),
      startMight: int(r.playerStartMight),
    },
    ai: {
      hpBonus: int(r.aiHpBonus),
      attackBonus: int(r.aiAttackBonus),
      startMight: int(r.aiStartMight),
    },
  };
}

export function hasAnyRules(rules) {
  if (!rules?.player || !rules?.ai) return false;
  return [rules.player, rules.ai].some(
    (r) => r.hpBonus || r.attackBonus || r.startMight,
  );
}

/** Human-readable modifier lines for the battle banner / mode previews. */
export function ruleLines(rules) {
  const out = [];
  if (!rules) return out;
  const sides = [
    { key: 'player', who: 'Your' },
    { key: 'ai', who: 'Enemy' },
  ];
  for (const { key, who } of sides) {
    const r = rules[key];
    if (!r) continue;
    if (r.hpBonus) out.push(`${who} bosses have +${r.hpBonus} HP.`);
    if (r.attackBonus) out.push(`${who} attacks deal +${r.attackBonus} damage.`);
    if (r.startMight)
      out.push(`${who} starting boss begins with +${r.startMight} Might.`);
  }
  return out;
}

/** Flat preview lines (used before a battle starts, without normalized state). */
export function flatRuleLines(raw = {}) {
  return ruleLines(normalizeRules(raw));
}

/** Short chips for mode previews, e.g. ["+15 enemy HP", "+10 enemy attack"]. */
export function ruleChips(raw = {}) {
  const rules = normalizeRules(raw);
  const out = [];
  if (rules.player.hpBonus) out.push(`+${rules.player.hpBonus} your HP`);
  if (rules.player.attackBonus) out.push(`+${rules.player.attackBonus} your attack`);
  if (rules.player.startMight) out.push(`+${rules.player.startMight} your start Might`);
  if (rules.ai.hpBonus) out.push(`+${rules.ai.hpBonus} enemy HP`);
  if (rules.ai.attackBonus) out.push(`+${rules.ai.attackBonus} enemy attack`);
  if (rules.ai.startMight) out.push(`+${rules.ai.startMight} enemy start Might`);
  return out;
}
