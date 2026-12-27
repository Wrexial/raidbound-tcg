// ---------------------------------------------------------------------------
// Raidbound TCG — Matchup Lab (pure AI-vs-AI deck simulation)
// Uses the real engine and AI policy on both sides to estimate win rate.
// ---------------------------------------------------------------------------

import { createGame, chooseStarter, applyAction, PLAYER, AI } from './engine.js';
import { nextAiAction, chooseAiStarter } from './ai.js';

function seededRng(seed) {
  let a = (Number(seed) || 1) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deckCards(deck) {
  return [...(deck?.bosses || []), ...(deck?.spells || [])];
}

/**
 * Simulate `games` matches between two battle-deck objects (bosses/spells/terrain/leaderId).
 * Both sides are driven by the normal AI policy so results are deterministic for a given seed.
 */
export function simulateMatchup(playerDeck, aiDeck, options = {}) {
  const games = Math.max(1, Math.min(100, Math.floor(options.games || 20)));
  const maxActions = Math.max(50, Math.min(5000, Math.floor(options.maxActions || 1500)));
  const rng = seededRng(options.seed || 1);
  const pCards = deckCards(playerDeck);
  const aCards = deckCards(aiDeck);
  if (pCards.length === 0 || aCards.length === 0) {
    throw new Error('Both decks need cards to simulate a matchup.');
  }
  let wins = 0;
  let losses = 0;
  let draws = 0;
  let totalTurns = 0;
  for (let i = 0; i < games; i += 1) {
    let game = createGame({
      playerDeck: pCards,
      aiDeck: aCards,
      rng,
      terrainIds: {
        player: playerDeck?.terrain || null,
        ai: aiDeck?.terrain || null,
      },
      leaders: {
        player: playerDeck?.leaderId || null,
        ai: aiDeck?.leaderId || null,
      },
    });
    game = chooseStarter(game, PLAYER, chooseAiStarter(game, PLAYER));
    game = chooseStarter(game, AI, chooseAiStarter(game, AI));
    let actions = 0;
    while (!game.winner && actions < maxActions) {
      actions += 1;
      const side = game.pending ? game.pending.player : game.activePlayer;
      const action = nextAiAction(game, side);
      if (!action) break;
      try {
        game = applyAction(game, action);
      } catch {
        break;
      }
    }
    if (game.winner === PLAYER) {
      wins += 1;
      totalTurns += game.turn || 0;
    } else if (game.winner === AI) {
      losses += 1;
      totalTurns += game.turn || 0;
    } else {
      draws += 1;
    }
  }
  const finished = wins + losses;
  return {
    games,
    wins,
    losses,
    draws,
    winRate: Math.round((wins / games) * 100),
    avgTurns: finished ? Math.round((totalTurns / finished) * 10) / 10 : 0,
  };
}
