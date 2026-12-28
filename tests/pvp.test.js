import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createStarterProfile,
  deckToBattleDeck,
  getValidDecks,
  WIN_REWARD,
  LOSS_REWARD,
} from '../src/game/collection.js';
import { THEME_DECKS } from '../src/data/themeDecks.js';
import { PLAYER, AI, applyAction } from '../src/game/engine.js';
import {
  createInitialPvpState,
  swapPvpSides,
  viewStateForSide,
  toCanonicalAction,
  localSideForMatch,
  opponentNameForMatch,
  pvpDeckList,
  recordPvpResult,
  buildPvpInviteUrl,
} from '../src/game/pvp.js';

function seededRng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function decks() {
  const profile = createStarterProfile();
  const valid = getValidDecks(profile);
  const host = deckToBattleDeck(valid.find((d) => d.id === 'theme-classic') || valid[0]);
  const guest = deckToBattleDeck(valid.find((d) => d.id === 'theme-tbc') || valid[1] || valid[0]);
  return { host, guest };
}

test('createInitialPvpState builds a canonical host-vs-guest setup from both decks', () => {
  const { host, guest } = decks();
  const state = createInitialPvpState(host, guest, seededRng(7));
  assert.equal(state.phase, 'setup');
  assert.equal(state.activePlayer, null);
  assert.equal(state.leaders.player, host.leaderId);
  assert.equal(state.leaders.ai, guest.leaderId);
  assert.equal(state.terrain.player.id, host.terrain);
  assert.equal(state.terrain.ai.id, guest.terrain);
  assert.equal(pvpDeckList(host).length, 11);
  assert.equal(pvpDeckList(guest).length, 11);
  const hostCards = [...state.players.player.hand, ...state.players.player.deck].map(
    (c) => c.cardId,
  );
  const guestCards = [...state.players.ai.hand, ...state.players.ai.deck].map((c) => c.cardId);
  assert.deepEqual([...hostCards].sort(), [...pvpDeckList(host)].sort());
  assert.deepEqual([...guestCards].sort(), [...pvpDeckList(guest)].sort());
});

test('createInitialPvpState randomizes the first player from the rng', () => {
  const { host, guest } = decks();
  const fixedFirst = (value, seed = 3) => {
    const base = seededRng(seed);
    let first = true;
    return () => {
      if (first) {
        first = false;
        return value;
      }
      return base();
    };
  };
  assert.equal(createInitialPvpState(host, guest, fixedFirst(0.1)).firstPlayer, PLAYER);
  assert.equal(createInitialPvpState(host, guest, fixedFirst(0.9)).firstPlayer, AI);
  const firstPlayers = new Set();
  for (let seed = 1; seed <= 20; seed += 1) {
    firstPlayers.add(createInitialPvpState(host, guest, seededRng(seed)).firstPlayer);
  }
  assert.deepEqual([...firstPlayers].sort(), [AI, PLAYER]);
});

test('PvP view swapping mirrors sides, leaders, terrains and actions', () => {
  const { host, guest } = decks();
  let state = createInitialPvpState(host, guest, seededRng(11));
  state.firstPlayer = PLAYER;

  // Both players choose their starter; canonical host is PLAYER, guest is AI.
  const hostBoss = state.players.player.hand.find((c) => !c.cardId.includes('potion'));
  const guestBoss = state.players.ai.hand.find((c) => !c.cardId.includes('potion'));
  const hostStarter = state.players.player.hand.find((c, i, arr) => arr[i].cardId);
  state = applyAction(state, {
    type: 'chooseStarter',
    side: PLAYER,
    uid: state.players.player.hand.find((c) => c.cardId === host.bosses.find((b) => c.cardId === b)).uid,
  });
  const guestCard = state.players.ai.hand.find((c) => guest.bosses.includes(c.cardId));
  state = applyAction(state, { type: 'chooseStarter', side: AI, uid: guestCard.uid });
  assert.equal(state.phase, 'battle');
  assert.equal(state.activePlayer, PLAYER);

  assert.equal(viewStateForSide(state, PLAYER), state);
  const guestView = viewStateForSide(state, AI);
  assert.equal(guestView.activePlayer, AI);
  assert.equal(guestView.players.player.active.cardId, guest.bosses.find((b) => state.players.ai.active.cardId === b));
  assert.equal(guestView.players.ai.active.cardId, state.players.player.active.cardId);
  assert.equal(guestView.leaders.player, guest.leaderId);
  assert.equal(guestView.leaders.ai, host.leaderId);
  assert.equal(guestView.terrain.player.id, guest.terrain);
  assert.equal(guestView.terrain.ai.id, host.terrain);

  // Swapping back restores the player/leader/terrain mappings (logs are reworded, so compare core fields).
  const back = swapPvpSides(guestView);
  assert.equal(back.activePlayer, state.activePlayer);
  assert.equal(back.players.player.active.cardId, state.players.player.active.cardId);
  assert.equal(back.leaders.player, state.leaders.player);
  assert.equal(back.terrain.ai.id, state.terrain.ai.id);

  // Guest actions use view side 'player' and map to canonical 'ai'.
  assert.deepEqual(toCanonicalAction({ type: 'endTurn', side: PLAYER }, AI), {
    type: 'endTurn',
    side: AI,
  });
  const hostAction = { type: 'endTurn', side: PLAYER };
  assert.equal(toCanonicalAction(hostAction, PLAYER), hostAction);

  assert.equal(localSideForMatch({ host_id: 'host-1', guest_id: 'guest-2' }, 'host-1'), PLAYER);
  assert.equal(localSideForMatch({ host_id: 'host-1', guest_id: 'guest-2' }, 'guest-2'), AI);
  assert.equal(
    opponentNameForMatch({ host_id: 'host-1', guest_id: 'guest-2', host_name: 'Alice', guest_name: 'Bob' }, 'host-1'),
    'Bob',
  );
  assert.equal(
    opponentNameForMatch({ host_id: 'host-1', guest_id: 'guest-2', host_name: 'Alice', guest_name: 'Bob' }, 'guest-2'),
    'Alice',
  );
  assert.ok(THEME_DECKS.length === 12);
  assert.ok([hostBoss, guestBoss, hostStarter].every(Boolean));
});


test('recordPvpResult records each match once and tracks PvP streaks and totals', () => {
  let profile = {
    coins: 0,
    xp: 0,
    stats: { wins: 0, losses: 0, pvpWins: 0, pvpLosses: 0, pvpStreak: 0, pvpBestStreak: 0 },
    pvp: { recorded: [] },
  };
  const first = recordPvpResult(profile, 'match-1', true);
  assert.equal(first.recorded, true);
  assert.equal(first.coinsEarned, WIN_REWARD);
  profile = first.profile;
  assert.equal(profile.coins, WIN_REWARD);
  assert.equal(profile.xp, 50);
  assert.equal(profile.stats.pvpWins, 1);
  assert.equal(profile.stats.wins, 1);
  assert.equal(profile.stats.pvpStreak, 1);
  assert.equal(profile.stats.pvpBestStreak, 1);
  assert.deepEqual(profile.pvp.recorded, ['match-1']);

  const duplicate = recordPvpResult(profile, 'match-1', true);
  assert.equal(duplicate.recorded, false);
  assert.equal(duplicate.coinsEarned, 0);
  assert.equal(duplicate.profile, profile);

  profile = recordPvpResult(profile, 'match-2', true).profile;
  assert.equal(profile.stats.pvpWins, 2);
  assert.equal(profile.stats.pvpStreak, 2);
  assert.equal(profile.stats.pvpBestStreak, 2);
  assert.equal(profile.coins, WIN_REWARD * 2);
  assert.equal(profile.xp, 100);

  const loss = recordPvpResult(profile, 'match-3', false);
  assert.equal(loss.coinsEarned, LOSS_REWARD);
  profile = loss.profile;
  assert.equal(profile.coins, WIN_REWARD * 2 + LOSS_REWARD);
  assert.equal(profile.stats.pvpWins, 2);
  assert.equal(profile.stats.pvpLosses, 1);
  assert.equal(profile.stats.losses, 1);
  assert.equal(profile.stats.pvpStreak, 0);
  assert.equal(profile.stats.pvpBestStreak, 2);
  assert.equal(profile.xp, 120);
});

test('buildPvpInviteUrl normalizes the code into a shareable link', () => {
  assert.equal(
    buildPvpInviteUrl(' ab12cd ', 'https://raidbound-tcg.netlify.app', '/'),
    'https://raidbound-tcg.netlify.app/?pvp=AB12CD',
  );
});
