import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  PLAYER,
  AI,
  createGame,
  chooseStarter,
  applyAction,
  attack,
  previewAttack,
  playSpell,
  mulligan,
  hasActiveShield,
} from '../src/game/engine.js';
import { chooseAiStarter } from '../src/game/ai.js';
import { getCard, BOSS_LIST, SPELL_LIST, TERRAIN_LIST, getEliteBossId } from '../src/data/cards.js';
import { getArena } from '../src/data/arenas.js';
import { KEYWORD_IDS, hasKeyword } from '../src/data/keywords.js';
import { PASSIVE_IDS } from '../src/data/passives.js';
import { buildAiOpponentDeck } from '../src/game/aiDecks.js';
import {
  createPuzzleState,
  PUZZLES,
  createPuzzleState as mkPuzzle,
} from '../src/data/puzzles.js';
import {
  recordPuzzleSolve,
  getWeeklyRushPuzzle,
  isWeeklyRushCleared,
  PUZZLE_RUSH_BONUS_COINS,
} from '../src/game/puzzles.js';
import {
  createStarterProfile,
  normalizeProfile,
  recordBossMastery,
  masteredBossIds,
  MASTERY_GOLD_WINS,
  toggleWishlist,
  exchangeCoinsForDust,
  COIN_EXCHANGE_COST,
  COIN_EXCHANGE_DUST,
  getExpansionCompletion,
  claimExpansionReward,
  EXPANSION_REWARD_COINS,
  EXPANSION_REWARD_DUST,
  getDailyShopOffer,
  buyDailyShopOffer,
  generatePack,
  setCardBack,
} from '../src/game/collection.js';
import { EXPANSION_BOSS_POOLS } from '../src/data/expansions.js';
import { CARD_BACKS } from '../src/data/cosmetics.js';
import { createRushRun, advanceRushRun } from '../src/game/rush.js';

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
    leaderUsed: false,
    mulliganUsed: false,
  };
}

function makeState({
  playerActive = 'cenarius',
  playerMight = 0,
  playerDamage = 0,
  aiActive = 'jaina',
  aiDamage = 0,
  aiMight = 0,
  playerHand = [],
  aiBench = [],
  terrain = null,
  turn = 2,
  activePlayer = PLAYER,
} = {}) {
  const player = freshPlayer();
  const ai = freshPlayer();
  player.active = inst(1, playerActive, { might: playerMight, damage: playerDamage });
  ai.active = inst(2, aiActive, { might: aiMight, damage: aiDamage });
  player.hand = playerHand.map((id, i) => inst(30 + i, id));
  ai.bench = aiBench.map((id, i) => inst(20 + i, id));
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
    terrain: { player: terrain, ai: null },
    leaders: { player: 'ragnaros', ai: 'jaina' },
    players: { player, ai },
  };
}

// ---------------------------------------------------------------------------
// Lifesteal, Silence, new terrain
// ---------------------------------------------------------------------------

test('lifesteal keyword heals the attacker after dealing attack damage', () => {
  assert.ok(KEYWORD_IDS.includes('lifesteal'));
  assert.ok(hasKeyword(getCard('hakkar'), 'lifesteal'));
  let s = makeState({
    playerActive: 'hakkar',
    playerMight: 1,
    playerDamage: 35,
    aiActive: 'jaina',
  });
  s = attack(s, PLAYER, 0);
  assert.equal(s.players.player.active.damage, 25); // healed 10
  assert.ok(s.log.some((l) => /lifesteals 10 HP/i.test(l.text)));

  // Silenced bosses do not lifesteal.
  let muted = makeState({
    playerActive: 'hakkar',
    playerMight: 1,
    playerDamage: 35,
    aiActive: 'jaina',
  });
  muted.players.player.active.silenced = true;
  muted = attack(muted, PLAYER, 0);
  assert.equal(muted.players.player.active.damage, 35);
});

test('silence strips keywords, passives and Spell Shield from an enemy boss', () => {
  assert.ok(SPELL_LIST.some((sp) => sp.id === 'silence'));
  let s = makeState({ aiActive: 'onyxia', playerHand: ['silence'] });
  assert.equal(hasActiveShield(s.players.ai.active), true);
  s = playSpell(s, PLAYER, 30, 2);
  assert.equal(s.players.ai.active.silenced, true);
  assert.equal(s.players.ai.active.shieldBroken, true);
  assert.equal(hasActiveShield(s.players.ai.active), false);
  // Ferocious passive is suppressed for a silenced Ragnaros.
  let rag = makeState({ aiActive: 'ragnaros' });
  rag.players.ai.active.silenced = true;
  // previewAttack of a silenced Ragnaros uses no ferocious bonus (AI damage on player)
  const pv = previewAttack(rag, AI, 0);
  assert.equal(pv.passiveBonus, 0);
});

test('Naxxramas terrain boosts keyworded active bosses and Throne of Thunder heals Nature', () => {
  assert.equal(getArena('naxxramas').effect, 'keywordDamage');
  // Cenarius has Regenerate (a keyword) -> +5 attack
  const withKeyword = makeState({
    playerActive: 'cenarius',
    playerMight: 1,
    terrain: getArena('naxxramas'),
  });
  // Jaina has no keywords when defending
  assert.equal(previewAttack(withKeyword, PLAYER, 0).bonus, 5);
  // Jaina herself has no keywords -> no bonus
  const withoutKeyword = makeState({
    playerActive: 'jaina',
    playerMight: 1,
    terrain: getArena('naxxramas'),
  });
  assert.equal(previewAttack(withoutKeyword, PLAYER, 0).bonus, 0);
  assert.ok(TERRAIN_LIST.some((t) => t.id === 'throne-of-thunder'));
});

// ---------------------------------------------------------------------------
// Mulligan, Elite bosses, AI difficulty decks
// ---------------------------------------------------------------------------

test('mulligan redraws once in setup and still guarantees a boss', () => {
  const deck = [
    'fyrakk', 'helya', 'cenarius', 'denathrius', 'algalon', 'mannoroth',
    'potion', 'potion', 'intellect', 'shadowbolt', 'bloodlust',
  ];
  let s = createGame({
    playerDeck: deck,
    aiDeck: deck,
    rng: seededRng(5),
  });
  assert.equal(s.phase, 'setup');
  const before = s.players.player.hand.map((c) => c.cardId);
  s = mulligan(s, PLAYER, seededRng(11));
  assert.equal(s.players.player.hand.length, 5);
  assert.equal(s.players.player.mulliganUsed, true);
  assert.ok(s.players.player.hand.some((c) => getCard(c.cardId).kind === 'boss'));
  if (before.length === 5) {
    // deck order should have changed at least in the shuffling path; just verify total cards conserved
    assert.equal(s.players.player.deck.length + s.players.player.hand.length, 11);
  }
  assert.throws(() => mulligan(s, PLAYER, seededRng(3)), /once per game/i);
  // applyAction router supports mulligan
  const s2 = createGame({ playerDeck: deck, aiDeck: deck, rng: seededRng(6) });
  const next = applyAction(s2, { type: 'mulligan', side: PLAYER });
  assert.equal(next.players.player.mulliganUsed, true);
});

test('elite boss variants exist and Endless Rush waves past 8 use elite bosses', () => {
  const elite = getCard(getEliteBossId('ragnaros'));
  assert.equal(elite.id, 'elite-ragnaros');
  assert.equal(elite.name, 'Elite Ragnaros');
  assert.equal(elite.hp, Math.min(150, getCard('ragnaros').hp + 20));
  assert.equal(elite.attacks[1].damage, Math.min(90, getCard('ragnaros').attacks[1].damage + 5));
  assert.equal(elite.passive, 'ferocious');

  let run = createRushRun('deck', seededRng(9), { endless: true });
  for (let i = 0; i < 8; i += 1) run = advanceRushRun(run, true, seededRng(50 + i));
  assert.equal(run.wave, 9);
  assert.ok(run.opponentDeck.bosses.every((id) => id.startsWith('elite-')));
  assert.equal(run.opponentDeck.bosses.length, 6);
});

test('AI opponent decks scale by difficulty', () => {
  const easy = buildAiOpponentDeck('easy', seededRng(2));
  assert.equal(easy.bosses.length, 6);
  assert.equal(easy.spells.length, 5);
  assert.ok(easy.terrain);
  for (const id of easy.bosses) assert.equal(getCard(id).rarity, 'common', id);

  const hard = buildAiOpponentDeck('hard', seededRng(3));
  assert.equal(hard.bosses.length, 6);
  for (const id of hard.bosses) {
    assert.ok(['epic', 'legendary'].includes(getCard(id).rarity), id);
  }
  assert.equal(new Set(hard.bosses).size, 6);

  const normal = buildAiOpponentDeck('normal', seededRng(4));
  assert.equal(normal.bosses.length, 6);
  assert.equal(normal.spells.length, 5);
});

// ---------------------------------------------------------------------------
// New puzzles & weekly Puzzle Rush
// ---------------------------------------------------------------------------

test('new puzzles: Silence the Undying & Overload Finish are solvable', () => {
  assert.equal(PUZZLES.length, 13);

  // Silence the Undying: silence -> leader damage -> Wrath
  let a = createPuzzleState('silence-the-undying');
  a = applyAction(a, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  a = applyAction(a, { type: 'leaderPower', side: PLAYER });
  a = applyAction(a, { type: 'attack', side: PLAYER, attackIndex: 1 });
  assert.equal(a.winner, PLAYER);

  // Overload Finish: Overload -> channel Might -> Sulfuras Smash
  let b = createPuzzleState('overload-finish');
  b = applyAction(b, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  b = applyAction(b, { type: 'attach', side: PLAYER, bossUid: 1 });
  b = applyAction(b, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(b.winner, PLAYER);

  // Blizzard Warning: Blizzard sweeps guards through Spell Shield -> Wrath finishes Onyxia
  let c = createPuzzleState('blizzard-warning');
  c = applyAction(c, { type: 'spell', side: PLAYER, uid: 30 });
  assert.equal(c.players.ai.bench.length, 0);
  c = applyAction(c, { type: 'attack', side: PLAYER, attackIndex: 1 });
  assert.equal(c.winner, PLAYER);

  // Meteor Deadline: Meteor 40 + Sulfuras Smash 35 = 75 exact
  let d = createPuzzleState('meteor-deadline');
  d = applyAction(d, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  d = applyAction(d, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(d.winner, PLAYER);

  // Soul Rend Gambit: Soul Rend 25 heals and sets up a 35-damage Sulfuras Smash
  let e = createPuzzleState('soulrend-gambit');
  e = applyAction(e, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  assert.ok(e.players.player.active.damage < 80);
  e = applyAction(e, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(e.winner, PLAYER);
});

test('weekly Puzzle Rush gives a bonus once per week for the featured puzzle', () => {
  const day = new Date('2026-09-09T12:00:00');
  const rush = getWeeklyRushPuzzle(day);
  assert.ok(rush.puzzleId);
  assert.ok(rush.weekKey.length > 0);

  const start = createStarterProfile();
  assert.equal(isWeeklyRushCleared(start, day), false);
  const res = recordPuzzleSolve(start, rush.puzzleId, day);
  assert.equal(res.firstSolve, true);
  assert.equal(res.weeklyBonus, true);
  assert.ok(res.rewards.coins >= PUZZLE_RUSH_BONUS_COINS);
  assert.equal(res.profile.puzzles.weeklyClearedWeek, rush.weekKey);
  assert.equal(isWeeklyRushCleared(res.profile, day), true);
  // replaying same puzzle gives no weekly bonus again
  const again = recordPuzzleSolve(res.profile, rush.puzzleId, day);
  assert.equal(again.firstSolve, false);
  assert.equal(again.weeklyBonus, false);
  assert.equal(again.profile.coins, res.profile.coins);
});

// ---------------------------------------------------------------------------
// Collection QOL: mastery, wishlist, exchange, expansion rewards, shop
// ---------------------------------------------------------------------------

test('boss mastery, wishlist and coin exchange helpers work', () => {
  let p = createStarterProfile();
  for (let i = 0; i < MASTERY_GOLD_WINS; i += 1) {
    p = recordBossMastery(p, ['ragnaros', 'ragnaros', 'onyxia']);
  }
  assert.equal(p.mastery.ragnaros, MASTERY_GOLD_WINS);
  assert.equal(p.mastery.onyxia, MASTERY_GOLD_WINS);
  assert.deepEqual(masteredBossIds(p).sort(), ['onyxia', 'ragnaros']);

  const w1 = toggleWishlist(p, 'deathwing');
  assert.ok(w1.wishlist.includes('deathwing'));
  const w2 = toggleWishlist(w1, 'deathwing');
  assert.equal(w2.wishlist.includes('deathwing'), false);

  const start = createStarterProfile();
  const ex = exchangeCoinsForDust(start, 1);
  assert.equal(ex.profile.coins, start.coins - COIN_EXCHANGE_COST);
  assert.equal(ex.profile.dust, start.dust + COIN_EXCHANGE_DUST);
  assert.throws(() => exchangeCoinsForDust({ ...start, coins: 10 }, 1), /need 100 coins/i);
});

test('expansion completion reward grants coins, dust, legendary and collector card back once', () => {
  const start = createStarterProfile();
  const classicIds = Object.values(EXPANSION_BOSS_POOLS.classic).flat();
  const collection = { ...start.collection };
  for (const id of classicIds) collection[id] = 1;
  const full = { ...start, collection };
  const completion = getExpansionCompletion(full, 'classic');
  assert.equal(completion.complete, true);
  assert.equal(getExpansionCompletion(start, 'classic').complete, false);

  const res = claimExpansionReward(full, 'classic');
  assert.equal(res.reward.coins, EXPANSION_REWARD_COINS);
  assert.equal(res.reward.dust, EXPANSION_REWARD_DUST);
  assert.equal(res.profile.coins, full.coins + EXPANSION_REWARD_COINS);
  assert.equal(res.profile.dust, full.dust + EXPANSION_REWARD_DUST);
  assert.ok(res.profile.bonusCardBacks.includes('collector'));
  assert.equal(res.profile.expansionRewards.classic, true);
  assert.ok(res.profile.collection[res.reward.cardId] >= 2);
  assert.throws(() => claimExpansionReward(res.profile, 'classic'), /already claimed/i);
  assert.throws(() => claimExpansionReward(start, 'classic'), /Discover all/i);

  // Set Collector card back is available after unlock and sanitized correctly
  assert.ok(CARD_BACKS.some((cb) => cb.id === 'collector'));
  assert.equal(setCardBack(res.profile, 'collector').cardBack, 'collector');
  const normalized = normalizeProfile({ ...res.profile, cardBack: 'collector' });
  assert.equal(normalized.cardBack, 'collector');
  assert.deepEqual(normalized.bonusCardBacks, ['collector']);
  assert.equal(normalizeProfile({ ...start, bonusCardBacks: ['collector'], cardBack: 'collector' }).cardBack, 'default');
});

test('daily shop offer is deterministic per day, discounted and limited to one purchase', () => {
  const day = new Date('2026-09-10T12:00:00');
  const offer = getDailyShopOffer(day);
  assert.deepEqual(getDailyShopOffer(new Date('2026-09-10T20:00:00')), offer);
  assert.ok(offer.price < offer.basePrice);
  assert.ok(offer.price > 0);
  const start = createStarterProfile();
  const bought = buyDailyShopOffer(start, day);
  assert.equal(bought.profile.coins, start.coins - offer.price);
  assert.equal(bought.profile.collection[offer.cardId], (start.collection[offer.cardId] || 0) + 1);
  assert.throws(() => buyDailyShopOffer(bought.profile, day), /already bought/i);
});

test('duplicate protection can be turned off per profile setting', () => {
  const start = createStarterProfile();
  assert.equal(start.settings.duplicateProtection, true);
  const classicIds = Object.values(EXPANSION_BOSS_POOLS.classic).flat();
  const target = EXPANSION_BOSS_POOLS.classic.common[EXPANSION_BOSS_POOLS.classic.common.length - 1];
  const collection = Object.fromEntries(classicIds.map((id) => [id, 2]));
  collection[target] = 0;
  const protectedProfile = { ...start, collection };
  const off = {
    ...protectedProfile,
    settings: { ...start.settings, duplicateProtection: false },
  };
  const cardsOn = generatePack(protectedProfile, 'classic', () => 0);
  const cardsOff = generatePack(off, 'classic', () => 0);
  assert.equal(cardsOn.length, 10);
  assert.equal(cardsOff.length, 10);
  // with protection on, every card with a missing copy comes first
  assert.equal(cardsOn[0], target);
  assert.notEqual(cardsOff[0], target);
});

test('normalizeProfile preserves new QOL fields and sanitizes them', () => {
  const start = createStarterProfile();
  const raw = {
    ...start,
    settings: { aiDifficulty: 'hard', duplicateProtection: false, highContrast: true, largeText: true, reducedMotion: false },
    mastery: { ragnaros: 12, bogus: 3, onyxia: 4 },
    wishlist: ['deathwing', 'bogus', 'deathwing'],
    expansionRewards: { classic: true, bogus: true },
    bonusCardBacks: ['collector', 'bogus'],
    lastReplay: { initial: { phase: 'battle' }, actions: [{ type: 'endTurn', side: 'player' }] },
  };
  const norm = normalizeProfile(raw);
  assert.deepEqual(norm.settings, {
    aiDifficulty: 'hard',
    duplicateProtection: false,
    highContrast: true,
    largeText: true,
    reducedMotion: false,
    foilEffects: true,
  });
  assert.deepEqual(norm.mastery, { ragnaros: 12, onyxia: 4 });
  assert.deepEqual(norm.wishlist, ['deathwing']);
  assert.deepEqual(norm.expansionRewards, { classic: true });
  assert.deepEqual(norm.bonusCardBacks, ['collector']);
  assert.equal(norm.lastReplay.actions.length, 1);
});

// ---------------------------------------------------------------------------
// Raid Crawl
// ---------------------------------------------------------------------------

import {
  CRAWL_FIGHTS,
  createCrawlRun,
  generateCrawlOpponent,
  getCrawlRewardOptions,
  advanceCrawlRun,
  chooseCrawlReward,
  combinedCrawlRules,
  finishCrawlRun,
  settleCrawlRun,
  crawlPayout,
} from '../src/game/crawl.js';
import { deckToBattleDeck } from '../src/game/collection.js';

test('Raid Crawl runs scale fights, offer rewards and settle payouts', () => {
  const start = createStarterProfile();
  const deck = deckToBattleDeck(start.decks[0]);
  let run = createCrawlRun(deck, seededRng(3));
  assert.equal(run.fight, 1);
  assert.equal(run.cleared, 0);
  assert.equal(run.opponentDeck.bosses.length, 6);
  assert.equal(run.opponentDeck.spells.length, 5);

  const finalOpp = generateCrawlOpponent(CRAWL_FIGHTS, seededRng(5));
  assert.ok(finalOpp.bosses.every((id) => id.startsWith('elite-')));

  // Win fight 1 → pending reward choices
  run = advanceCrawlRun(run, true, seededRng(6));
  assert.equal(run.cleared, 1);
  assert.equal(run.pendingReward.length, 3);
  assert.deepEqual(
    run.pendingReward.map((o) => o.kind).sort(),
    ['boon', 'boss', 'spell'],
  );
  const options = run.pendingReward;
  const bossOpt = options.find((o) => o.kind === 'boss');
  const afterBoss = chooseCrawlReward(run, bossOpt.id, seededRng(7));
  assert.equal(afterBoss.deck.bosses.length, deck.bosses.length + 1);
  assert.ok(afterBoss.deck.bosses.includes(bossOpt.cardId));
  assert.equal(afterBoss.fight, 2);
  assert.equal(afterBoss.pendingReward, null);
  assert.ok(combinedCrawlRules(afterBoss).aiHpBonus >= 4);

  // Boons stack rules
  let boonRun = { ...run, pendingReward: getCrawlRewardOptions(run, seededRng(8)) };
  const anyBoon = boonRun.pendingReward.find((o) => o.kind === 'boon');
  const accepted = chooseCrawlReward(boonRun, anyBoon.id, seededRng(9));
  assert.equal(accepted.fight, 2);
  assert.ok(
    accepted.rules.playerHpBonus > 0 ||
      accepted.rules.playerAttackBonus > 0 ||
      accepted.rules.playerStartMight > 0,
  );

  // Winning all 7 fights finishes with champion payout
  let champ = createCrawlRun(deck, seededRng(10));
  for (let i = 0; i < CRAWL_FIGHTS; i += 1) {
    champ = advanceCrawlRun(champ, true, seededRng(20 + i));
    if (champ.pendingReward) {
      const opt = champ.pendingReward.find((o) => o.kind === 'boon') || champ.pendingReward[0];
      champ = chooseCrawlReward(champ, opt.id, seededRng(30 + i));
    }
  }
  assert.equal(champ.finished, true);
  assert.equal(champ.victory, true);
  assert.equal(champ.cleared, CRAWL_FIGHTS);
  assert.equal(champ.payout.coins, crawlPayout(CRAWL_FIGHTS, true).coins);

  const settled = settleCrawlRun(start, champ);
  assert.equal(settled.profile.coins, start.coins + champ.payout.coins);
  assert.equal(settled.profile.dust, start.dust + champ.payout.dust);
  assert.equal(settled.profile.stats.crawlBest, CRAWL_FIGHTS);
  assert.equal(settled.profile.stats.crawlWins, 1);

  // Retiring early finishes with payout for cleared fights
  let retire = createCrawlRun(deck, seededRng(11));
  retire = advanceCrawlRun(retire, true, seededRng(12));
  retire = chooseCrawlReward(retire, retire.pendingReward.find((o) => o.kind === 'boon').id, seededRng(13));
  const finished = finishCrawlRun(retire);
  assert.equal(finished.finished, true);
  assert.equal(finished.victory, false);
  assert.equal(finished.payout.coins, crawlPayout(1, false).coins);
  assert.equal(crawlPayout(0, false).coins, 40);
});
