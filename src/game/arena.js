// ---------------------------------------------------------------------------
// Raidbound TCG — Arena Draft mode
// Pure helpers: drafting 6 bosses + 5 spells + 1 terrain, run tracking and payouts.
// ---------------------------------------------------------------------------

import { BOSS_IDS, SPELL_IDS, TERRAIN_IDS, getCard } from '../data/cards.js';

export const ARENA_ENTRY_COST = 100;
export const ARENA_BOSS_PICKS = 6;
export const ARENA_SPELL_PICKS = 5;
export const ARENA_TERRAIN_PICKS = 1;
export const ARENA_DECK_SIZE = ARENA_BOSS_PICKS + ARENA_SPELL_PICKS + ARENA_TERRAIN_PICKS;
export const ARENA_MAX_WINS = 3;
export const ARENA_MAX_LOSSES = 2;

/** Coin payout when an Arena run ends with `wins` victories. */
export const ARENA_REWARDS = { 0: 50, 1: 100, 2: 200, 3: 400 };

export function arenaPayout(wins) {
  const clamped = Math.max(0, Math.min(ARENA_MAX_WINS, Math.floor(wins || 0)));
  return ARENA_REWARDS[clamped] ?? 0;
}

/** What kind of pick comes next: 'boss', 'spell', 'terrain' or 'ready'. */
export function arenaStageFor(picksLength) {
  if (picksLength >= ARENA_DECK_SIZE) return 'ready';
  if (picksLength < ARENA_BOSS_PICKS) return 'boss';
  if (picksLength < ARENA_BOSS_PICKS + ARENA_SPELL_PICKS) return 'spell';
  return 'terrain';
}

function draftPoolFor(stage) {
  if (stage === 'boss') return BOSS_IDS;
  if (stage === 'spell') return SPELL_IDS;
  if (stage === 'terrain') return TERRAIN_IDS;
  return [];
}

/** Random distinct draft options, excluding cards that already have 2 copies. */
export function pickDraftOptions(poolIds, picks = [], count = 3, rng = Math.random) {
  const copies = {};
  for (const id of picks) copies[id] = (copies[id] || 0) + 1;
  const pool = poolIds.filter((id) => (copies[id] || 0) < 2);
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, Math.min(count, arr.length));
}

/** Pay the entry fee and start a fresh Arena draft. */
export function startArenaDraft(profile, rng = Math.random) {
  if ((profile.coins || 0) < ARENA_ENTRY_COST) {
    throw new Error(`You need ${ARENA_ENTRY_COST} coins to enter the Arena.`);
  }
  return {
    profile: { ...profile, coins: profile.coins - ARENA_ENTRY_COST },
    run: {
      picks: [],
      options: pickDraftOptions(BOSS_IDS, [], 3, rng),
      wins: 0,
      losses: 0,
      finished: false,
      payout: 0,
    },
  };
}

/** Pick one of the three offered cards and roll the next set of options. */
export function chooseDraftCard(run, cardId, rng = Math.random) {
  const stage = arenaStageFor(run.picks.length);
  if (stage === 'ready') throw new Error('Your arena deck is already complete.');
  const pool = draftPoolFor(stage);
  if (!pool.includes(cardId) || !run.options.includes(cardId)) {
    throw new Error('That card is not in the current draft options.');
  }
  const picks = [...run.picks, cardId];
  const nextStage = arenaStageFor(picks.length);
  const options =
    nextStage === 'ready' ? [] : pickDraftOptions(draftPoolFor(nextStage), picks, 3, rng);
  return { ...run, picks, options };
}

/** Convert the drafted picks into the battle deck shape the engine expects. */
export function draftToBattleDeck(picks) {
  return {
    id: 'arena-deck',
    name: 'Arena Draft',
    bosses: picks.filter((id) => getCard(id).kind === 'boss'),
    spells: picks.filter((id) => getCard(id).kind === 'spell'),
    terrain: picks.find((id) => getCard(id).kind === 'terrain') || null,
  };
}

/** Record one Arena battle; ends the run at 3 wins or 2 losses and sets the payout. */
export function recordArenaBattle(run, won) {
  if (run.finished) return run;
  const wins = run.wins + (won ? 1 : 0);
  const losses = run.losses + (won ? 0 : 1);
  const finished = wins >= ARENA_MAX_WINS || losses >= ARENA_MAX_LOSSES;
  return {
    ...run,
    wins,
    losses,
    finished,
    payout: finished ? arenaPayout(wins) : 0,
  };
}
