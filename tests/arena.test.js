import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ARENA_ENTRY_COST,
  ARENA_BOSS_PICKS,
  ARENA_SPELL_PICKS,
  ARENA_TERRAIN_PICKS,
  ARENA_DECK_SIZE,
  ARENA_MAX_WINS,
  ARENA_MAX_LOSSES,
  ARENA_REWARDS,
  arenaPayout,
  arenaStageFor,
  pickDraftOptions,
  startArenaDraft,
  chooseDraftCard,
  draftToBattleDeck,
  recordArenaBattle,
} from '../src/game/arena.js';
import {
  SPEED_OPTIONS,
  normalizeSpeed,
  nextSpeed,
  aiActionDelay,
} from '../src/game/speed.js';
import {
  encodeDeckCode,
  decodeDeckCode,
  createStarterProfile,
  starterCollection,
  STARTING_COINS,
} from '../src/game/collection.js';
import { BOSS_IDS, SPELL_IDS, TERRAIN_IDS, getCard } from '../src/data/cards.js';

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

test('arena stage progression: 6 boss picks, 5 spell picks, 1 terrain pick, then ready', () => {
  assert.equal(ARENA_DECK_SIZE, 12);
  assert.equal(ARENA_TERRAIN_PICKS, 1);
  assert.equal(arenaStageFor(0), 'boss');
  assert.equal(arenaStageFor(ARENA_BOSS_PICKS - 1), 'boss');
  assert.equal(arenaStageFor(ARENA_BOSS_PICKS), 'spell');
  assert.equal(arenaStageFor(ARENA_BOSS_PICKS + ARENA_SPELL_PICKS - 1), 'spell');
  assert.equal(arenaStageFor(ARENA_BOSS_PICKS + ARENA_SPELL_PICKS), 'terrain');
  assert.equal(arenaStageFor(ARENA_DECK_SIZE - 1), 'terrain');
  assert.equal(arenaStageFor(ARENA_DECK_SIZE), 'ready');
});

test('arena draft offers 3 distinct cards and never a third copy', () => {
  const options = pickDraftOptions(BOSS_IDS, [], 3, seededRng(5));
  assert.equal(options.length, 3);
  assert.equal(new Set(options).size, 3);
  for (const id of options) assert.ok(BOSS_IDS.includes(id));

  // With two copies of every boss except one, the draft pool only offers that one.
  const twoCopies = [...BOSS_IDS.slice(0, -1), ...BOSS_IDS.slice(0, -1)];
  const only = pickDraftOptions(BOSS_IDS, twoCopies, 3, seededRng(5));
  assert.deepEqual(only, [BOSS_IDS[BOSS_IDS.length - 1]]);
});

test('arena draft pays the entry fee and cannot start without enough coins', () => {
  const profile = createStarterProfile();
  const { profile: next, run } = startArenaDraft(profile, seededRng(3));
  assert.equal(next.coins, profile.coins - ARENA_ENTRY_COST);
  assert.equal(profile.coins, STARTING_COINS); // original profile untouched
  assert.equal(run.picks.length, 0);
  assert.equal(run.options.length, 3);
  assert.equal(run.wins, 0);
  assert.equal(run.losses, 0);
  assert.equal(run.finished, false);

  const broke = { ...createStarterProfile(), coins: ARENA_ENTRY_COST - 1 };
  assert.throws(() => startArenaDraft(broke), /need 100 coins/i);
});

test('arena draft completes with 6 bosses, 5 spells and 1 terrain and builds a battle deck', () => {
  let run = startArenaDraft(createStarterProfile(), seededRng(11)).run;
  let rng = seededRng(99);
  while (arenaStageFor(run.picks.length) !== 'ready') {
    const stage = arenaStageFor(run.picks.length);
    assert.equal(run.options.length, 3);
    assert.equal(new Set(run.options).size, 3);
    const option = run.options[0];
    const expectedKind = stage === 'boss' ? 'boss' : stage === 'spell' ? 'spell' : 'terrain';
    assert.equal(getCard(option).kind, expectedKind);
    if (stage === 'terrain') assert.ok(TERRAIN_IDS.includes(option));
    run = chooseDraftCard(run, option, rng);
  }
  assert.equal(run.picks.length, ARENA_DECK_SIZE);
  assert.equal(run.options.length, 0);

  const bosses = run.picks.filter((id) => getCard(id).kind === 'boss');
  const spells = run.picks.filter((id) => getCard(id).kind === 'spell');
  const terrains = run.picks.filter((id) => getCard(id).kind === 'terrain');
  assert.equal(bosses.length, ARENA_BOSS_PICKS);
  assert.equal(spells.length, ARENA_SPELL_PICKS);
  assert.equal(terrains.length, ARENA_TERRAIN_PICKS);

  const deck = draftToBattleDeck(run.picks);
  assert.equal(deck.bosses.length, 6);
  assert.equal(deck.spells.length, 5);
  assert.equal(deck.terrain, terrains[0]);
  assert.deepEqual(deck.bosses, bosses);
  assert.deepEqual(deck.spells, spells);

  // cannot draft after the deck is complete, nor choose unoffered cards
  assert.throws(() => chooseDraftCard(run, SPELL_IDS[0], rng), /already complete/i);
  const fresh = startArenaDraft(createStarterProfile(), seededRng(1)).run;
  assert.throws(() => chooseDraftCard(fresh, SPELL_IDS[0], rng), /not in the current draft options/i);
});

test('arena run ends at 3 wins or 2 losses and pays out by win total', () => {
  let run = { picks: [], options: [], wins: 0, losses: 0, finished: false, payout: 0 };

  run = recordArenaBattle(run, true);
  assert.deepEqual([run.wins, run.losses, run.finished, run.payout], [1, 0, false, 0]);
  run = recordArenaBattle(run, true);
  run = recordArenaBattle(run, true);
  assert.deepEqual([run.wins, run.losses, run.finished, run.payout], [3, 0, true, ARENA_REWARDS[3]]);
  assert.equal(recordArenaBattle(run, false), run); // finished runs are locked

  let losing = { picks: [], options: [], wins: 0, losses: 0, finished: false, payout: 0 };
  losing = recordArenaBattle(losing, false);
  assert.deepEqual([losing.wins, losing.losses, losing.finished, losing.payout], [0, 1, false, 0]);
  losing = recordArenaBattle(losing, false);
  assert.deepEqual([losing.wins, losing.losses, losing.finished, losing.payout], [0, 2, true, ARENA_REWARDS[0]]);

  let mixed = { picks: [], options: [], wins: 0, losses: 0, finished: false, payout: 0 };
  mixed = recordArenaBattle(mixed, true);
  mixed = recordArenaBattle(mixed, false);
  mixed = recordArenaBattle(mixed, true);
  assert.equal(mixed.finished, false);
  mixed = recordArenaBattle(mixed, false); // 2-2 → finishes with 2 wins
  assert.deepEqual([mixed.wins, mixed.losses, mixed.finished, mixed.payout], [2, 2, true, ARENA_REWARDS[2]]);

  assert.equal(arenaPayout(0), ARENA_REWARDS[0]);
  assert.equal(arenaPayout(1), ARENA_REWARDS[1]);
  assert.equal(arenaPayout(2), ARENA_REWARDS[2]);
  assert.equal(arenaPayout(3), ARENA_REWARDS[3]);
  assert.equal(arenaPayout(9), ARENA_REWARDS[3]);
  assert.equal(arenaPayout(-1), ARENA_REWARDS[0]);
  assert.equal(ARENA_MAX_WINS, 3);
  assert.equal(ARENA_MAX_LOSSES, 2);
});

test('AI speed cycles through options and scales action delays', () => {
  assert.deepEqual(SPEED_OPTIONS.map((s) => s.id), ['normal', 'fast', 'instant']);
  assert.equal(normalizeSpeed('fast'), 'fast');
  assert.equal(normalizeSpeed('bogus'), 'normal');
  assert.equal(nextSpeed('normal'), 'fast');
  assert.equal(nextSpeed('fast'), 'instant');
  assert.equal(nextSpeed('instant'), 'normal');

  assert.equal(aiActionDelay('attack', 'normal'), 780);
  assert.equal(aiActionDelay('attack', 'fast'), 390);
  assert.ok(aiActionDelay('attack', 'instant') <= 60);
  assert.equal(aiActionDelay('endTurn', 'normal'), 380);
  assert.equal(aiActionDelay('endTurn', 'fast'), 190);
  assert.ok(aiActionDelay('spell', 'instant') <= 60);
});

test('deck codes round-trip and reject malformed or illegal decks', () => {
  const cards = [
    'fyrakk', 'helya', 'cenarius', 'denathrius', 'algalon', 'mannoroth',
    'potion', 'potion', 'intellect', 'shadowbolt', 'bloodlust', 'molten-core',
  ];
  const code = encodeDeckCode(cards);
  assert.ok(code.startsWith('RB1:'));
  assert.deepEqual(decodeDeckCode(code), cards);
  assert.deepEqual(decodeDeckCode(`  ${code}\n`), cards); // trimmed input

  assert.throws(() => encodeDeckCode([]), /no deck/i);
  assert.throws(() => decodeDeckCode('nonsense'), /valid raidbound deck code/i);
  assert.throws(() => decodeDeckCode('RB1:'), /empty/i);
  assert.throws(() => decodeDeckCode('RB1:fyrakk.potion.bogus'), /unknown card/i);
  // structurally illegal: too few cards
  assert.throws(() => decodeDeckCode('RB1:fyrakk.potion'), /bosses|spells/i);
  // too many copies of one card
  const tooMany = encodeDeckCode([
    'fyrakk', 'fyrakk', 'fyrakk', 'helya', 'cenarius', 'denathrius',
    'potion', 'potion', 'intellect', 'shadowbolt', 'bloodlust', 'molten-core',
  ]);
  assert.throws(() => decodeDeckCode(tooMany), /at most 2 copies/i);
  // terrain is required
  assert.throws(
    () => decodeDeckCode(encodeDeckCode(cards.slice(0, 11))),
    /terrain/i,
  );

  // Importing a deck whose cards are not owned is still allowed by the code itself.
  const profile = createStarterProfile();
  const imported = decodeDeckCode(code);
  assert.equal(imported.length, 12);
  assert.ok(profile.collection.fyrakk >= 1);
  assert.deepEqual(Object.keys(starterCollection()).length > 0, true);
});
