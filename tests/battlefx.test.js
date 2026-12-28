import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getCard } from '../src/data/cards.js';
import { PLAYER, AI, applyAction, maxHp } from '../src/game/engine.js';
import { diffBattleFx } from '../src/game/battleFx.js';
import { swapPvpSides } from '../src/game/pvp.js';

function boss(uid, cardId, extra = {}) {
  return { uid, cardId, damage: 0, might: 0, ...extra };
}

function makeState({
  turn = 2,
  activePlayer = PLAYER,
  playerActive = boss(1, 'ragnaros', { might: 5 }),
  aiActive = boss(2, 'illidan', { damage: 0 }),
  playerBench = [],
  aiBench = [],
  phase = 'battle',
  winner = null,
  fx = [],
  fxSeq = 0,
} = {}) {
  return {
    phase,
    turn,
    activePlayer,
    firstPlayer: PLAYER,
    winner,
    pending: null,
    lastHit: null,
    hitSeq: 0,
    logSeq: 0,
    log: [],
    fxSeq,
    fx,
    players: {
      player: {
        hand: [],
        deck: [],
        discard: [],
        active: playerActive,
        bench: playerBench,
        mightAttached: false,
        attacked: false,
        spellPlayed: false,
        retreated: false,
        bloodlust: false,
        leaderUsed: false,
      },
      ai: {
        hand: [],
        deck: [],
        discard: [],
        active: aiActive,
        bench: aiBench,
        mightAttached: false,
        attacked: false,
        spellPlayed: false,
        retreated: false,
        bloodlust: false,
        leaderUsed: false,
      },
    },
  };
}

test('diffBattleFx reports damage, heals, Might changes, statuses, deploys and turns', () => {
  const prev = makeState({
    playerActive: boss(1, 'ragnaros', { damage: 30, might: 1 }),
    aiActive: boss(2, 'illidan', { damage: 0, might: 1 }),
  });
  const next = makeState({
    turn: 3,
    activePlayer: AI,
    playerActive: boss(1, 'ragnaros', { damage: 0, might: 3, silenced: true }),
    aiActive: boss(2, 'illidan', { damage: 20, might: 0, shieldBroken: true }),
    playerBench: [boss(3, 'onyxia')],
  });

  const events = diffBattleFx(prev, next);
  const byType = (type) => events.filter((ev) => ev.type === type);

  assert.deepEqual(
    byType('heal').map((ev) => [ev.side, ev.uid, ev.amount]),
    [[PLAYER, 1, 30]],
  );
  assert.deepEqual(
    byType('damage').map((ev) => [ev.side, ev.uid, ev.amount]),
    [[AI, 2, 20]],
  );
  assert.deepEqual(
    byType('buff').map((ev) => [ev.side, ev.uid, ev.amount]),
    [[PLAYER, 1, 2]],
  );
  assert.deepEqual(
    byType('debuff').map((ev) => [ev.side, ev.uid, ev.amount]),
    [[AI, 2, 1]],
  );
  assert.deepEqual(
    byType('status').map((ev) => ev.text),
    ['Silenced', 'Shield broken'],
  );
  assert.equal(byType('deploy').length, 1);
  assert.equal(byType('deploy')[0].uid, 3);
  assert.deepEqual(
    byType('turn').map((ev) => [ev.side, ev.turn]),
    [[AI, 3]],
  );
});

test('engine attacks emit ability, damage and KO effects that diff into a KO callout', () => {
  const card = getCard('ragnaros');
  const attack = card.attacks[0];
  const enemyMax = maxHp(boss(2, 'illidan'));
  const prev = makeState({
    playerActive: boss(1, 'ragnaros', { might: attack.cost }),
    aiActive: boss(2, 'illidan', { damage: enemyMax - 1 }),
  });

  // Give the attack enough damage to guarantee a knockout.
  const next = applyAction(prev, { type: 'attack', side: PLAYER, attackIndex: 0 });
  const events = diffBattleFx(prev, next);

  assert.ok(next.fx.some((ev) => ev.type === 'ability' && ev.variant === 'attack'));
  assert.ok(next.fx.some((ev) => ev.type === 'damage' && ev.uid === 2));
  assert.ok(next.fx.some((ev) => ev.type === 'ko' && ev.uid === 2 && ev.name));
  const ko = events.find((ev) => ev.type === 'ko');
  assert.ok(ko);
  assert.equal(ko.uid, 2);
  assert.ok(ko.damageAmount >= 1);
  // KO events are not duplicated by the removed-unit diff fallback.
  assert.equal(events.filter((ev) => ev.type === 'ko').length, 1);
});

test('swapPvpSides swaps fx event sides for the guest view', () => {
  const state = makeState({
    fxSeq: 2,
    fx: [
      { id: 1, type: 'damage', side: PLAYER, uid: 2, amount: 20, strong: false },
      { id: 2, type: 'ko', side: AI, uid: 2, cardId: 'illidan', name: 'Illidan' },
    ],
  });
  const swapped = swapPvpSides(state);
  assert.deepEqual(
    swapped.fx.map((ev) => ev.side),
    [AI, PLAYER],
  );
});
