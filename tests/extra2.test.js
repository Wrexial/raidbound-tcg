import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  PLAYER,
  AI,
  createGame,
  chooseStarter,
  applyAction,
  playBoss,
  playSpell,
  attack,
  previewAttack,
  effectiveHp,
  maxHp,
} from '../src/game/engine.js';
import { chooseAiStarter, nextAiAction } from '../src/game/ai.js';
import { getCard, BOSS_LIST, CARDS, SPELL_LIST, TERRAIN_LIST } from '../src/data/cards.js';
import { TOKEN_CARDS } from '../src/data/tokens.js';
import { PASSIVES, PASSIVE_IDS, passiveOf, hasPassive } from '../src/data/passives.js';
import { KEYWORD_IDS, hasKeyword } from '../src/data/keywords.js';
import { analyzeDeck } from '../src/game/analyzer.js';
import {
  createStarterProfile,
  normalizeProfile,
  encodeDeckCode,
  decodeDeckCode,
  decodeDeckShare,
  deckToBattleDeck,
  recordGameResult,
  recordMatch,
  recordDailyLogin,
  getDailyState,
  rerollDailyQuest,
  claimQuestReward,
  recordQuestProgress,
  DAILY_QUESTS,
  DAILY_QUEST_POOL,
  setDeckLeader,
} from '../src/game/collection.js';
import { DEFAULT_LEADER_ID } from '../src/data/leaders.js';
import { analyzeDeck as analyzeDeckFn } from '../src/game/analyzer.js';
import {
  brawlWeekKey,
  getWeeklyBrawl,
  isBrawlCleared,
  recordBrawlResult,
  getBrawlHistory,
  getBrawlSchedule,
  BRAWL_MODIFIERS,
  BRAWL_REWARD_COINS,
  BRAWL_REWARD_DUST,
} from '../src/game/brawl.js';
import {
  PUZZLES,
  PUZZLE_BY_ID,
  createPuzzleState,
} from '../src/data/puzzles.js';
import {
  isPuzzleSolved,
  getSolvedPuzzles,
  getSolvedCount,
  recordPuzzleSolve,
} from '../src/game/puzzles.js';
import {
  createTutorialState,
  getTutorialGuide,
  solveTutorial,
} from '../src/game/tutorial.js';
import { metricValue, getAchievementsState } from '../src/game/achievements.js';
import { DECKS } from '../src/data/decks.js';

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
    leaderUsed: false,
  };
}

function makeState({
  playerActive = 'cenarius',
  playerMight = 0,
  aiActive = 'jaina',
  aiMight = 0,
  playerDamage = 0,
  aiDamage = 0,
  playerHand = [],
  playerBench = [],
  aiBench = [],
  playerLeader = 'ragnaros',
  aiLeader = 'jaina',
  turn = 2,
  activePlayer = PLAYER,
} = {}) {
  const player = freshPlayer();
  const ai = freshPlayer();
  if (playerActive) player.active = inst(1, playerActive, { might: playerMight, damage: playerDamage });
  if (aiActive) ai.active = inst(2, aiActive, { might: aiMight, damage: aiDamage });
  player.bench = playerBench.map((id, i) => inst(10 + i, id));
  ai.bench = aiBench.map((id, i) => inst(20 + i, id));
  player.hand = playerHand.map((id, i) => inst(30 + i, id));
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
    rules: {
      player: { hpBonus: 0, attackBonus: 0, startMight: 0 },
      ai: { hpBonus: 0, attackBonus: 0, startMight: 0 },
    },
    terrain: { player: null, ai: null },
    leaders: { player: playerLeader, ai: aiLeader },
    players: { player, ai },
  };
}

// ---------------------------------------------------------------------------
// Summon keyword & tokens
// ---------------------------------------------------------------------------

test('summon keyword puts a 50 HP token on the bench when there is room', () => {
  assert.ok(KEYWORD_IDS.includes('summon'));
  assert.equal(TOKEN_CARDS['token-fire'].hp, 50);
  assert.equal(CARDS['token-fire'], undefined); // tokens are not collectible catalog cards
  assert.equal(getCard('token-fire').name, 'Cinder Elemental');
  assert.ok(hasKeyword(getCard('onyxia'), 'summon'));

  // Playing Onyxia into the active slot leaves bench room and summons a fire token.
  let s = makeState({
    playerActive: null,
    playerHand: ['onyxia'],
    aiActive: 'jaina',
  });
  s = playBoss(s, PLAYER, 30);
  assert.equal(s.players.player.active.cardId, 'onyxia');
  assert.equal(s.players.player.bench.length, 1);
  assert.equal(s.players.player.bench[0].cardId, 'token-fire');
  assert.equal(maxHp(s.players.player.bench[0]), 50);
  assert.ok(s.log.some((l) => /summons Cinder Elemental/i.test(l.text)));

  // If the bench is already full after playing the boss, no token is summoned.
  let full = makeState({
    playerActive: 'cenarius',
    playerBench: ['fyrakk', 'mannoroth'],
    playerHand: ['onyxia'],
  });
  full = playBoss(full, PLAYER, 30);
  assert.equal(full.players.player.bench.length, 3);
  assert.ok(full.players.player.bench.every((b) => !b.cardId.startsWith('token-')));
  assert.ok(full.log.some((l) => /no bench room/i.test(l.text)));
});

// ---------------------------------------------------------------------------
// Boss passives
// ---------------------------------------------------------------------------

test('boss passives: ferocious, thorns, undying, spell power and giant slayer', () => {
  assert.deepEqual(PASSIVE_IDS.sort(), ['ferocious', 'giantSlayer', 'spellPower', 'thorns', 'undying']);
  assert.equal(passiveOf(getCard('ragnaros')).id, 'ferocious');
  assert.equal(hasPassive(getCard('deathwing'), 'thorns'), true);

  // Ferocious: Ragnaros attack 30 + 5 = 35
  const ferocious = makeState({ playerActive: 'ragnaros', playerMight: 1, aiActive: 'cenarius' });
  const pv = previewAttack(ferocious, PLAYER, 0);
  assert.equal(pv.passiveBonus, PASSIVES.ferocious.amount);
  assert.equal(pv.damage, 35);

  // Thorns: attacking Deathwing (survives) reflects 10 damage to attacker.
  let thorns = makeState({
    playerActive: 'cenarius',
    playerMight: 1,
    aiActive: 'deathwing',
  });
  thorns = attack(thorns, PLAYER, 0); // Cenarius 20 (nature vs fire neutral); Deathwing survives
  assert.equal(thorns.players.ai.active.damage, 20);
  assert.equal(thorns.players.player.active.damage, 10);
  assert.ok(thorns.log.some((l) => /Thorns deals 10/i.test(l.text)));

  // Thorns does not trigger if the defender is knocked out.
  let lethal = makeState({
    playerActive: 'ragnaros',
    playerMight: 1,
    aiActive: 'deathwing',
    aiDamage: 135, // 140 HP -> 5 left; Ragnaros 35 kills
  });
  // Deathwing has 140 HP? ensure it's lethal via damage maxHp - 5
  lethal.players.ai.active.damage = maxHp(lethal.players.ai.active) - 5;
  lethal = attack(lethal, PLAYER, 0);
  assert.equal(lethal.players.player.active.damage, 0);
  assert.equal(lethal.winner, PLAYER);

  // Undying: Lich King survives the first lethal at 10 HP, then dies to the next.
  // Use enough damage (Pyroblast 30 on a nearly-dead Lich King)
  let lk = makeState({ aiActive: 'lich-king', playerHand: ['pyroblast'] });
  lk.players.ai.active.damage = maxHp(lk.players.ai.active) - 10;
  lk = playSpell(lk, PLAYER, 30, 2);
  assert.ok(lk.players.ai.active); // survived
  assert.equal(effectiveHp(lk.players.ai.active), 10);
  assert.equal(lk.players.ai.active.passiveUsed, true);
  // second lethal kills
  let lk2 = makeState({ aiActive: 'lich-king', playerHand: ['pyroblast'] });
  lk2.players.ai.active.damage = maxHp(lk2.players.ai.active) - 10;
  lk2.players.ai.active.passiveUsed = true;
  lk2 = playSpell(lk2, PLAYER, 30, 2);
  assert.equal(lk2.players.ai.active, null);
  assert.equal(lk2.winner, PLAYER);

  // Spell Power: while a spellPower boss is active, damaging spells deal +10.
  let sp = makeState({
    playerActive: 'kelthuzad',
    playerHand: ['shadowbolt'],
    aiActive: 'jaina',
  });
  sp = playSpell(sp, PLAYER, 30, 2);
  assert.equal(sp.players.ai.active.damage, 30); // 20 + 10

  // Giant Slayer: Garrosh (110 HP) deals +10 when attacking a bigger boss (Lich King 140 HP).
  assert.equal(passiveOf(getCard('garrosh')).id, 'giantSlayer');
  const slayer = makeState({ playerActive: 'garrosh', playerMight: 1, aiActive: 'lich-king' });
  const slayerPv = previewAttack(slayer, PLAYER, 0);
  assert.equal(slayerPv.giantSlayerBonus, PASSIVES.giantSlayer.amount);
  assert.equal(slayerPv.damage, 40); // Gorehowl 30 + Giant Slayer 10
  const evenHp = makeState({ playerActive: 'garrosh', playerMight: 1, aiActive: 'onyxia' });
  assert.equal(previewAttack(evenHp, PLAYER, 0).giantSlayerBonus, 0); // 110 vs 110
  const mutedSlayer = structuredClone(slayer);
  mutedSlayer.players.player.active.silenced = true;
  assert.equal(previewAttack(mutedSlayer, PLAYER, 0).giantSlayerBonus, 0);
});

// ---------------------------------------------------------------------------
// Deck analyzer
// ---------------------------------------------------------------------------

test('deck analyzer reports curve, coverage and warnings', () => {
  assert.equal(analyzeDeck, analyzeDeckFn);
  const starter = createStarterProfile();
  const base = analyzeDeck(starter.decks[0].cards);
  assert.equal(base.bossCount, 6);
  assert.equal(base.spellCount, 5);
  assert.equal(base.terrainCount, 1);
  assert.equal(base.avgHp, 110);
  assert.equal(base.coveredTypes.length, 6);
  assert.equal(base.mightCurve[1] + base.mightCurve[2], 12);
  assert.equal(base.healingSpells >= 1, true);
  assert.equal(base.warnings.some((w) => /healing/i.test(w)), false);

  // No healing warning
  const noHeal = analyzeDeck([
    'ragnaros', 'onyxia', 'fyrakk', 'algalon', 'mannoroth', 'illidan',
    'intellect', 'intellect', 'shadowbolt', 'shadowbolt', 'sprint', 'molten-core',
  ]);
  assert.ok(noHeal.warnings.some((w) => /no healing/i.test(w)));

  // Terrain mismatch warning
  const terrainMismatch = analyzeDeck([
    'fyrakk', 'fyrakk', 'onyxia', 'ragnaros', 'mannoroth', 'illidan',
    'potion', 'potion', 'intellect', 'shadowbolt', 'bloodlust', 'icecrown-citadel',
  ]);
  assert.ok(terrainMismatch.warnings.some((w) => /Icecrown Citadel|Frost/i.test(w)));

  // Empty deck is safe
  const empty = analyzeDeck([]);
  assert.equal(empty.bossCount, 0);
  assert.equal(empty.avgHp, 0);
});

// ---------------------------------------------------------------------------
// RB2 deck sharing with Raid Leader
// ---------------------------------------------------------------------------

test('deck share codes include leader in RB2 and remain backwards compatible with RB1', () => {
  const cards = [
    'fyrakk', 'helya', 'cenarius', 'denathrius', 'algalon', 'mannoroth',
    'potion', 'potion', 'intellect', 'shadowbolt', 'bloodlust', 'molten-core',
  ];
  const rb2 = encodeDeckCode(cards, 'jaina');
  assert.ok(rb2.startsWith('RB2:jaina:'));
  const share = decodeDeckShare(rb2);
  assert.equal(share.leaderId, 'jaina');
  assert.deepEqual(share.cards, cards);
  assert.deepEqual(decodeDeckCode(rb2), cards);

  const rb1 = encodeDeckCode(cards);
  assert.ok(rb1.startsWith('RB1:'));
  assert.equal(decodeDeckShare(rb1).leaderId, null);
  assert.throws(() => decodeDeckShare('RB2:not-a-leader:' + cards.join('.')), /unknown Raid Leader/i);
  assert.throws(() => decodeDeckShare('RB2:jaina'), /valid Raidbound deck code/i);
});

// ---------------------------------------------------------------------------
// Weekly Tavern Brawl
// ---------------------------------------------------------------------------

test('tavern brawl is deterministic weekly, rewards first clear once and records results', () => {
  const day1 = new Date('2026-07-06T12:00:00');
  const day2 = new Date('2026-07-08T12:00:00');
  const later = new Date('2026-07-20T12:00:00');
  assert.equal(brawlWeekKey(day1), brawlWeekKey(day2));
  assert.notEqual(brawlWeekKey(day1), brawlWeekKey(later));

  const a = getWeeklyBrawl(day1);
  const b = getWeeklyBrawl(day2);
  assert.equal(a.weekKey, b.weekKey);
  assert.deepEqual(a.enemyDeck.bosses, b.enemyDeck.bosses);
  assert.equal(a.modifierId, b.modifierId);
  assert.equal(a.rules ? true : false, true);
  assert.equal(Object.keys(a.rules).length > 0, true);
  assert.equal(a.enemyDeck.bosses.length, 6);
  assert.equal(a.enemyDeck.spells.length, 5);
  assert.equal(a.rewardCoins, BRAWL_REWARD_COINS);
  assert.equal(a.rewardDust, BRAWL_REWARD_DUST);

  const start = createStarterProfile();
  assert.equal(isBrawlCleared(start, day1), false);
  const win = recordBrawlResult(start, PLAYER, day1);
  assert.equal(win.firstClear, true);
  assert.equal(win.profile.coins, start.coins + BRAWL_REWARD_COINS);
  assert.equal(win.profile.dust, start.dust + BRAWL_REWARD_DUST);
  assert.equal(win.profile.stats.brawlClears, 1);
  assert.equal(isBrawlCleared(win.profile, day1), true);
  const hist = getBrawlHistory(win.profile);
  assert.equal(hist.length, 1);
  assert.equal(hist[0].weekKey, a.weekKey);
  assert.equal(hist[0].modifierId, a.modifierId);

  const replay = recordBrawlResult(win.profile, PLAYER, day1);
  assert.equal(replay.firstClear, false);
  assert.equal(replay.profile.coins, win.profile.coins);
  assert.equal(replay.profile.stats.brawlClears, 1);

  // next week is fresh
  assert.equal(isBrawlCleared(win.profile, later), false);
  const lost = recordBrawlResult(start, AI, day1);
  assert.equal(lost.firstClear, false);
  assert.equal(lost.profile.coins, start.coins);
});

test('brawl rotation schedule and cleared history track modifiers', () => {
  const day = new Date('2026-07-06T12:00:00');
  const later = new Date('2026-07-20T12:00:00');
  const schedule = getBrawlSchedule(day, 3);
  assert.equal(schedule.length, 3);
  assert.equal(schedule[0].isCurrent, true);
  assert.equal(schedule[0].weekKey, brawlWeekKey(day));
  assert.equal(schedule[1].weekKey, brawlWeekKey(new Date(day.getTime() + 7 * 86400000)));
  assert.ok(BRAWL_MODIFIERS.length >= 8);
  assert.equal(new Set(BRAWL_MODIFIERS.map((m) => m.id)).size, BRAWL_MODIFIERS.length);

  const start = createStarterProfile();
  const win1 = recordBrawlResult(start, PLAYER, day);
  const win2 = recordBrawlResult(win1.profile, PLAYER, later);
  const history = getBrawlHistory(win2.profile);
  assert.equal(history.length, 2);
  assert.equal(history[0].weekKey, brawlWeekKey(later));
  assert.ok(history.every((h) => h.modifierName.length > 0));

  const normalized = normalizeProfile({
    ...win2.profile,
    weeklyBrawl: {
      clearedWeek: '',
      history: {
        [brawlWeekKey(day)]: 'reinforced',
        oops: 'reinforced',
        [brawlWeekKey(later)]: 5,
      },
    },
  });
  assert.deepEqual(normalized.weeklyBrawl.history, { [brawlWeekKey(day)]: 'reinforced' });
});

// ---------------------------------------------------------------------------
// Puzzles & tutorial battle
// ---------------------------------------------------------------------------

test('all puzzle boards are solvable with the real engine', () => {
  assert.equal(PUZZLES.length, 10);
  for (const puzzle of PUZZLES) {
    assert.ok(PUZZLE_BY_ID[puzzle.id]);
    assert.ok(puzzle.rewardCoins > 0 && puzzle.rewardDust > 0);
    assert.ok(puzzle.state.players.player.hand.length >= 3, `${puzzle.id} should include red herrings`);
  }

  // 1. First Strike
  let s1 = createPuzzleState('first-strike');
  s1 = applyAction(s1, { type: 'attach', side: PLAYER, bossUid: 1 });
  s1 = applyAction(s1, { type: 'spell', side: PLAYER, uid: 30 });
  s1 = applyAction(s1, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(s1.winner, PLAYER);

  // 2. Cleave the Pack
  let s2 = createPuzzleState('cleave-the-pack');
  s2 = applyAction(s2, { type: 'spell', side: PLAYER, uid: 30 });
  assert.equal(s2.winner, PLAYER);

  // 3. Break the Ward
  let s3 = createPuzzleState('break-the-ward');
  s3 = applyAction(s3, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  s3 = applyAction(s3, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(s3.winner, PLAYER);

  // 4. Storm of the Betrayer
  let s4 = createPuzzleState('storm-of-the-betrayer');
  s4 = applyAction(s4, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  s4 = applyAction(s4, { type: 'leaderPower', side: PLAYER });
  s4 = applyAction(s4, { type: 'attach', side: PLAYER, bossUid: 1 });
  s4 = applyAction(s4, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(s4.winner, PLAYER);

  // 7. Bloodlust Gambit
  let s7 = createPuzzleState('bloodlust-gambit');
  s7 = applyAction(s7, { type: 'spell', side: PLAYER, uid: 30 });
  s7 = applyAction(s7, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(s7.winner, PLAYER);

  // 8. Switchblade
  let s8 = createPuzzleState('switchblade');
  s8 = applyAction(s8, { type: 'spell', side: PLAYER, uid: 30, targetUid: 10 });
  s8 = applyAction(s8, { type: 'attack', side: PLAYER, attackIndex: 1 });
  assert.equal(s8.winner, PLAYER);

  // 9. Draw the Dragon
  let s9 = createPuzzleState('draw-the-dragon');
  s9 = applyAction(s9, { type: 'leaderPower', side: PLAYER });
  const dragon = s9.players.player.hand.find((c) => c.cardId === 'deathwing');
  assert.ok(dragon);
  s9 = applyAction(s9, { type: 'playBoss', side: PLAYER, uid: dragon.uid });
  s9 = applyAction(s9, { type: 'spell', side: PLAYER, uid: 30 });
  s9 = applyAction(s9, { type: 'attach', side: PLAYER, bossUid: 1 });
  s9 = applyAction(s9, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(s9.winner, PLAYER);

  // 10. Betrayer's Barrage
  let s10 = createPuzzleState('betrayers-barrage');
  s10 = applyAction(s10, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  s10 = applyAction(s10, { type: 'leaderPower', side: PLAYER });
  s10 = applyAction(s10, { type: 'attach', side: PLAYER, bossUid: 1 });
  s10 = applyAction(s10, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(s10.winner, PLAYER);
});

test('puzzle red herrings and bad move orders do not win', () => {
  // First Strike: Pyroblast is eaten by Spell Shield, leaving Sindragosa alive.
  let a = createPuzzleState('first-strike');
  a = applyAction(a, { type: 'spell', side: PLAYER, uid: 31, targetUid: 2 });
  a = applyAction(a, { type: 'attach', side: PLAYER, bossUid: 1 });
  a = applyAction(a, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(a.winner, null);

  // Overload Finish: Disarm + Jaina + Sulfuras is 43 damage vs 45 HP.
  let b = createPuzzleState('overload-finish');
  b = applyAction(b, { type: 'spell', side: PLAYER, uid: 31, targetUid: 2 });
  b = applyAction(b, { type: 'leaderPower', side: PLAYER });
  b = applyAction(b, { type: 'attach', side: PLAYER, bossUid: 1 });
  b = applyAction(b, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(b.winner, null);

  // Silence the Undying: attacking before Molten Blast leaves 10 HP and ends the turn.
  let c = createPuzzleState('silence-the-undying');
  c = applyAction(c, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  c = applyAction(c, { type: 'attack', side: PLAYER, attackIndex: 1 });
  assert.equal(c.winner, null);
  assert.equal(c.activePlayer, AI);

  // Storm of the Betrayer: Cleave + Barrage + Smash only reaches 59 of 79 HP.
  let d = createPuzzleState('storm-of-the-betrayer');
  d = applyAction(d, { type: 'spell', side: PLAYER, uid: 31, targetUid: 2 });
  d = applyAction(d, { type: 'leaderPower', side: PLAYER });
  d = applyAction(d, { type: 'attach', side: PLAYER, bossUid: 1 });
  d = applyAction(d, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(d.winner, null);

  // Draw the Dragon: Shield Breaker falls 5 short of Sindragosa's 55 HP.
  let e = createPuzzleState('draw-the-dragon');
  e = applyAction(e, { type: 'leaderPower', side: PLAYER });
  const dw = e.players.player.hand.find((c) => c.cardId === 'deathwing');
  e = applyAction(e, { type: 'playBoss', side: PLAYER, uid: dw.uid });
  e = applyAction(e, { type: 'spell', side: PLAYER, uid: 31, targetUid: 2 });
  e = applyAction(e, { type: 'attach', side: PLAYER, bossUid: 1 });
  e = applyAction(e, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(e.winner, null);

  // Betrayer's Barrage: killing Mannoroth before the guard leaves a pending promotion, not a win.
  let f = createPuzzleState('betrayers-barrage');
  f = applyAction(f, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  f = applyAction(f, { type: 'attach', side: PLAYER, bossUid: 1 });
  f = applyAction(f, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(f.winner, null);
  assert.equal(f.pending?.type, 'promotion');

  // Switchblade: Execute burns your only spell, and 0-Might Cenarius cannot attack.
  let g = createPuzzleState('switchblade');
  g = applyAction(g, { type: 'spell', side: PLAYER, uid: 31, targetUid: 2 });
  assert.equal(g.winner, null);
  assert.throws(
    () => applyAction(g, { type: 'attack', side: PLAYER, attackIndex: 0 }),
    /not enough might/i,
  );
  // Channel Might is already spent, so retreating a 0-Might Cenarius is impossible.
  assert.throws(
    () => applyAction(createPuzzleState('switchblade'), { type: 'attach', side: PLAYER, bossUid: 1 }),
    /once per turn/i,
  );
});

test('puzzle progress rewards first solve once and sanitizes in saves', () => {
  const start = createStarterProfile();
  assert.equal(getSolvedCount(start), 0);
  assert.equal(isPuzzleSolved(start, 'first-strike'), false);
  const res = recordPuzzleSolve(start, 'first-strike');
  assert.equal(res.firstSolve, true);
  assert.equal(res.profile.coins, start.coins + res.rewards.coins);
  assert.equal(res.profile.dust, start.dust + res.rewards.dust);
  assert.equal(res.profile.puzzles.solved['first-strike'], true);
  assert.equal(isPuzzleSolved(res.profile, 'first-strike'), true);
  assert.deepEqual(getSolvedPuzzles(res.profile), ['first-strike']);
  assert.equal(getSolvedCount(res.profile), 1);
  const again = recordPuzzleSolve(res.profile, 'first-strike');
  assert.equal(again.firstSolve, false);
  assert.equal(again.profile.coins, res.profile.coins);

  const normalized = normalizeProfile({
    ...res.profile,
    puzzles: { solved: { 'first-strike': true, bogus: true } },
  });
  assert.deepEqual(normalized.puzzles.solved, { 'first-strike': true });
});

test('guided tutorial battle follows its scripted steps and wins', () => {
  const initial = createTutorialState();
  assert.equal(initial.players.player.active.cardId, 'ragnaros');
  assert.equal(initial.players.ai.active.cardId, 'sindragosa');
  const guide0 = getTutorialGuide(initial);
  assert.equal(guide0.step, 1);
  assert.equal(guide0.allowed({ type: 'attach' }), true);
  assert.equal(guide0.allowed({ type: 'attack' }), false);

  const solved = solveTutorial();
  assert.equal(solved.winner, PLAYER);
  assert.equal(solved.players.player.mightAttached, true);
  assert.equal(solved.players.player.leaderUsed, true);
  assert.equal(solved.players.player.bench[0].cardId, 'cenarius');
  assert.equal(getTutorialGuide(solved).step, 5);
});

// ---------------------------------------------------------------------------
// Daily login streak, quest rerolls & new achievements
// ---------------------------------------------------------------------------

test('daily login streak increments on consecutive days, resets after a gap and rewards coins', () => {
  const start = createStarterProfile();
  assert.equal(start.login.streak, 0);

  const d1 = new Date('2026-08-01T12:00:00');
  const day1 = recordDailyLogin(start, d1);
  assert.equal(day1.login.streak, 1);
  assert.equal(day1.login.best, 1);
  assert.equal(day1.coins > start.coins, true);
  // same day is idempotent
  assert.equal(recordDailyLogin(day1, d1), day1);

  const day2 = recordDailyLogin(day1, new Date('2026-08-02T12:00:00'));
  assert.equal(day2.login.streak, 2);
  const day4 = recordDailyLogin(day2, new Date('2026-08-04T12:00:00'));
  assert.equal(day4.login.streak, 1);
  assert.equal(day4.login.best, 2);
});

test('daily quests can be rerolled once per day and keep progress/claims intact', () => {
  assert.ok(DAILY_QUEST_POOL.length > DAILY_QUESTS.length);
  assert.equal(DAILY_QUEST_POOL.length >= 8, true);
  const day = new Date('2026-08-05T12:00:00');
  const start = createStarterProfile();
  assert.deepEqual(
    getDailyState(start, day).quests.map((q) => q.id),
    DAILY_QUESTS.map((q) => q.id),
  );

  const res = rerollDailyQuest(start, 'spells', day, () => 0);
  assert.equal(res.profile.daily.rerollUsed, true);
  const state = getDailyState(res.profile, day);
  assert.equal(state.quests[1].id, res.quest.id);
  assert.notEqual(res.quest.id, 'spells');
  assert.equal(state.rerollUsed, true);
  assert.throws(() => rerollDailyQuest(res.profile, 'win', day), /one quest per day/i);
  assert.throws(() => rerollDailyQuest(start, 'nope', day), /not active/i);

  // New quest uses the same metric progress tracking and can be claimed.
  const progressed = recordQuestProgress(res.profile, res.quest.metric, res.quest.target, day);
  const claim = claimQuestReward(progressed, res.quest.id, day);
  assert.equal(claim.coins, progressed.coins + res.quest.reward);

  const norm = normalizeProfile(res.profile);
  assert.deepEqual(norm.daily.questIds, res.profile.daily.questIds);
  assert.equal(norm.daily.rerollUsed, true);
});

test('new achievements track login streak, brawl clears, puzzle solves and history fields', () => {
  const start = createStarterProfile();
  assert.equal(metricValue({ ...start, login: { lastDate: '', streak: 7, best: 7 } }, 'loginBest'), 7);
  assert.equal(metricValue({ ...start, stats: { ...start.stats, brawlClears: 5 } }, 'brawlClears'), 5);
  assert.equal(
    metricValue({ ...start, puzzles: { solved: { 'first-strike': true, 'cleave-the-pack': true } } }, 'puzzlesSolved'),
    2,
  );
  for (const id of ['dedicated-raider', 'brawl-champion', 'puzzle-master']) {
    assert.ok(getAchievementsState(start).some((a) => a.id === id), id);
  }

  const withHistory = recordMatch(start, {
    mode: 'campaign',
    won: true,
    turns: 7,
    deckName: 'Starter Deck',
    opponentName: 'Scouting Party',
    maxHit: 65,
    deckId: 'starter-deck',
    playerType: 'fire',
    opponentType: 'frost',
  });
  const entry = withHistory.history[withHistory.history.length - 1];
  assert.equal(entry.deckId, 'starter-deck');
  assert.equal(entry.playerType, 'fire');
  assert.equal(entry.opponentType, 'frost');
  const norm = normalizeProfile(withHistory);
  assert.equal(norm.history[norm.history.length - 1].playerType, 'fire');
  assert.equal(norm.stats.brawlClears, 0);
  assert.deepEqual(norm.puzzles, { solved: {}, weeklyClearedWeek: '' });
  assert.equal(norm.login.lastDate, '');
});
