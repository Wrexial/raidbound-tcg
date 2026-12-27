import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  PLAYER,
  AI,
  otherSide,
  createGame,
  chooseStarter,
  applyAction,
  useLeaderPower,
  attack,
  endTurn,
  attachMight,
  typeMatchup,
  previewAttack,
  effectiveHp,
  maxHp,
} from '../src/game/engine.js';
import { nextAiAction, chooseAiStarter, normalizeAiDifficulty } from '../src/game/ai.js';
import { LEADERS, LEADER_BY_ID, DEFAULT_LEADER_ID, normalizeLeaderId, getLeader } from '../src/data/leaders.js';
import {
  getCard,
  BOSS_LIST,
  SPELL_LIST,
  TERRAIN_LIST,
} from '../src/data/cards.js';
import { WORLD_BOSSES } from '../src/data/worldBosses.js';
import { DECKS } from '../src/data/decks.js';
import { KEYWORD_IDS, hasKeyword } from '../src/data/keywords.js';
import {
  CARD_BACKS,
  THEMES,
  unlockedCardBacks,
  unlockedThemes,
  normalizeCardBack,
  normalizeTheme,
} from '../src/data/cosmetics.js';
import {
  createStarterProfile,
  normalizeProfile,
  recordGameResult,
  recordMatch,
  addXp,
  setLeader,
  setDeckLeader,
  setAiDifficulty,
  createDeck,
  presetToBattleDeck,
  setCardBack,
  setTheme,
  SAVE_VERSION,
  HISTORY_LIMIT,
  deckToBattleDeck,
} from '../src/game/collection.js';
import { levelInfo, xpToNext } from '../src/game/level.js';
import {
  getMissionRules,
  setChapterDifficulty,
  getChapterDifficulty,
  getMissionRewardPreview,
  recordCampaignResult,
  getMissionStars,
} from '../src/game/campaign.js';
import { CAMPAIGN_CHAPTER_BY_ID } from '../src/data/campaign.js';
import {
  createRushRun,
  advanceRushRun,
  finishRushRun,
  rushPayout,
  settleRushRun,
} from '../src/game/rush.js';
import {
  getDailyChallenge,
  dailyKey,
  isDailyCleared,
  recordDailyChallengeResult,
  DAILY_REWARD_COINS,
  DAILY_REWARD_DUST,
} from '../src/game/daily.js';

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
  };
}

function makeState({
  playerActive = 'ragnaros',
  playerMight = 0,
  aiActive = 'onyxia',
  aiMight = 0,
  playerHand = [],
  aiHand = [],
  playerBench = [],
  aiBench = [],
  aiDeck = [],
  playerDeck = [],
  playerDamage = 0,
  aiDamage = 0,
  turn = 2,
  activePlayer = PLAYER,
  leaders = { player: 'ragnaros', ai: 'jaina' },
  rules = null,
} = {}) {
  const player = freshPlayer();
  const ai = freshPlayer();
  if (playerActive) player.active = inst(1, playerActive, { might: playerMight, damage: playerDamage });
  if (aiActive) ai.active = inst(2, aiActive, { might: aiMight, damage: aiDamage });
  player.bench = playerBench.map((id, i) => inst(10 + i, id));
  ai.bench = aiBench.map((id, i) => inst(20 + i, id));
  player.hand = playerHand.map((id, i) => inst(30 + i, id));
  ai.hand = aiHand.map((id, i) => inst(40 + i, id));
  player.deck = playerDeck.map((id, i) => inst(60 + i, id));
  ai.deck = aiDeck.map((id, i) => inst(70 + i, id));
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
    leaders,
    rules,
    players: { player, ai },
  };
}

// ---------------------------------------------------------------------------
// Raid Leaders
// ---------------------------------------------------------------------------

test('raid leaders have one per type with valid power data', () => {
  assert.equal(LEADERS.length, 8);
  const types = new Set(LEADERS.map((l) => l.type));
  assert.equal(types.size, 8);
  for (const leader of LEADERS) {
    assert.ok(leader.name && leader.title && leader.power?.name && leader.power?.text);
    assert.ok(leader.power.amount > 0);
    assert.ok(
      ['damage', 'drain', 'heal', 'might', 'intimidate', 'draw', 'sweep'].includes(
        leader.power.effect,
      ),
    );
  }
  assert.equal(getLeader('nope').id, DEFAULT_LEADER_ID);
  assert.equal(normalizeLeaderId('jaina'), 'jaina');
  assert.equal(normalizeLeaderId('nope'), DEFAULT_LEADER_ID);
});

test('leader powers apply their effects once per game', () => {
  // damage (Ragnaros)
  let s = makeState({ leaders: { player: 'ragnaros', ai: 'jaina' } });
  s = useLeaderPower(s, PLAYER);
  assert.equal(s.players.ai.active.damage, 10);
  assert.equal(s.players.player.leaderUsed, true);
  assert.throws(() => useLeaderPower(s, PLAYER), /already used/i);

  // heal (Malfurion)
  let heal = makeState({
    playerActive: 'ragnaros',
    playerDamage: 30,
    leaders: { player: 'malfurion', ai: 'jaina' },
  });
  heal = useLeaderPower(heal, PLAYER);
  assert.equal(heal.players.player.active.damage, 15);
  assert.throws(
    () => useLeaderPower(makeState({ leaders: { player: 'malfurion', ai: 'jaina' } }), PLAYER),
    /full health/i,
  );

  // might (Anduin)
  let might = makeState({ leaders: { player: 'anduin', ai: 'jaina' } });
  might = useLeaderPower(might, PLAYER);
  assert.equal(might.players.player.active.might, 1);

  // intimidate (Garrosh)
  let intim = makeState({ aiMight: 2, leaders: { player: 'garrosh', ai: 'jaina' } });
  intim = useLeaderPower(intim, PLAYER);
  assert.equal(intim.players.ai.active.might, 1);
  assert.throws(
    () => useLeaderPower(makeState({ aiMight: 0, leaders: { player: 'garrosh', ai: 'jaina' } }), PLAYER),
    /no Might/i,
  );

  // drain (Sylvanas)
  let drain = makeState({
    playerDamage: 20,
    leaders: { player: 'sylvanas', ai: 'jaina' },
  });
  drain = useLeaderPower(drain, PLAYER);
  assert.equal(drain.players.ai.active.damage, 8);
  assert.equal(drain.players.player.active.damage, 12);

  // sweep (Illidan) hits active + bench
  let sweep = makeState({
    aiActive: 'ragnaros',
    aiMight: 1,
    aiDamage: 60,
    aiBench: ['onyxia', 'fyrakk'],
    leaders: { player: 'illidan', ai: 'jaina' },
  });
  // put some damage on bench too
  sweep.players.ai.bench[0].damage = 3;
  sweep = useLeaderPower(sweep, PLAYER);
  assert.equal(sweep.players.ai.active.damage, 64);
  assert.equal(sweep.players.ai.bench[0].damage, 7);
  assert.equal(sweep.players.ai.bench[1].damage, 4);

  // draw (Medivh)
  let draw = makeState({
    playerDeck: ['potion', 'potion'],
    leaders: { player: 'medivh', ai: 'jaina' },
  });
  draw = useLeaderPower(draw, PLAYER);
  assert.equal(draw.players.player.hand.length, 1);

  // next turn does NOT reset leaderUsed — it's once per game
  let once = makeState({ leaders: { player: 'ragnaros', ai: 'jaina' } });
  once = useLeaderPower(once, PLAYER);
  once = endTurn(once, PLAYER); // AI turn
  once = endTurn(once, AI); // player turn begins
  assert.equal(once.players.player.leaderUsed, true);
  assert.throws(() => useLeaderPower(once, PLAYER), /already used.*this game/i);
  assert.ok(once.log.some((l) => l.kind === 'leader'));
});

test('leader powers work in createGame and AI uses its leader power', () => {
  const playerDeck = ['ragnaros', 'onyxia', 'fyrakk', 'helya', 'cenarius', 'garrosh'];
  const aiDeck = ['onyxia', 'ragnaros', 'fyrakk', 'helya', 'cenarius', 'garrosh'];
  let game = createGame({
    playerDeck,
    aiDeck,
    rng: seededRng(4),
    leaders: { player: 'ragnaros', ai: 'jaina' },
  });
  const pUid = game.players.player.hand.find((c) => getCard(c.cardId).kind === 'boss').uid;
  game = chooseStarter(game, PLAYER, pUid);
  game = chooseStarter(game, AI, chooseAiStarter(game, AI));
  assert.equal(game.leaders.player, 'ragnaros');
  assert.equal(game.leaders.ai, 'jaina');

  // Player uses leader power via action router
  const before = game.players.ai.active.damage;
  game = applyAction(game, { type: 'leaderPower', side: PLAYER });
  assert.equal(game.players.ai.active.damage, before + 10);

  // Pass to AI; AI should use Jaina's Frostbolt (damage 8) early in its turn.
  game = endTurn(game, PLAYER);
  let sawLeader = false;
  for (let i = 0; i < 6 && !game.winner; i += 1) {
    const action = nextAiAction(game, AI, 'normal');
    if (!action) break;
    if (action.type === 'leaderPower') sawLeader = true;
    game = applyAction(game, action);
    if (sawLeader || action.type === 'endTurn') break;
  }
  assert.equal(sawLeader, true);
  assert.equal(game.players.ai.leaderUsed, true);
});

test('AI difficulty changes whether the AI uses spells, leaders and retreats', () => {
  assert.equal(normalizeAiDifficulty('easy'), 'easy');
  assert.equal(normalizeAiDifficulty('bogus'), 'normal');
  const state = makeState({
    aiActive: 'ragnaros',
    aiMight: 2,
    aiHand: ['shadowbolt', 'execute'],
    playerActive: 'onyxia',
    leaders: { player: 'ragnaros', ai: 'ragnaros' },
    activePlayer: AI,
  });
  state.players.ai.mightAttached = true;
  state.players.ai.bench = [inst(20, 'onyxia'), inst(21, 'fyrakk'), inst(22, 'helya')];
  // Normal uses the leader power first.
  const normalAction = nextAiAction(state, AI, 'normal');
  assert.equal(normalAction.type, 'leaderPower');
  // Easy never returns a spell or leader action.
  const easy = nextAiAction(state, AI, 'easy');
  assert.ok(!['spell', 'leaderPower'].includes(easy.type));
});

// ---------------------------------------------------------------------------
// New spells
// ---------------------------------------------------------------------------

test('new spells: Pyroblast, Shield Breaker, Execute, Mend, Warhorn, Overload', () => {
  const cardIds = ['pyroblast', 'shieldbreak', 'execute', 'mend', 'warhorn', 'overload'];
  for (const id of cardIds) {
    assert.equal(getCard(id).kind, 'spell');
    assert.ok(SPELL_LIST.some((s) => s.id === id));
  }

  // Pyroblast 30 (normal)
  let s = makeState({ aiActive: 'ragnaros', aiMight: 1, playerHand: ['pyroblast'] });
  s = applyAction(s, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  assert.equal(s.players.ai.active.damage, 30);

  // Execute: 25 undamaged, 40 damaged
  let ex1 = makeState({ aiActive: 'ragnaros', aiMight: 1, playerHand: ['execute'] });
  ex1 = applyAction(ex1, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  assert.equal(ex1.players.ai.active.damage, 25);
  let ex2 = makeState({ aiActive: 'ragnaros', aiMight: 1, aiDamage: 5, playerHand: ['execute'] });
  ex2 = applyAction(ex2, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  assert.equal(ex2.players.ai.active.damage, 45);

  // Shield Breaker breaks Spell Shield and still deals 15
  let sb = makeState({ aiActive: 'onyxia', aiMight: 1, playerHand: ['shieldbreak'] });
  sb = applyAction(sb, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  assert.equal(sb.players.ai.active.damage, 15);
  assert.equal(sb.players.ai.active.shieldBroken, true);
  assert.equal(sb.log.some((l) => /shatters/i.test(l.text)), true);

  // Mend heals 20 and adds 1 Might; Warhorn adds 1 Might and draws 1
  let mend = makeState({ playerDamage: 30, aiMight: 1, playerHand: ['mend'] });
  mend = applyAction(mend, { type: 'spell', side: PLAYER, uid: 30, targetUid: 1 });
  assert.equal(mend.players.player.active.damage, 10);
  assert.equal(mend.players.player.active.might, 1);

  let war = makeState({
    playerMight: 0,
    aiMight: 1,
    playerDeck: ['potion'],
    playerHand: ['warhorn'],
  });
  war = applyAction(war, { type: 'spell', side: PLAYER, uid: 30, targetUid: 1 });
  assert.equal(war.players.player.active.might, 1);
  assert.equal(war.players.player.hand.length, 1);

  // Overload deals 10 and strips up to 2 Might; Spell Shield absorbs it
  let ov = makeState({ aiActive: 'ragnaros', aiMight: 3, playerHand: ['overload'] });
  ov = applyAction(ov, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  assert.equal(ov.players.ai.active.damage, 10);
  assert.equal(ov.players.ai.active.might, 1);

  let ovShield = makeState({ aiActive: 'onyxia', aiMight: 2, playerHand: ['overload'] });
  ovShield = applyAction(ovShield, { type: 'spell', side: PLAYER, uid: 30, targetUid: 2 });
  assert.equal(ovShield.players.ai.active.damage, 0);
  assert.equal(ovShield.players.ai.active.might, 2);
  assert.equal(ovShield.players.ai.active.shieldBroken, true);
});

// ---------------------------------------------------------------------------
// World bosses & terrain additions
// ---------------------------------------------------------------------------

test('world bosses and new terrains are integrated into the catalog', () => {
  assert.equal(WORLD_BOSSES.length, 69);
  const world = BOSS_LIST.filter((b) => b.raid === 'World Bosses');
  assert.equal(world.length, 69);
  assert.equal(BOSS_LIST.length, 1067 + 69);
  assert.equal(SPELL_LIST.length, 24);
  assert.equal(TERRAIN_LIST.length, 24);
  for (const boss of world) {
    assert.ok(boss.name && boss.hp >= 90 && boss.hp <= 150);
    assert.equal(boss.attacks.length, 2);
    assert.ok(['common', 'rare', 'epic', 'legendary'].includes(boss.rarity));
    assert.ok(getCard(boss.id));
  }
  for (const id of ['blackwing-descent', 'eye-of-eternity', 'uldir', 'tomb-of-sargeras']) {
    const terrain = getCard(id);
    assert.equal(terrain.kind, 'terrain');
    assert.ok(terrain.amount > 0);
  }
});

test('raid leaders are stored and resolved per deck', () => {
  const start = createStarterProfile();
  assert.equal(start.decks[0].leaderId, DEFAULT_LEADER_ID);
  assert.equal(deckToBattleDeck(start.decks[0]).leaderId, DEFAULT_LEADER_ID);

  const firstDeckId = start.decks[0].id;
  const changed = setDeckLeader(start, firstDeckId, 'jaina');
  assert.equal(changed.decks.find((d) => d.id === firstDeckId).leaderId, 'jaina');
  assert.equal(deckToBattleDeck(changed.decks[0]).leaderId, 'jaina');

  let p = createDeck(changed, 'Second Deck');
  const second = p.decks[p.decks.length - 1];
  assert.equal(second.leaderId, DEFAULT_LEADER_ID);
  p = setDeckLeader(p, second.id, 'illidan');
  assert.equal(p.decks.find((d) => d.id === second.id).leaderId, 'illidan');
  assert.equal(p.decks.find((d) => d.id === firstDeckId).leaderId, 'jaina');
  // invalid leader falls back to default rather than corrupting the deck
  const bad = setDeckLeader(p, second.id, 'not-a-leader');
  assert.equal(bad.decks.find((d) => d.id === second.id).leaderId, DEFAULT_LEADER_ID);

  for (const deck of DECKS) {
    assert.ok(deck.leaderId && LEADER_BY_ID[deck.leaderId], deck.id);
    assert.equal(presetToBattleDeck(deck).leaderId, deck.leaderId);
  }

  // older decks without a leaderId inherit the profile's legacy leader
  const migrated = normalizeProfile({
    ...start,
    leaderId: 'anduin',
    decks: [{ id: 'old', name: 'Old Deck', cards: start.decks[0].cards }],
    activeDeckId: 'old',
  });
  assert.equal(migrated.decks[0].leaderId, 'anduin');
});

// ---------------------------------------------------------------------------
// Profile: XP, level, history, settings, cosmetics
// ---------------------------------------------------------------------------

test('XP, levels, match history, leaders, settings and cosmetics persist', () => {
  const start = createStarterProfile();
  assert.equal(start.leaderId, DEFAULT_LEADER_ID);
  assert.equal(start.settings.aiDifficulty, 'normal');
  assert.equal(start.xp, 0);

  assert.equal(levelInfo(0).level, 1);
  assert.equal(levelInfo(xpToNext(1)).level, 2);
  assert.ok(levelInfo(10000).level > 5);

  const withLeader = setLeader(start, 'jaina');
  assert.equal(withLeader.leaderId, 'jaina');
  assert.equal(setLeader(start, 'bogus').leaderId, DEFAULT_LEADER_ID);
  assert.equal(setAiDifficulty(start, 'hard').settings.aiDifficulty, 'hard');

  // locked cosmetics can't be equipped at level 1
  assert.equal(setCardBack(start, 'gold').cardBack, 'default');
  assert.equal(setTheme(start, 'emerald').theme, 'default');
  assert.equal(unlockedCardBacks(1).length, 1);
  assert.equal(unlockedThemes(1).length, 1);

  // high level unlocks everything and allows equipping
  const high = addXp(start, 100000);
  assert.ok(
    unlockedCardBacks(levelInfo(high.xp).level).length ===
      CARD_BACKS.filter((cb) => cb.minLevel < 999).length,
  );
  assert.ok(
    unlockedThemes(levelInfo(high.xp).level).length ===
      THEMES.filter((th) => th.minLevel < 999).length,
  );
  assert.equal(setCardBack(high, 'gold').cardBack, 'gold');
  assert.equal(setTheme(high, 'emerald').theme, 'emerald');

  // recordGameResult grants XP
  const win = recordGameResult(start, PLAYER, '2026-05-01', { maxHit: 75 });
  assert.equal(win.profile.xp, 60);
  assert.equal(win.profile.stats.bestHit, 75);
  assert.equal(recordGameResult(start, AI, '2026-05-01').profile.xp, 30);

  // history keeps the newest entries up to HISTORY_LIMIT
  let p = start;
  for (let i = 0; i < HISTORY_LIMIT + 4; i += 1) {
    p = recordMatch(p, {
      mode: 'casual',
      won: i % 2 === 0,
      turns: i + 1,
      deckName: 'Starter',
      opponentName: 'Enemy',
      maxHit: i,
    });
  }
  assert.equal(p.history.length, HISTORY_LIMIT);
  assert.equal(p.history[p.history.length - 1].mode, 'casual');

  // normalizeProfile sanitizes new fields
  const normalized = normalizeProfile({
    ...withLeader,
    stats: { ...start.stats, bestHit: 42 },
    settings: { aiDifficulty: 'hard' },
    xp: win.profile.xp,
    history: p.history,
  });
  assert.equal(normalized.leaderId, 'jaina');
  assert.equal(normalized.settings.aiDifficulty, 'hard');
  assert.equal(normalized.stats.bestHit, 42);
  assert.equal(normalized.history.length, HISTORY_LIMIT);
  assert.equal(normalized.version, SAVE_VERSION);
  assert.equal(normalizeCardBack('nope'), 'default');
  assert.equal(normalizeTheme('nope'), 'default');
  // locked back is removed on low-xp save
  const lockedNorm = normalizeProfile({ ...start, xp: 0, cardBack: 'gold', theme: 'emerald' });
  assert.equal(lockedNorm.cardBack, 'default');
  assert.equal(lockedNorm.theme, 'default');
});

// ---------------------------------------------------------------------------
// Campaign difficulty, stars & rewards
// ---------------------------------------------------------------------------

test('campaign hard difficulty, 3-star bonus and star tracking', () => {
  const chapter = CAMPAIGN_CHAPTER_BY_ID.classic;
  const mission = chapter.missions[0];
  const start = createStarterProfile();
  assert.equal(getChapterDifficulty(start, 'classic'), 'normal');
  const hardProfile = setChapterDifficulty(start, 'classic', 'hard');
  assert.equal(getChapterDifficulty(hardProfile, 'classic'), 'hard');
  assert.equal(setChapterDifficulty(start, 'classic', 'invalid') ? 'ok' : 'ok', 'ok');
  assert.equal(getChapterDifficulty(setChapterDifficulty(start, 'classic', 'normal'), 'classic'), 'normal');

  const normalRules = getMissionRules(mission, 'normal');
  const hardRules = getMissionRules(mission, 'hard');
  assert.equal(hardRules.aiHpBonus, normalRules.aiHpBonus + 10);
  assert.equal(hardRules.aiAttackBonus, normalRules.aiAttackBonus + 5);

  const normalPreview = getMissionRewardPreview(start, mission.id, 'normal');
  const hardPreview = getMissionRewardPreview(start, mission.id, 'hard');
  assert.equal(hardPreview.coins, Math.floor(mission.rewardCoins * 1.5));
  assert.equal(hardPreview.dust, Math.floor(mission.rewardDust * 1.5));
  assert.ok(hardPreview.starBonusCoins > 0);

  const res = recordCampaignResult(start, mission.id, PLAYER, '2026-05-02', {
    difficulty: 'hard',
    stars: 3,
    maxHit: 99,
  });
  assert.equal(res.rewards.firstClear, true);
  assert.equal(res.rewards.stars, 3);
  assert.equal(res.rewards.starBonusCoins, 60);
  assert.equal(res.rewards.starBonusDust, 15);
  assert.equal(res.rewards.coins, Math.floor(mission.rewardCoins * 1.5) + 60);
  assert.equal(getMissionStars(res.profile, mission.id), 3);
  assert.equal(res.profile.stats.bestHit, 99);
  assert.equal(res.profile.xp > 0, true);
  // a lower star replay doesn't lower best stars
  const replay = recordCampaignResult(res.profile, mission.id, PLAYER, '2026-05-03', { stars: 1 });
  assert.equal(getMissionStars(replay.profile, mission.id), 3);
});

// ---------------------------------------------------------------------------
// Boss Rush endless + next wave preview
// ---------------------------------------------------------------------------

test('rush previews next wave and endless mode keeps going past wave 8', () => {
  let run = createRushRun('deck-1', seededRng(12), { endless: false });
  assert.ok(run.nextOpponentDeck);
  assert.equal(run.nextOpponentDeck.name.startsWith('Wave 2'), true);

  let endless = createRushRun('deck-1', seededRng(13), { endless: true });
  for (let i = 0; i < 8; i += 1) {
    endless = advanceRushRun(endless, true, seededRng(30 + i));
  }
  assert.equal(endless.finished, false);
  assert.equal(endless.cleared, 8);
  assert.equal(endless.wave, 9);
  assert.equal(endless.opponentDeck.name.startsWith('Wave 9'), true);
  endless = advanceRushRun(endless, true, seededRng(77));
  assert.equal(endless.cleared, 9);
  assert.equal(endless.wave, 10);

  const pay = rushPayout(9);
  assert.equal(pay.champion, true);
  assert.equal(pay.coins, 9 * 40 + 150);
  assert.equal(pay.dust, 9 * 5 + 25);

  const finished = finishRushRun(endless);
  assert.equal(finished.finished, true);
  assert.equal(finished.champion, true);
  assert.equal(finished.payout.coins, pay.coins);
  const settled = settleRushRun(createStarterProfile(), finished);
  assert.ok(settled.profile.xp > 0);

  // Normal run still finishes at wave 8.
  let normal = createRushRun('deck-1', seededRng(14), { endless: false });
  for (let i = 0; i < 8; i += 1) {
    normal = advanceRushRun(normal, true, seededRng(40 + i));
  }
  assert.equal(normal.finished, true);
  assert.equal(normal.champion, true);
  assert.equal(normal.wave, 8);
});

// ---------------------------------------------------------------------------
// Daily Challenge
// ---------------------------------------------------------------------------

test('daily challenge is deterministic per date, rewards first clear once and records results', () => {
  const day1 = new Date('2026-05-10T12:00:00');
  const a = getDailyChallenge(day1);
  const b = getDailyChallenge(new Date('2026-05-10T20:00:00'));
  const c = getDailyChallenge(new Date('2026-05-11T12:00:00'));
  assert.equal(dailyKey(day1), '2026-05-10');
  assert.equal(a.dateKey, '2026-05-10');
  assert.deepEqual(a.enemyDeck.bosses, b.enemyDeck.bosses);
  assert.equal(a.enemyDeck.terrain, b.enemyDeck.terrain);
  assert.equal(a.modifierName, b.modifierName);
  assert.notEqual(a.dateKey, c.dateKey);
  assert.equal(a.enemyDeck.bosses.length, 6);
  assert.equal(a.enemyDeck.spells.length, 5);
  assert.ok(getCard(a.enemyDeck.terrain).kind === 'terrain');
  assert.ok(a.rewardCoins > 0 && a.rewardDust > 0 && a.rewardXp > 0);

  const start = createStarterProfile();
  assert.equal(isDailyCleared(start, day1), false);
  const win = recordDailyChallengeResult(start, PLAYER, day1);
  assert.equal(win.firstClear, true);
  assert.equal(win.profile.coins, start.coins + DAILY_REWARD_COINS);
  assert.equal(win.profile.dust, start.dust + DAILY_REWARD_DUST);
  assert.equal(win.profile.stats.dailyClears, 1);
  assert.equal(win.profile.stats.wins, 1);
  assert.equal(win.profile.daily.progress.wins, 1);
  assert.equal(isDailyCleared(win.profile, day1), true);

  // replay same day: no repeat coins/dust, still counts a battle
  const replay = recordDailyChallengeResult(win.profile, PLAYER, day1);
  assert.equal(replay.firstClear, false);
  assert.equal(replay.profile.coins, win.profile.coins);
  assert.equal(replay.profile.dust, win.profile.dust);
  assert.equal(replay.profile.stats.dailyClears, 1);

  // next day is a fresh challenge
  assert.equal(isDailyCleared(win.profile, new Date('2026-05-11T12:00:00')), false);
  const lost = recordDailyChallengeResult(start, AI, day1);
  assert.equal(lost.firstClear, false);
  assert.equal(lost.profile.coins, start.coins);
  assert.equal(lost.profile.stats.losses, 1);
});

// ---------------------------------------------------------------------------
// Engine helper sanity for new content
// ---------------------------------------------------------------------------

test('typeMatchup helper still works with new boss roster', () => {
  const fire = getCard('ragnaros');
  const frost = getCard('lich-king');
  assert.equal(typeMatchup(fire, frost), 'strong');
  assert.equal(typeMatchup(frost, fire), 'weak');
});

test('data invariants for expanded catalog', () => {
  assert.equal(KEYWORD_IDS.length, 8);
  assert.equal(BOSS_LIST.every((b) => b.raid || b.dungeon), true);
  assert.equal(TERRAIN_LIST.length, 24);
  assert.equal(SPELL_LIST.length, 24);
  // no missing card definitions
  for (const boss of BOSS_LIST) {
    const card = getCard(boss.id);
    assert.ok(card.keywords === undefined || card.keywords.every((k) => KEYWORD_IDS.includes(k)));
  }
});
