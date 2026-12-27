// ---------------------------------------------------------------------------
// Raidbound TCG — shareable result summaries (pure helpers)
// ---------------------------------------------------------------------------

export function buildBattleSummary({
  won = false,
  mode = 'Battle',
  deckName = '',
  opponentName = '',
  turns = 0,
  reward = null,
  code = '',
} = {}) {
  const outcome = won ? 'Victory!' : 'Defeat';
  const details = [];
  if (mode) details.push(mode);
  if (deckName) details.push(`Deck: ${deckName}`);
  if (opponentName) details.push(`Opponent: ${opponentName}`);
  if (turns > 0) details.push(`${turns} turns`);
  if (reward != null && reward > 0) details.push(`+${reward} coins`);
  if (code) details.push(`Code: ${code}`);
  return [`⚔️ Raidbound TCG — ${outcome}`, details.join(' · ')].filter(Boolean).join('\n');
}
