import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  PLAYER,
  AI,
  createGame,
  chooseStarter,
  attachMight,
  playBoss,
  playSpell,
  retreat,
  attack,
  endTurn,
  promote,
  applyAction,
  effectiveHp,
} from '../src/game/engine.js';
import { nextAiAction, chooseAiStarter } from '../src/game/ai.js';
import { getCard, BOSS_LIST } from '../src/data/cards.js';
import { DECKS, deckList } from '../src/data/decks.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

function inst(uid, cardId, extra = {}) {
  const card = getCard(cardId);
  if (card.kind === 'boss') return { uid, cardId, damage: 0, might: 0, ...extra };
  return { uid, cardId, ...extra };
}

function freshPlayer() {
  return {
    hand: [],
    deck: [],
    discard: [],
    active: null,
    bench: [],
    mightAttached: false,
    attacked: false,
    spellPlayed: false,
    retreated: false,
    bloodlust: false,
  };
}

function makeState({
  playerActive = 'ragnaros',
  playerMight = 0,
  aiActive = 'illidan',
  aiMight = 0,
  playerHand = [],
  playerBench = [],
  aiBench = [],
  turn = 2,
  activePlayer = PLAYER,
  playerDamage = 0,
  aiDamage = 0,
} = {}) {
  const player = freshPlayer();
  const ai = freshPlayer();
  if (playerActive) {
    const card = getCard(playerActive);
    player.active = inst(1, playerActive, { might: playerMight, damage: playerDamage });
    player.active.might = playerMight;
    player.active.damage = playerDamage;
    assert.equal(card.kind, 'boss');
  }
  if (aiActive) ai.active = inst(2, aiActive, { might: aiMight, damage: aiDamage });
  player.bench = playerBench.map((cardId, i) => inst(10 + i, cardId));
  ai.bench = aiBench.map((cardId, i) => inst(20 + i, cardId));
  player.hand = playerHand.map((cardId, i) => inst(30 + i, cardId));
  return {
    phase: 'battle',
    turn,
    activePlayer,
    firstPlayer: PLAYER,
    winner: null,
    pending: null,
    lastHit: null,
    hitSeq: 0,
    logSeq: 0,
    log: [],
    players: { player, ai },
  };
}

// ---------------------------------------------------------------------------
// Data sanity
// ---------------------------------------------------------------------------

test('card database is complete and valid', () => {
  assert.equal(BOSS_LIST.length, 30);
  for (const boss of BOSS_LIST) {
    assert.ok(boss.hp >= 90, boss.id);
    assert.equal(boss.attacks.length, 2, boss.id);
    for (const atk of boss.attacks) {
      assert.ok(atk.cost >= 1 && atk.cost <= 3, boss.id);
      assert.ok(atk.damage >= 20 && atk.damage <= 85, boss.id);
    }
  }
  for (const deck of DECKS) {
    const list = deckList(deck);
    assert.equal(list.length, 11, deck.id);
    const bosses = list.filter((id) => getCard(id).kind === 'boss');
    const spells = list.filter((id) => getCard(id).kind === 'spell');
    assert.equal(bosses.length, 6, deck.id);
    assert.equal(spells.length, 5, deck.id);
    for (const id of list) getCard(id); // throws if missing
  }
});

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

test('createGame deals hands and guarantees a boss in each opening hand', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const game = createGame({
      playerDeck: deckList(DECKS[0]),
      aiDeck: deckList(DECKS[1]),
      rng: seededRng(seed),
    });
    assert.equal(game.phase, 'setup');
    for (const side of [PLAYER, AI]) {
      const p = game.players[side];
      assert.equal(p.hand.length, 5);
      assert.equal(p.deck.length, 6);
      assert.ok(p.hand.some((c) => getCard(c.cardId).kind === 'boss'));
    }
    // uid uniqueness across both players
    const uids = [...game.players.player.deck, ...game.players.ai.deck].map((c) => c.uid);
    assert.equal(new Set(uids).size, uids.length);
  }
});

test('setup: choosing starters starts the battle and lets the first player draw', () => {
  let game = createGame({
    playerDeck: deckList(DECKS[0]),
    aiDeck: deckList(DECKS[1]),
    rng: seededRng(4),
  });
  const pBoss = game.players.player.hand.find((c) => getCard(c.cardId).kind === 'boss');
  const aBoss = game.players.ai.hand.find((c) => getCard(c.cardId).kind === 'boss');

  game = chooseStarter(game, PLAYER, pBoss.uid);
  assert.equal(game.phase, 'setup');
  assert.throws(() => chooseStarter(game, PLAYER, pBoss.uid));
  assert.equal(game.players.player.active.cardId, pBoss.cardId);

  game = chooseStarter(game, AI, aBoss.uid);
  assert.equal(game.phase, 'battle');
  assert.equal(game.activePlayer, PLAYER);
  assert.equal(game.turn, 1);
  assert.equal(game.players.player.hand.length, 5); // 5 - starter + turn draw
  assert.equal(game.players.ai.hand.length, 4);
});

test('setup rejects spells as starting boss and cards not in hand', () => {
  let game = createGame({
    playerDeck: deckList(DECKS[0]),
    aiDeck: deckList(DECKS[1]),
    rng: seededRng(2),
  });
  const player = game.players.player;
  const spell = player.hand.find((c) => getCard(c.cardId).kind === 'spell');
  if (spell) {
    assert.throws(() => chooseStarter(game, PLAYER, spell.uid), /boss/i);
  }
  assert.throws(() => chooseStarter(game, PLAYER, 99999), /hand/i);
});

// ---------------------------------------------------------------------------
// Basic actions
// ---------------------------------------------------------------------------

test('attach Might: once per turn, only to own bosses', () => {
  let s = makeState();
  s = attachMight(s, PLAYER, 1);
  assert.equal(s.players.player.active.might, 1);
  assert.throws(() => attachMight(s, PLAYER, 1), /once per turn/i);
  assert.throws(() => attachMight(makeState(), PLAYER, 2), /your bosses/i); // enemy boss
  assert.throws(() => attachMight(makeState(), AI, 2), /not your turn/i);
});

test('play boss: fills bench up to 3, then rejects', () => {
  let s = makeState({ playerHand: ['illidan', 'guldan', 'mannoroth', 'archimonde'] });
  s = playBoss(s, PLAYER, 30);
  assert.equal(s.players.player.bench.length, 1);
  assert.equal(s.players.player.hand.length, 3);
  s = playBoss(s, PLAYER, 31);
  s = playBoss(s, PLAYER, 32);
  assert.equal(s.players.player.bench.length, 3);
  assert.throws(() => playBoss(s, PLAYER, 33), /bench is full/i);
  assert.throws(() => playBoss(s, PLAYER, 30), /hand/i);
});

test('play boss into empty active slot', () => {
  let s = makeState({ playerActive: null, playerHand: ['illidan'] });
  s = playBoss(s, PLAYER, 30);
  assert.equal(s.players.player.active.cardId, 'illidan');
  assert.equal(s.players.player.active.might, 0);
});

// ---------------------------------------------------------------------------
// Combat
// ---------------------------------------------------------------------------

test('attack deals damage, ends the turn and switches player', () => {
  let s = makeState({ playerActive: 'ragnaros', aiActive: 'illidan', playerMight: 1 });
  s = attack(s, PLAYER, 0); // Sulfuras Smash: 30, no weakness (fire vs fel)
  assert.equal(s.players.ai.active.damage, 30);
  assert.equal(s.activePlayer, AI);
  assert.equal(s.turn, 3);
  assert.equal(s.players.ai.mightAttached, false);
});

test('attacks require enough Might and one attack per turn', () => {
  let s = makeState({ playerActive: 'ragnaros', playerMight: 0 });
  assert.throws(() => attack(s, PLAYER, 0), /Not enough Might/i);
  s = makeState({ playerActive: 'ragnaros', playerMight: 1 });
  assert.throws(() => attack(s, PLAYER, 1), /Not enough Might/i);
  s = makeState({ playerActive: 'ragnaros', playerMight: 3 });
  s = attack(s, PLAYER, 0);
  assert.equal(s.players.ai.active.damage, 30);
});

test('first player cannot attack on turn 1', () => {
  const s = makeState({ turn: 1, playerMight: 2 });
  assert.throws(() => attack(s, PLAYER, 0), /turn 1/i);
});

test('weakness doubles damage', () => {
  // fire > frost: Ragnaros (fire) vs Lich King (frost)
  let s = makeState({ playerActive: 'ragnaros', aiActive: 'lich-king', playerMight: 1 });
  s = attack(s, PLAYER, 0);
  assert.equal(s.players.ai.active.damage, 60);
  assert.ok(s.log.some((l) => /super effective/i.test(l.text)));
  assert.equal(s.lastHit.strong, true);
});

test('retreat costs 1 Might and switches with a benched boss', () => {
  let s = makeState({
    playerActive: 'ragnaros',
    playerMight: 2,
    playerBench: ['illidan'],
  });
  s = retreat(s, PLAYER, 10);
  assert.equal(s.players.player.active.cardId, 'illidan');
  assert.equal(s.players.player.bench[0].cardId, 'ragnaros');
  assert.equal(s.players.player.bench[0].might, 1);
  assert.equal(s.players.player.active.might, 0);
  assert.throws(() => retreat(s, PLAYER, s.players.player.bench[0].uid), /once per turn/i);
  const noMight = makeState({ playerBench: ['illidan'], playerMight: 0 });
  assert.throws(() => retreat(noMight, PLAYER, 10), /1 Might/i);
});

test('KO: active boss is discarded, promotion is requested, then turn ends', () => {
  let s = makeState({
    playerActive: 'ragnaros',
    playerMight: 2,
    aiActive: 'kelthuzad', // frost, 100 HP, weak to fire
    aiDamage: 40, // 60 HP left; Wrath = 60 * 2 = 120 -> KO
    aiBench: ['illidan', 'guldan'],
  });
  s = attack(s, PLAYER, 1);
  assert.equal(s.players.ai.active, null);
  assert.equal(s.players.ai.bench.length, 2);
  assert.equal(s.players.ai.discard.length, 1);
  assert.deepEqual(s.pending, { type: 'promotion', player: AI, thenEndTurn: true });
  assert.equal(s.activePlayer, PLAYER); // still player until promotion resolves
  // Cannot act while a prompt is pending
  assert.throws(() => endTurn(s, PLAYER), /prompt/i);

  s = promote(s, AI, s.players.ai.bench[0].uid);
  assert.equal(s.pending, null);
  assert.equal(s.players.ai.active.cardId, 'illidan');
  assert.equal(s.activePlayer, AI); // the attack ended the player's turn
  assert.equal(s.turn, 3);
});

test('KO of last boss ends the game', () => {
  let s = makeState({
    playerActive: 'ragnaros',
    playerMight: 1,
    aiActive: 'kelthuzad',
    aiDamage: 70, // 30 HP left, fire doubles 30 -> 60
  });
  s = attack(s, PLAYER, 0);
  assert.equal(s.winner, PLAYER);
  assert.equal(s.players.ai.active, null);
  assert.equal(s.pending, null);
  assert.throws(() => endTurn(s, PLAYER), /over/i);
});

// ---------------------------------------------------------------------------
// Spells
// ---------------------------------------------------------------------------

test('Healing Potion heals up to 40 and is capped at max HP', () => {
  let s = makeState({ playerDamage: 55, playerHand: ['potion'] });
  assert.throws(() => playSpell(s, PLAYER, 30), /choose one of your bosses/i);
  s = playSpell(s, PLAYER, 30, 1);
  assert.equal(s.players.player.active.damage, 15);
  assert.equal(s.players.player.spellPlayed, true);
  assert.equal(s.players.player.discard.length, 1);

  let s2 = makeState({ playerDamage: 10, playerHand: ['potion'] });
  s2 = playSpell(s2, PLAYER, 30, 1);
  assert.equal(s2.players.player.active.damage, 0);
  const full = makeState({ playerDamage: 0, playerHand: ['potion'] });
  assert.throws(() => playSpell(full, PLAYER, 30, 1), /full health/i);
});

test('one spell per turn', () => {
  let s = makeState({ playerDamage: 40, playerHand: ['potion', 'intellect'] });
  s = playSpell(s, PLAYER, 30, 1);
  assert.throws(() => playSpell(s, PLAYER, 31), /one spell per turn/i);
});

test('Arcane Intellect draws 2 cards', () => {
  let s = makeState({ playerHand: ['intellect'] });
  s.players.player.deck = [inst(90, 'guldan'), inst(91, 'illidan'), inst(92, 'potion')];
  s = playSpell(s, PLAYER, 30);
  assert.equal(s.players.player.hand.length, 2);
  assert.equal(s.players.player.deck.length, 1);
  assert.equal(s.players.player.hand[0].cardId, 'guldan');
});

test('Shadow Bolt deals 20 ignoring weakness and can KO an active boss', () => {
  // Ragnaros (fire) vs Lich King (frost): weakness does not apply to spells.
  let s = makeState({
    playerHand: ['shadowbolt'],
    aiActive: 'lich-king',
    aiBench: ['illidan'],
    aiDamage: 120, // 20 HP left
  });
  s = playSpell(s, PLAYER, 30, 2);
  assert.equal(s.players.ai.active, null);
  assert.equal(s.winner, null);
  assert.equal(s.pending.type, 'promotion');
  assert.equal(s.pending.thenEndTurn, false);

  // Without lethal, just 20 damage and no pending
  const t = makeState({ playerHand: ['shadowbolt'], aiActive: 'lich-king' });
  const t2 = playSpell(t, PLAYER, 30, 2);
  assert.equal(t2.players.ai.active.damage, 20);
  assert.equal(t2.pending, null);

  // Only targets enemy bosses
  assert.throws(
    () => playSpell(makeState({ playerHand: ['shadowbolt'] }), PLAYER, 30, 1),
    /opponent's bosses/i,
  );
});

test('Shadow Bolt KO on last boss wins the game', () => {
  let s = makeState({ playerHand: ['shadowbolt'], aiActive: 'lich-king', aiDamage: 130 });
  s = playSpell(s, PLAYER, 30, 2);
  assert.equal(s.winner, PLAYER);
  assert.equal(s.pending, null);
});

test('Bloodlust adds +20 to the next attack and stacks with weakness', () => {
  let s = makeState({
    playerHand: ['bloodlust'],
    playerActive: 'ragnaros',
    playerMight: 1,
    aiActive: 'lich-king',
  });
  s = playSpell(s, PLAYER, 30);
  assert.equal(s.players.player.bloodlust, true);
  s = attack(s, PLAYER, 0); // (30 + 20) * 2 = 100
  assert.equal(s.players.ai.active.damage, 100);
  assert.equal(s.players.player.bloodlust, false);
});

test('Shadowstep switches without paying a retreat cost', () => {
  let s = makeState({ playerHand: ['shadowstep'], playerBench: ['illidan'], playerMight: 0 });
  s = playSpell(s, PLAYER, 30, 10);
  assert.equal(s.players.player.active.cardId, 'illidan');
  assert.equal(s.players.player.bench[0].cardId, 'ragnaros');
  assert.equal(s.players.player.retreated, false);
  assert.equal(s.players.player.spellPlayed, true);

  const noBench = makeState({ playerHand: ['shadowstep'] });
  assert.throws(() => playSpell(noBench, PLAYER, 30, 10), /benched boss/i);
});

// ---------------------------------------------------------------------------
// Turn flow
// ---------------------------------------------------------------------------

test('ending turn draws a card and clears per-turn flags', () => {
  let s = makeState({ playerActive: 'ragnaros', aiActive: 'illidan' });
  s.players.player.mightAttached = true;
  s.players.ai.deck = [inst(80, 'guldan')];
  s = endTurn(s, PLAYER);
  assert.equal(s.activePlayer, AI);
  assert.equal(s.turn, 3);
  assert.equal(s.players.ai.hand.length, 1);
  assert.equal(s.players.ai.mightAttached, false);

  s = endTurn(s, AI);
  assert.equal(s.activePlayer, PLAYER);
  assert.equal(s.turn, 4);
  assert.equal(s.players.player.mightAttached, false);
});

test('drawing from an empty deck is harmless', () => {
  let s = makeState();
  s.players.ai.deck = [];
  s = endTurn(s, PLAYER);
  assert.equal(s.players.ai.hand.length, 0);
  assert.ok(s.log.some((l) => /deck is empty/i.test(l.text)));
});

// ---------------------------------------------------------------------------
// AI
// ---------------------------------------------------------------------------

test('AI chooses a starter and plays a full game against a simple player', () => {
  const rng = seededRng(7);
  let game = createGame({
    playerDeck: deckList(DECKS[0]),
    aiDeck: deckList(DECKS[2]),
    rng,
  });

  // Setup: player picks first boss in hand, AI picks via helper
  const pBoss = game.players.player.hand.find((c) => getCard(c.cardId).kind === 'boss');
  game = chooseStarter(game, PLAYER, pBoss.uid);
  game = chooseStarter(game, AI, chooseAiStarter(game));
  assert.equal(game.phase, 'battle');

  let guard = 0;
  while (!game.winner && guard < 600) {
    guard += 1;
    if (game.pending) {
      const side = game.pending.player;
      if (side === AI) {
        const action = nextAiAction(game);
        game = applyAction(game, action);
      } else {
        const uid = game.players.player.bench[0].uid;
        game = promote(game, PLAYER, uid);
      }
      continue;
    }
    if (game.activePlayer === AI) {
      const action = nextAiAction(game);
      assert.ok(action, 'AI should always have an action');
      const before = JSON.stringify(game);
      game = applyAction(game, action);
      assert.notEqual(JSON.stringify(game), before, 'AI action must change state');
      continue;
    }
    // Simple greedy player policy
    const me = game.players.player;
    const foe = game.players.ai;
    if (!me.active) {
      const boss = me.hand.find((c) => getCard(c.cardId).kind === 'boss');
      if (!boss) break;
      game = playBoss(game, PLAYER, boss.uid);
      continue;
    }
    if (!me.mightAttached) {
      game = attachMight(game, PLAYER, me.active.uid);
      continue;
    }
    const bossInHand = me.hand.find((c) => getCard(c.cardId).kind === 'boss');
    if (bossInHand && me.bench.length < 3) {
      game = playBoss(game, PLAYER, bossInHand.uid);
      continue;
    }
    const card = getCard(me.active.cardId);
    if (!me.attacked && !(game.turn === 1 && game.firstPlayer === PLAYER)) {
      const options = card.attacks
        .map((a, i) => ({ ...a, i }))
        .filter((a) => a.cost <= me.active.might);
      if (options.length) {
        const best = options.sort((a, b) => b.damage - a.damage)[0];
        game = attack(game, PLAYER, best.i);
        continue;
      }
    }
    game = endTurn(game, PLAYER);
  }

  assert.ok(game.winner, `game should finish (turn ${game.turn})`);
  assert.ok(guard < 600);
});

// ---------------------------------------------------------------------------
// applyAction router
// ---------------------------------------------------------------------------

test('applyAction routes every action type', () => {
  let s = makeState({ playerMight: 1, playerHand: ['illidan'] });
  s = applyAction(s, { type: 'attach', side: PLAYER, bossUid: 1 });
  assert.equal(s.players.player.active.might, 2);
  s = applyAction(s, { type: 'playBoss', side: PLAYER, uid: 30 });
  assert.equal(s.players.player.bench.length, 1);
  s = applyAction(s, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(s.players.ai.active.damage, 30);
  assert.throws(() => applyAction(s, { type: 'bogus', side: PLAYER }), /Unknown action/i);
});

// ---------------------------------------------------------------------------
// Every deck pairing completes
// ---------------------------------------------------------------------------

test('AI vs simple player finishes for every deck pairing', () => {
  for (let a = 0; a < DECKS.length; a += 1) {
    for (let b = 0; b < DECKS.length; b += 1) {
      let game = createGame({
        playerDeck: deckList(DECKS[a]),
        aiDeck: deckList(DECKS[b]),
        rng: seededRng(100 + a * 10 + b),
      });
      const pBoss = game.players.player.hand.find((c) => getCard(c.cardId).kind === 'boss');
      game = chooseStarter(game, PLAYER, pBoss.uid);
      game = chooseStarter(game, AI, chooseAiStarter(game));

      let guard = 0;
      while (!game.winner && guard < 800) {
        guard += 1;
        if (game.pending) {
          if (game.pending.player === AI) game = applyAction(game, nextAiAction(game));
          else game = promote(game, PLAYER, game.players.player.bench[0].uid);
          continue;
        }
        if (game.activePlayer === AI) {
          game = applyAction(game, nextAiAction(game));
          continue;
        }
        const me = game.players.player;
        if (!me.mightAttached) {
          game = attachMight(game, PLAYER, me.active.uid);
          continue;
        }
        const bossInHand = me.hand.find((c) => getCard(c.cardId).kind === 'boss');
        if (bossInHand && me.bench.length < 3) {
          game = playBoss(game, PLAYER, bossInHand.uid);
          continue;
        }
        const card = getCard(me.active.cardId);
        const options = card.attacks
          .map((atk, i) => ({ ...atk, i }))
          .filter((atk) => atk.cost <= me.active.might);
        if (!me.attacked && options.length && !(game.turn === 1 && game.firstPlayer === PLAYER)) {
          const best = options.sort((p, q) => q.damage - p.damage)[0];
          game = attack(game, PLAYER, best.i);
          continue;
        }
        game = endTurn(game, PLAYER);
      }
      assert.ok(game.winner, `deck pairing ${a} vs ${b} should finish`);
    }
  }
});
