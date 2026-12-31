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
import { getCard, BOSS_LIST, TYPES, TYPE_ORDER } from '../src/data/cards.js';
import { ARENAS, getArena, pickRandomArenaId } from '../src/data/arenas.js';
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
  assert.equal(BOSS_LIST.length, 1136);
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
    assert.ok(deck.terrain, `${deck.id} needs a terrain card`);
    assert.equal(getCard(deck.terrain).kind, 'terrain');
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

test('setup: starting bosses trigger their enter effects once both are placed', () => {
  // Player leads with Denathrius (Battlecry: 15 damage to enemy active) and
  // Onyxia's counterpart AI leads with Deathwing (Battlecry: 15 damage back).
  let game = createGame({
    playerDeck: ['denathrius', 'potion', 'potion', 'potion', 'onyxia'],
    aiDeck: ['deathwing', 'potion', 'potion', 'potion', 'illidan'],
    rng: seededRng(1),
  });
  const pBoss = game.players.player.hand.find((c) => c.cardId === 'denathrius');
  const aBoss = game.players.ai.hand.find((c) => c.cardId === 'deathwing');

  game = chooseStarter(game, PLAYER, pBoss.uid);
  // The first starter waits for both bosses to be on the field.
  assert.equal(game.players.ai.active, null);
  assert.equal(game.players.player.active.might, 0);
  assert.equal(game.players.player.active.damage, 0);

  game = chooseStarter(game, AI, aBoss.uid);
  assert.equal(game.phase, 'battle');
  assert.equal(game.players.ai.active.damage, 15); // Denathrius tried to hit on entry
  assert.equal(game.players.player.active.damage, 15); // Deathwing hits back
  assert.ok(game.log.filter((l) => /Battlecry/i.test(l.text)).length >= 2);

  // Summon also triggers for a starting boss (Onyxia summons a fire token).
  let summonGame = createGame({
    playerDeck: ['onyxia', 'potion', 'potion', 'potion', 'potion'],
    aiDeck: ['ragnaros', 'potion', 'potion', 'potion', 'potion'],
    rng: seededRng(1),
  });
  const oBoss = summonGame.players.player.hand.find((c) => c.cardId === 'onyxia');
  const rBoss = summonGame.players.ai.hand.find((c) => c.cardId === 'ragnaros');
  summonGame = chooseStarter(summonGame, PLAYER, oBoss.uid);
  assert.equal(summonGame.players.player.bench.length, 0);
  summonGame = chooseStarter(summonGame, AI, rBoss.uid);
  assert.equal(summonGame.players.player.bench.length, 1);
  assert.equal(summonGame.players.player.bench[0].cardId, 'token-fire');
  assert.ok(summonGame.log.some((l) => /summons Cinder Elemental/i.test(l.text)));

  // Illidan's Might battlecry on the starting boss applies too.
  let mightGame = createGame({
    playerDeck: ['illidan', 'potion', 'potion', 'potion', 'potion'],
    aiDeck: ['ragnaros', 'potion', 'potion', 'potion', 'potion'],
    rng: seededRng(1),
  });
  const iBoss = mightGame.players.player.hand.find((c) => c.cardId === 'illidan');
  const r2 = mightGame.players.ai.hand.find((c) => c.cardId === 'ragnaros');
  mightGame = chooseStarter(mightGame, PLAYER, iBoss.uid);
  mightGame = chooseStarter(mightGame, AI, r2.uid);
  assert.equal(mightGame.players.player.active.might, 1);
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
  let s = makeState({ playerActive: null, playerHand: ['onyxia'] });
  s = playBoss(s, PLAYER, 30);
  assert.equal(s.players.player.active.cardId, 'onyxia');
  assert.equal(s.players.player.active.might, 0);
});

// ---------------------------------------------------------------------------
// Combat
// ---------------------------------------------------------------------------

test('attack deals damage, ends the turn and switches player', () => {
  let s = makeState({ playerActive: 'ragnaros', aiActive: 'illidan', playerMight: 1 });
  s = attack(s, PLAYER, 0); // Sulfuras Smash: 30 + Ferocious 5 = 35, no weakness
  assert.equal(s.players.ai.active.damage, 35);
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
  assert.equal(s.players.ai.active.damage, 35);
});

test('first player cannot use a 1-Might attack on turn 1', () => {
  const s = makeState({ turn: 1, playerMight: 2 });
  assert.throws(() => attack(s, PLAYER, 0), /turn 1/i);
});

test('first player can use a 2+ Might attack on turn 1 if they can afford it', () => {
  // Ragnaros attack 2 (Wrath of Ragnaros) costs 2 Might and deals 60.
  const ready = makeState({ turn: 1, playerMight: 2 });
  const after = attack(ready, PLAYER, 1);
  assert.equal(after.players.ai.active.damage, 65);
  assert.equal(after.activePlayer, AI);
  // Without the 2 Might it is still rejected for lack of Might.
  const poor = makeState({ turn: 1, playerMight: 1 });
  assert.throws(() => attack(poor, PLAYER, 1), /enough Might/i);
});

test('weakness doubles damage', () => {
  // fire > frost: Ragnaros (fire) vs Lich King (frost)
  let s = makeState({ playerActive: 'ragnaros', aiActive: 'lich-king', playerMight: 1 });
  s = attack(s, PLAYER, 0);
  assert.equal(s.players.ai.active.damage, 70);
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
  // Ragnaros (fire) vs Jaina (frost): weakness does not apply to spells.
  let s = makeState({
    playerHand: ['shadowbolt'],
    aiActive: 'jaina',
    aiBench: ['illidan'],
    aiDamage: 110, // 20 HP left (Jaina has 130 HP)
  });
  s = playSpell(s, PLAYER, 30, 2);
  assert.equal(s.players.ai.active, null);
  assert.equal(s.winner, null);
  assert.equal(s.pending.type, 'promotion');
  assert.equal(s.pending.thenEndTurn, false);

  // Without lethal, just 20 damage and no pending
  const t = makeState({ playerHand: ['shadowbolt'], aiActive: 'jaina' });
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
  let s = makeState({ playerHand: ['shadowbolt'], aiActive: 'jaina', aiDamage: 120 });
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
  assert.equal(s.players.ai.active.damage, 110);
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
// New spells (Innervate, Frost Nova, Prayer of Healing)
// ---------------------------------------------------------------------------

test('Innervate attaches 2 Might to one of your bosses', () => {
  let s = makeState({
    playerHand: ['innervate'],
    playerActive: 'ragnaros',
    playerMight: 0,
    playerBench: ['illidan'],
  });
  s = playSpell(s, PLAYER, 30, 10); // target the benched boss
  assert.equal(s.players.player.bench[0].might, 2);
  assert.equal(s.players.player.active.might, 0);
  assert.equal(s.players.player.spellPlayed, true);
  assert.equal(s.players.player.discard.length, 1);
  assert.equal(s.players.player.hand.length, 0);

  // cannot target an enemy boss or leave the target empty
  assert.throws(
    () => playSpell(makeState({ playerHand: ['innervate'] }), PLAYER, 30, 2),
    /your bosses/i,
  );
  assert.throws(
    () => playSpell(makeState({ playerHand: ['innervate'] }), PLAYER, 30),
    /your bosses/i,
  );
});

test('Frost Nova deals 10 damage to every enemy boss and nothing to yours', () => {
  let s = makeState({
    playerHand: ['frostnova'],
    playerActive: 'ragnaros',
    aiActive: 'illidan',
    aiBench: ['guldan', 'kelthuzad'],
  });
  s = playSpell(s, PLAYER, 30);
  assert.equal(s.players.ai.active.damage, 10);
  assert.deepEqual(
    s.players.ai.bench.map((b) => b.damage),
    [10, 10],
  );
  assert.equal(s.players.player.active.damage, 0);
  assert.equal(s.players.player.spellPlayed, true);
  assert.equal(s.players.player.discard.length, 1);
  assert.equal(s.pending, null);
});

test('Frost Nova handles knockouts, promotion prompts and victory', () => {
  // active boss at 5 HP → dies, bench survives (10 damage) → promotion pending
  let s = makeState({
    playerHand: ['frostnova'],
    aiActive: 'illidan', // 120 HP
    aiDamage: 115,
    aiBench: ['guldan'], // 110 HP
  });
  s = playSpell(s, PLAYER, 30);
  assert.equal(s.players.ai.active, null);
  assert.equal(s.pending.type, 'promotion');
  assert.equal(s.pending.player, AI);
  assert.equal(s.pending.thenEndTurn, false);
  assert.equal(s.players.ai.bench[0].damage, 10);
  assert.equal(s.winner, null);

  // only a bench boss dies → active still damaged, no promotion prompt
  let b = makeState({
    playerHand: ['frostnova'],
    aiActive: 'illidan',
    aiBench: ['guldan'],
  });
  b.players.ai.bench[0].damage = 105; // 5 HP left
  b = playSpell(b, PLAYER, 30);
  assert.equal(b.players.ai.active.damage, 10);
  assert.equal(b.players.ai.bench.length, 0);
  assert.equal(b.pending, null);

  // active and last bench boss both die → win, no pending prompt left behind
  let w = makeState({
    playerHand: ['frostnova'],
    aiActive: 'illidan',
    aiDamage: 115,
    aiBench: ['guldan'],
  });
  w.players.ai.bench[0].damage = 105;
  w = playSpell(w, PLAYER, 30);
  assert.equal(w.winner, PLAYER);
  assert.equal(w.pending, null);
  assert.equal(w.players.ai.active, null);
  assert.equal(w.players.ai.bench.length, 0);
});

test('Prayer of Healing restores 25 HP to every friendly boss (capped)', () => {
  let s = makeState({
    playerHand: ['prayer'],
    playerActive: 'ragnaros',
    playerDamage: 40,
    playerBench: ['illidan', 'guldan'],
  });
  s.players.player.bench[0].damage = 10; // only 10 to heal
  s.players.player.bench[1].damage = 0; // already full
  s = playSpell(s, PLAYER, 30);
  assert.equal(s.players.player.active.damage, 15);
  assert.equal(s.players.player.bench[0].damage, 0);
  assert.equal(s.players.player.bench[1].damage, 0);
  assert.equal(s.players.ai.active.damage, 0); // enemies are not healed
  assert.equal(s.players.player.spellPlayed, true);

  // if everyone is already at full HP the spell is not wasted
  const full = makeState({ playerHand: ['prayer'], playerDamage: 0 });
  assert.throws(() => playSpell(full, PLAYER, 30), /full health/i);
});

// ---------------------------------------------------------------------------
// More spells (Rallying Cry, Disarm, Cleave, Drain Life, Sprint, Resurrection)
// ---------------------------------------------------------------------------

test('Sprint draws 3 cards', () => {
  let s = makeState({ playerHand: ['sprint'] });
  s.players.player.deck = [
    inst(90, 'guldan'),
    inst(91, 'illidan'),
    inst(92, 'potion'),
    inst(93, 'ragnaros'),
  ];
  s = playSpell(s, PLAYER, 30);
  assert.equal(s.players.player.hand.length, 3);
  assert.equal(s.players.player.deck.length, 1);
  assert.deepEqual(
    s.players.player.hand.map((c) => c.cardId),
    ['guldan', 'illidan', 'potion'],
  );
  assert.equal(s.players.player.spellPlayed, true);
});

test('Rallying Cry attaches 1 Might to every friendly boss', () => {
  let s = makeState({
    playerHand: ['rally'],
    playerMight: 1,
    playerBench: ['illidan', 'guldan'],
  });
  s.players.player.bench[0].might = 2;
  s = playSpell(s, PLAYER, 30);
  assert.equal(s.players.player.active.might, 2);
  assert.deepEqual(
    s.players.player.bench.map((b) => b.might),
    [3, 1],
  );
  assert.equal(s.players.ai.active.might, 0);
  assert.equal(s.players.player.spellPlayed, true);
  assert.equal(s.players.player.discard.length, 1);
});

test('Disarm removes up to 2 Might from one enemy boss', () => {
  let s = makeState({ playerHand: ['disarm'], aiMight: 3, aiBench: ['guldan'] });
  s.players.ai.bench[0].might = 1;
  s = playSpell(s, PLAYER, 30, 2);
  assert.equal(s.players.ai.active.might, 1);
  assert.equal(s.players.ai.bench[0].might, 1); // untouched
  assert.equal(s.players.player.spellPlayed, true);

  // never removes more than the target has
  let t = makeState({ playerHand: ['disarm'], aiMight: 1 });
  t = playSpell(t, PLAYER, 30, 2);
  assert.equal(t.players.ai.active.might, 0);

  // cannot target a boss with no Might, your own boss, or no target
  assert.throws(
    () => playSpell(makeState({ playerHand: ['disarm'], aiMight: 0 }), PLAYER, 30, 2),
    /no Might/i,
  );
  assert.throws(
    () => playSpell(makeState({ playerHand: ['disarm'], playerMight: 2 }), PLAYER, 30, 1),
    /opponent's bosses/i,
  );
  assert.throws(
    () => playSpell(makeState({ playerHand: ['disarm'], aiMight: 2 }), PLAYER, 30),
    /opponent's bosses/i,
  );
});

test('Cleave deals 20 to the enemy active boss and 10 to their bench', () => {
  let s = makeState({
    playerHand: ['cleave'],
    aiActive: 'illidan',
    aiBench: ['guldan', 'kelthuzad'],
  });
  s = playSpell(s, PLAYER, 30);
  assert.equal(s.players.ai.active.damage, 20);
  assert.deepEqual(
    s.players.ai.bench.map((b) => b.damage),
    [10, 10],
  );
  assert.equal(s.players.player.active.damage, 0);
  assert.equal(s.players.player.spellPlayed, true);
  assert.equal(s.pending, null);
});

test('Cleave handles knockouts, promotions and victory', () => {
  // active at 20 HP falls, bench survives with 10 damage → promotion pending
  let s = makeState({
    playerHand: ['cleave'],
    aiActive: 'illidan', // 120 HP
    aiDamage: 100,
    aiBench: ['guldan'], // 110 HP
  });
  s = playSpell(s, PLAYER, 30);
  assert.equal(s.players.ai.active, null);
  assert.equal(s.pending.type, 'promotion');
  assert.equal(s.pending.player, AI);
  assert.equal(s.players.ai.bench[0].damage, 10);
  assert.equal(s.winner, null);

  // bench boss at 10 HP falls while active takes 20
  let b = makeState({
    playerHand: ['cleave'],
    aiActive: 'illidan',
    aiBench: ['guldan'],
  });
  b.players.ai.bench[0].damage = 100;
  b = playSpell(b, PLAYER, 30);
  assert.equal(b.players.ai.active.damage, 20);
  assert.equal(b.players.ai.bench.length, 0);
  assert.equal(b.pending, null);

  // active and last bench boss both fall → win, no pending left behind
  let w = makeState({
    playerHand: ['cleave'],
    aiActive: 'illidan',
    aiDamage: 100,
    aiBench: ['guldan'],
  });
  w.players.ai.bench[0].damage = 100;
  w = playSpell(w, PLAYER, 30);
  assert.equal(w.winner, PLAYER);
  assert.equal(w.pending, null);
  assert.equal(w.players.ai.active, null);
  assert.equal(w.players.ai.bench.length, 0);
});

test('Drain Life deals 20 damage and heals your active boss for 20', () => {
  let s = makeState({ playerHand: ['drain'], playerDamage: 50, aiActive: 'illidan' });
  s = playSpell(s, PLAYER, 30, 2);
  assert.equal(s.players.ai.active.damage, 20);
  assert.equal(s.players.player.active.damage, 30);
  assert.equal(s.players.player.spellPlayed, true);

  // healing is capped at the active boss's missing HP
  let capped = makeState({ playerHand: ['drain'], playerDamage: 10, aiActive: 'illidan' });
  capped = playSpell(capped, PLAYER, 30, 2);
  assert.equal(capped.players.player.active.damage, 0);

  // healing still resolves when the target is knocked out (promotion pending)
  let ko = makeState({
    playerHand: ['drain'],
    playerDamage: 30,
    aiActive: 'illidan',
    aiDamage: 110,
    aiBench: ['guldan'],
  });
  ko = playSpell(ko, PLAYER, 30, 2);
  assert.equal(ko.players.ai.active, null);
  assert.equal(ko.pending.type, 'promotion');
  assert.equal(ko.players.player.active.damage, 10);

  // enemy-only target
  assert.throws(
    () => playSpell(makeState({ playerHand: ['drain'] }), PLAYER, 30, 1),
    /opponent's bosses/i,
  );
});

test('Resurrection returns the last boss in your discard pile to your hand', () => {
  let s = makeState({ playerHand: ['revive'] });
  s.players.player.discard = [
    { uid: 50, cardId: 'potion' },
    { uid: 51, cardId: 'guldan' },
    { uid: 52, cardId: 'potion' },
    { uid: 53, cardId: 'illidan' },
  ];
  s = playSpell(s, PLAYER, 30);
  assert.equal(s.players.player.hand.length, 1);
  assert.deepEqual(s.players.player.hand[0], { uid: 53, cardId: 'illidan' });
  assert.equal(s.players.player.discard.length, 4); // 3 old cards + the cast spell
  assert.ok(!s.players.player.discard.some((c) => c.uid === 53));

  // no boss in discard → cannot cast
  const none = makeState({ playerHand: ['revive'] });
  none.players.player.discard = [{ uid: 50, cardId: 'potion' }];
  assert.throws(() => playSpell(none, PLAYER, 30), /no boss/i);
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

test('AI casts Frost Nova to finish off a wounded enemy boss', () => {
  const s = makeState({
    playerActive: 'illidan',
    aiActive: 'ragnaros',
    activePlayer: AI,
    turn: 2,
  });
  s.players.player.active.damage = 115; // 5 HP left; Frost Nova deals 10
  s.players.player.bench = []; // last boss → Frost Nova wins outright
  s.players.ai.mightAttached = true;
  s.players.ai.hand = [inst(99, 'frostnova')];

  const action = nextAiAction(s);
  assert.deepEqual(action, { type: 'spell', side: AI, uid: 99 });
  const next = applyAction(s, action);
  assert.equal(next.winner, AI);
  assert.equal(next.pending, null);
});

test('AI casts Innervate to unlock a stronger attack', () => {
  const s = makeState({
    aiActive: 'ragnaros', // attacks: 30 @ 1 Might, 60 @ 2 Might
    playerActive: 'illidan',
    activePlayer: AI,
    aiMight: 1,
    turn: 2,
  });
  s.players.ai.mightAttached = true;
  s.players.ai.hand = [inst(99, 'innervate')];

  const action = nextAiAction(s);
  assert.deepEqual(action, { type: 'spell', side: AI, uid: 99, targetUid: 2 });
  const next = applyAction(s, action);
  assert.equal(next.players.ai.active.might, 3);
  assert.equal(next.players.ai.spellPlayed, true);

  // after Innervate the AI should swing with the strongest attack (index 1)
  const followUp = nextAiAction(next);
  assert.equal(followUp.type, 'attack');
  assert.equal(followUp.attackIndex, 1);
});

test('AI casts Prayer of Healing when multiple bosses are hurt', () => {
  const s = makeState({
    aiActive: 'ragnaros',
    playerActive: 'illidan',
    activePlayer: AI,
    aiMight: 1,
    turn: 2,
  });
  s.players.ai.active.damage = 25;
  s.players.ai.mightAttached = true;
  s.players.ai.bench = [
    { ...inst(20, 'guldan'), damage: 20 },
    { ...inst(21, 'kelthuzad'), damage: 20 },
  ];
  s.players.ai.hand = [inst(99, 'prayer')];

  const action = nextAiAction(s);
  assert.deepEqual(action, { type: 'spell', side: AI, uid: 99 });
  const next = applyAction(s, action);
  assert.equal(next.players.ai.active.damage, 0); // 25 healed
  assert.equal(next.players.ai.bench[0].damage, 0); // 20 of 25 healed
  assert.equal(next.players.ai.bench[1].damage, 0);
});

test('AI casts Cleave when it can knock out a benched enemy boss', () => {
  const s = makeState({
    playerActive: 'illidan',
    aiActive: 'ragnaros',
    activePlayer: AI,
    turn: 2,
  });
  s.players.ai.mightAttached = true;
  s.players.player.bench = [{ ...inst(20, 'guldan'), damage: 100 }]; // 10 HP left
  s.players.ai.hand = [inst(99, 'cleave')];

  const action = nextAiAction(s);
  assert.deepEqual(action, { type: 'spell', side: AI, uid: 99 });
  const next = applyAction(s, action);
  assert.equal(next.players.player.active.damage, 20);
  assert.equal(next.players.player.bench.length, 0);
});

test('AI casts Disarm on an enemy boss with threatening Might', () => {
  const s = makeState({
    playerActive: 'illidan', // attacks 30 @ 1 Might, 60 @ 2 Might
    aiActive: 'ragnaros',
    playerMight: 3,
    activePlayer: AI,
    turn: 2,
  });
  s.players.ai.mightAttached = true;
  s.players.ai.hand = [inst(99, 'disarm')];

  const action = nextAiAction(s);
  assert.deepEqual(action, { type: 'spell', side: AI, uid: 99, targetUid: 1 });
  const next = applyAction(s, action);
  assert.equal(next.players.player.active.might, 1);
  assert.equal(next.players.ai.spellPlayed, true);
});

test('AI casts Rallying Cry to unlock a stronger attack', () => {
  const s = makeState({
    aiActive: 'ragnaros', // attacks 30 @ 1 Might, 60 @ 2 Might
    playerActive: 'illidan',
    activePlayer: AI,
    aiMight: 1,
    turn: 2,
  });
  s.players.ai.mightAttached = true;
  s.players.ai.hand = [inst(99, 'rally')];

  const action = nextAiAction(s);
  assert.deepEqual(action, { type: 'spell', side: AI, uid: 99 });
  const next = applyAction(s, action);
  assert.equal(next.players.ai.active.might, 2);
  assert.equal(next.players.ai.spellPlayed, true);

  const followUp = nextAiAction(next);
  assert.equal(followUp.type, 'attack');
  assert.equal(followUp.attackIndex, 1);
});

test('AI casts Resurrection when out of bosses in hand', () => {
  const s = makeState({
    aiActive: 'ragnaros',
    playerActive: 'illidan',
    activePlayer: AI,
    aiMight: 1,
    turn: 2,
  });
  s.players.ai.mightAttached = true;
  s.players.ai.discard = [{ uid: 77, cardId: 'guldan' }];
  s.players.ai.hand = [inst(99, 'revive')];

  const action = nextAiAction(s);
  assert.deepEqual(action, { type: 'spell', side: AI, uid: 99 });
  const next = applyAction(s, action);
  assert.equal(next.players.ai.hand.length, 1);
  assert.equal(next.players.ai.hand[0].cardId, 'guldan');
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
  assert.equal(s.players.ai.active.damage, 35);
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


// ---------------------------------------------------------------------------
// Battle Arenas (location modifiers)
// ---------------------------------------------------------------------------

test('battle arena catalog covers every type with valid definitions', () => {
  assert.equal(ARENAS.length, 24);
  assert.equal(new Set(ARENAS.map((a) => a.id)).size, 24);
  for (const type of TYPE_ORDER) {
    assert.ok(ARENAS.filter((a) => a.type === type).length >= 2, type);
  }
  for (const arena of ARENAS) {
    assert.ok(arena.name && arena.raid && arena.expansion && arena.text && arena.flavor, arena.id);
    assert.ok(TYPES[arena.type], arena.id);
    assert.ok(
    ['damage', 'mightStart', 'healStart', 'mightOnPlay', 'keywordDamage'].includes(arena.effect),
    arena.id,
  );
    assert.ok(arena.amount > 0, arena.id);
    assert.equal(getArena(arena.id), arena);
  }
  assert.equal(getArena('nope'), null);
  const seen = new Set();
  const rng = seededRng(7);
  for (let i = 0; i < 250; i += 1) seen.add(pickRandomArenaId(rng));
  assert.equal(seen.size, ARENAS.length);
  assert.equal(pickRandomArenaId(() => 0), ARENAS[0].id);
  assert.equal(pickRandomArenaId(() => 0.999999), ARENAS[ARENAS.length - 1].id);
});

test('createGame attaches each deck\'s terrain card', () => {
  const withTerrains = createGame({
    playerDeck: deckList(DECKS[0]),
    aiDeck: deckList(DECKS[1]),
    terrainIds: { player: 'molten-core', ai: 'the-nexus' },
    rng: seededRng(3),
  });
  assert.equal(withTerrains.terrain.player.id, 'molten-core');
  assert.equal(withTerrains.terrain.player.effect, 'damage');
  assert.equal(withTerrains.terrain.ai.id, 'the-nexus');
  assert.equal(withTerrains.terrain.ai.effect, 'healStart');
  const none = createGame({
    playerDeck: deckList(DECKS[0]),
    aiDeck: deckList(DECKS[1]),
    rng: seededRng(3),
  });
  assert.equal(none.terrain.player, null);
  assert.equal(none.terrain.ai, null);
  const unknown = createGame({
    playerDeck: deckList(DECKS[0]),
    aiDeck: deckList(DECKS[1]),
    terrainIds: { player: 'nope', ai: 'nope' },
    rng: seededRng(3),
  });
  assert.equal(unknown.terrain.player, null);
  assert.equal(unknown.terrain.ai, null);
});

test('Terrain damage bonus applies by type, for both sides, and stacks with weakness', () => {
  let s = makeState({ playerActive: 'ragnaros', aiActive: 'illidan', playerMight: 1 });
  s.terrain = { player: getArena('molten-core'), ai: null }; // Fire attacks +10 globally; Ragnaros Ferocious +5
  s = attack(s, PLAYER, 0); // 30 + 10 + 5 = 45 vs fel (no weakness)
  assert.equal(s.players.ai.active.damage, 45);

  let w = makeState({ playerActive: 'ragnaros', aiActive: 'lich-king', playerMight: 1 });
  w.terrain = { player: getArena('molten-core'), ai: null };
  w = attack(w, PLAYER, 0); // (30 + 10 + 5) * 2 = 90
  assert.equal(w.players.ai.active.damage, 90);

  let nonFire = makeState({ playerActive: 'illidan', aiActive: 'ragnaros', playerMight: 1 });
  nonFire.terrain = { player: getArena('molten-core'), ai: null };
  nonFire = attack(nonFire, PLAYER, 0); // Illidan is fel: no terrain bonus, but Ferocious +5
  assert.equal(nonFire.players.ai.active.damage, 35);

  // The opponent's terrain card also applies (both terrains are active globally)
  let both = makeState({ playerActive: 'ragnaros', aiActive: 'lich-king', playerMight: 1 });
  both.terrain = { player: getArena('molten-core'), ai: getArena('icecrown-citadel') };
  both = attack(both, PLAYER, 0); // Ragnaros fire: 30 + 10 + 5; vs Lich King frost: *2
  assert.equal(both.players.ai.active.damage, 90);
});

test('Terrain might-on-play grants Might to matching bosses', () => {
  let s = makeState({ playerActive: 'ragnaros', playerHand: ['garr'] });
  s.terrain = { player: getArena('siege-of-orgrimmar'), ai: null }; // Physical +1 Might on enter
  s = playBoss(s, PLAYER, 30);
  assert.equal(s.players.player.bench[0].cardId, 'garr');
  assert.equal(s.players.player.bench[0].might, 1);

  // non-matching type gets no bonus
  const other = makeState({ playerActive: 'ragnaros', playerHand: ['guldan'] });
  other.terrain = { player: getArena('siege-of-orgrimmar'), ai: null };
  const t = playBoss(other, PLAYER, 30);
  assert.equal(t.players.player.bench[0].might, 0);

  // choosing a starting boss also counts as entering play
  let setup = makeState({ playerActive: null, aiActive: null, playerHand: ['cenarius'] });
  setup.phase = 'setup';
  setup.terrain = { player: getArena('amirdrassil'), ai: null }; // Nature +1 Might on enter
  setup = chooseStarter(setup, PLAYER, 30);
  assert.equal(setup.players.player.active.cardId, 'cenarius');
  assert.equal(setup.players.player.active.might, 1);
});

test('Terrain start-of-turn effects trigger for the active matching boss', () => {
  // Firelands: active Fire boss gains +1 Might at start of its controller's turn
  let s = makeState({ playerActive: 'ragnaros', playerMight: 0, activePlayer: AI });
  s.terrain = { player: getArena('firelands'), ai: null };
  s = endTurn(s, AI); // begin PLAYER's turn
  assert.equal(s.activePlayer, PLAYER);
  assert.equal(s.players.player.active.might, 1);

  // non-matching active boss gets nothing
  let s2 = makeState({ playerActive: 'illidan', playerMight: 0, activePlayer: AI });
  s2.terrain = { player: getArena('firelands'), ai: null };
  s2 = endTurn(s2, AI);
  assert.equal(s2.players.player.active.might, 0);

  // The Nexus: active Frost boss heals 10 HP at start of turn
  let h = makeState({ playerActive: 'lich-king', playerDamage: 30, activePlayer: AI });
  h.terrain = { player: getArena('the-nexus'), ai: null };
  h = endTurn(h, AI);
  assert.equal(h.players.player.active.damage, 20);

  // heal is capped at missing HP
  let capped = makeState({ playerActive: 'lich-king', playerDamage: 5, activePlayer: AI });
  capped.terrain = { player: getArena('the-nexus'), ai: null };
  capped = endTurn(capped, AI);
  assert.equal(capped.players.player.active.damage, 0);

  // non-matching active boss does not heal
  let n = makeState({ playerActive: 'ragnaros', playerDamage: 30, activePlayer: AI });
  n.terrain = { player: getArena('the-nexus'), ai: null };
  n = endTurn(n, AI);
  assert.equal(n.players.player.active.damage, 30);
});
