import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  PLAYER,
  AI,
  createGame,
  chooseStarter,
  playBoss,
  playSpell,
  retreat,
  endTurn,
  previewAttack,
  effectiveHp,
  maxHp,
  hasActiveShield,
  tauntBlocksSwitch,
  typeMatchup,
} from '../src/game/engine.js';
import { chooseAiStarter } from '../src/game/ai.js';
import {
  getCard,
  BOSS_LIST,
  CARDS,
} from '../src/data/cards.js';
import { ARENAS, ARENA_BY_ID } from '../src/data/arenas.js';
import { KEYWORDS, KEYWORD_IDS, hasKeyword } from '../src/data/keywords.js';
import {
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_CHAPTER_BY_ID,
  CAMPAIGN_MISSIONS,
  CAMPAIGN_MISSION_IDS,
} from '../src/data/campaign.js';
import {
  isChapterUnlocked,
  isMissionUnlocked,
  getCampaignProgress,
  getMissionRewardPreview,
  getCampaignTotals,
  recordCampaignResult,
} from '../src/game/campaign.js';
import {
  RUSH_MAX_WAVES,
  RUSH_COIN_PER_WAVE,
  RUSH_DUST_PER_WAVE,
  RUSH_CHAMPION_BONUS,
  RUSH_CHAMPION_DUST,
  rushPayout,
  rushWaveRules,
  rushModifierText,
  generateRushOpponent,
  createRushRun,
  finishRushRun,
  advanceRushRun,
  settleRushRun,
} from '../src/game/rush.js';
import {
  getAchievementsState,
  claimAchievement,
  getUnlockedTitles,
  equipTitle,
  metricValue,
} from '../src/game/achievements.js';
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID } from '../src/data/achievements.js';
import {
  createStarterProfile,
  normalizeProfile,
  recordGameResult,
  SAVE_VERSION,
} from '../src/game/collection.js';
import { SPELL_IDS, TERRAIN_IDS } from '../src/data/cards.js';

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
  aiActive = 'onyxia',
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
    player.active = inst(1, playerActive, { might: playerMight, damage: playerDamage });
  }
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
    players: { player, ai },
  };
}

// ---------------------------------------------------------------------------
// Boss keywords
// ---------------------------------------------------------------------------

test('boss keywords are valid and spread across the roster', () => {
  const counts = Object.fromEntries(KEYWORD_IDS.map((id) => [id, 0]));
  let withKeyword = 0;
  for (const boss of BOSS_LIST) {
    if (!boss.keywords) continue;
    withKeyword += 1;
    assert.ok(Array.isArray(boss.keywords));
    for (const kw of boss.keywords) {
      assert.ok(KEYWORDS[kw], `${boss.id} has unknown keyword ${kw}`);
      counts[kw] += 1;
    }
    if (hasKeyword(boss, 'battlecry')) {
      assert.ok(boss.battlecry, `${boss.id} battlecry needs data`);
      assert.ok(['might', 'damage', 'draw', 'heal'].includes(boss.battlecry.effect));
      assert.ok(boss.battlecry.amount > 0);
    }
  }
  assert.ok(withKeyword > 150);
  for (const kw of KEYWORD_IDS) assert.ok(counts[kw] > 20, `${kw} has ${counts[kw]}`);
  // Starter / iconic bosses have hand-picked keywords
  assert.ok(hasKeyword(getCard('ragnaros'), 'enrage'));
  assert.ok(hasKeyword(getCard('onyxia'), 'spellshield'));
  assert.ok(hasKeyword(getCard('lich-king'), 'taunt'));
  assert.ok(hasKeyword(getCard('helya'), 'regenerate'));
  assert.ok(hasKeyword(getCard('illidan'), 'battlecry'));
});

test('battlecry triggers when a boss is played', () => {
  // Illidan: Battlecry: Gain 1 Might
  let s = makeState({ playerActive: 'ragnaros', playerHand: ['illidan'] });
  s = playBoss(s, PLAYER, 30);
  assert.equal(s.players.player.bench[0].cardId, 'illidan');
  assert.equal(s.players.player.bench[0].might, 1);
  assert.ok(s.log.some((l) => /Battlecry/i.test(l.text)));

  // Sire Denathrius: Battlecry: Deal 15 damage to the enemy active boss
  let d = makeState({ playerActive: null, playerHand: ['denathrius'], aiActive: 'onyxia' });
  d = playBoss(d, PLAYER, 30);
  assert.equal(d.players.player.active.cardId, 'denathrius');
  assert.equal(d.players.ai.active.damage, 15);
});

test('enrage adds +10 attack damage only while damaged', () => {
  const healthy = makeState({ playerActive: 'ragnaros', playerMight: 1, aiActive: 'onyxia' });
  assert.equal(previewAttack(healthy, PLAYER, 0).damage, 35); // 30 + Ferocious 5
  assert.equal(previewAttack(healthy, PLAYER, 0).enrageBonus, 0);

  const hurt = makeState({
    playerActive: 'ragnaros',
    playerMight: 1,
    aiActive: 'onyxia',
    playerDamage: 10,
  });
  const pv = previewAttack(hurt, PLAYER, 0);
  assert.equal(pv.enrageBonus, 10);
  assert.equal(pv.damage, 45); // 30 + Ferocious 5 + Enrage 10
});

test('regenerate heals 10 HP at the start of the owner turn', () => {
  let s = makeState({
    playerActive: 'helya',
    playerDamage: 37,
    aiActive: 'onyxia',
    activePlayer: PLAYER,
  });
  s = endTurn(s, PLAYER); // AI turn begins
  s = endTurn(s, AI); // player turn begins -> Helya regenerates
  assert.equal(s.activePlayer, PLAYER);
  assert.equal(s.players.player.active.damage, 27);
  assert.ok(s.log.some((l) => /regenerates 10 HP/i.test(l.text)));
});

test('momentum grants +1 Might at the start of the owner turn', () => {
  const withMomentum = BOSS_LIST.find((b) => hasKeyword(b, 'momentum'));
  assert.ok(withMomentum);
  let s = makeState({ playerActive: withMomentum.id, aiActive: 'onyxia', activePlayer: PLAYER });
  s = endTurn(s, PLAYER); // AI turn
  s = endTurn(s, AI); // player turn begins -> Momentum triggers
  assert.equal(s.players.player.active.might, 1);
  assert.ok(s.log.some((l) => /Momentum/i.test(l.text)));

  let muted = makeState({ playerActive: withMomentum.id, aiActive: 'onyxia', activePlayer: PLAYER });
  muted.players.player.active.silenced = true;
  muted = endTurn(muted, PLAYER);
  muted = endTurn(muted, AI);
  assert.equal(muted.players.player.active.might, 0);
});

test('taunt blocks enemy retreat and Shadowstep switching', () => {
  const s = makeState({
    playerActive: 'ragnaros',
    playerMight: 1,
    playerBench: ['onyxia'],
    playerHand: ['shadowstep'],
    aiActive: 'garrosh',
  });
  assert.equal(tauntBlocksSwitch(s, PLAYER), true);
  assert.throws(() => retreat(s, PLAYER, 10), /Taunt/i);
  assert.throws(() => playSpell(s, PLAYER, 30, 10), /Taunt/i);

  const open = makeState({
    playerActive: 'ragnaros',
    playerMight: 1,
    playerBench: ['onyxia'],
    aiActive: 'jaina',
  });
  assert.equal(tauntBlocksSwitch(open, PLAYER), false);
  assert.doesNotThrow(() => retreat(open, PLAYER, 10));
});

test('spell shield negates the first targeted enemy spell, then breaks', () => {
  let s = makeState({
    playerActive: 'ragnaros',
    aiActive: 'onyxia',
    playerHand: ['shadowbolt'],
  });
  assert.equal(hasActiveShield(s.players.ai.active), true);
  s = playSpell(s, PLAYER, 30, 2);
  assert.equal(s.players.ai.active.damage, 0);
  assert.equal(s.players.ai.active.shieldBroken, true);
  assert.equal(hasActiveShield(s.players.ai.active), false);
  assert.ok(s.log.some((l) => /Spell Shield absorbs/i.test(l.text)));

  const broken = makeState({
    playerActive: 'ragnaros',
    aiActive: 'onyxia',
    playerHand: ['shadowbolt'],
  });
  broken.players.ai.active.shieldBroken = true;
  const after = playSpell(broken, PLAYER, 30, 2);
  assert.equal(after.players.ai.active.damage, 20);
});

test('bench matchup helper identifies strong, weak and neutral type pairs', () => {
  const fire = getCard('ragnaros'); // Fire, strong vs Frost, weak to Physical
  const frost = getCard('lich-king'); // Frost
  const physical = getCard('chief-corewright-kasreth'); // Physical
  const arcane = getCard('algalon'); // Arcane (neutral vs Fire)
  assert.equal(typeMatchup(fire, frost), 'strong');
  assert.equal(typeMatchup(frost, fire), 'weak');
  assert.equal(typeMatchup(fire, physical), 'weak');
  assert.equal(typeMatchup(physical, fire), 'strong');
  assert.equal(typeMatchup(fire, arcane), null);
  assert.equal(typeMatchup(fire, fire), null);
  assert.equal(typeMatchup(fire, null), null);
});

// ---------------------------------------------------------------------------
// Rules modifiers
// ---------------------------------------------------------------------------

test('battle rules apply HP, attack and starting Might bonuses', () => {
  const rules = {
    playerHpBonus: 10,
    playerAttackBonus: 5,
    aiHpBonus: 20,
    aiAttackBonus: 10,
    aiStartMight: 1,
  };
  const playerDeck = ['ragnaros', 'onyxia', 'fyrakk', 'helya', 'cenarius', 'garrosh'];
  const aiDeck = ['onyxia', 'ragnaros', 'fyrakk', 'helya', 'cenarius', 'garrosh'];
  let game = createGame({
    playerDeck,
    aiDeck,
    rng: seededRng(5),
    rules,
  });
  assert.deepEqual(game.rules.player, { hpBonus: 10, attackBonus: 5, startMight: 0 });
  assert.deepEqual(game.rules.ai, { hpBonus: 20, attackBonus: 10, startMight: 1 });

  const playerStarter = game.players.player.hand.find((c) => getCard(c.cardId).kind === 'boss');
  game = chooseStarter(game, PLAYER, playerStarter.uid);
  const aiUid = chooseAiStarter(game, AI);
  game = chooseStarter(game, AI, aiUid);

  assert.equal(game.players.ai.active.might, 1);
  assert.equal(maxHp(game.players.ai.active), getCard(game.players.ai.active.cardId).hp + 20);
  assert.equal(effectiveHp(game.players.ai.active), maxHp(game.players.ai.active));
  assert.equal(maxHp(game.players.player.active), getCard(game.players.player.active.cardId).hp + 10);

  const pv = previewAttack(game, AI, 0);
  assert.equal(pv.ruleBonus, 10);
  assert.ok(pv.bonus >= 10);
});

// ---------------------------------------------------------------------------
// Campaign data & progression
// ---------------------------------------------------------------------------

test('campaign has 12 chapters x 4 deterministic preset missions', () => {
  assert.equal(CAMPAIGN_CHAPTERS.length, 12);
  assert.equal(CAMPAIGN_MISSIONS.length, 48);
  assert.equal(new Set(CAMPAIGN_MISSION_IDS).size, 48);
  for (const chapter of CAMPAIGN_CHAPTERS) {
    assert.equal(chapter.missions.length, 4);
    assert.ok(ARENAS.some((a) => a.id === chapter.terrainId));
    assert.ok(CARDS[chapter.rewardCardId], `${chapter.id} reward card`);
    assert.equal(getCard(chapter.rewardCardId).kind, 'boss');
    for (const mission of chapter.missions) {
      assert.equal(mission.enemyDeck.bosses.length, 6);
      assert.equal(new Set(mission.enemyDeck.bosses).size, 6);
      assert.equal(mission.enemyDeck.spells.length, 5);
      for (const id of mission.enemyDeck.bosses) assert.equal(getCard(id).kind, 'boss');
      for (const id of mission.enemyDeck.spells) assert.equal(getCard(id).kind, 'spell');
      assert.ok(TERRAIN_IDS.includes(mission.enemyDeck.terrain));
      assert.ok(mission.rewardCoins > 0 && mission.rewardDust > 0);
    }
    // final mission has all three modifiers, earlier ones vary
    assert.deepEqual(chapter.missions[0].rules, {});
    assert.equal(chapter.missions[1].rules.aiHpBonus, 15);
    assert.equal(chapter.missions[2].rules.aiAttackBonus, 10);
    assert.equal(chapter.missions[3].rules.aiHpBonus, 25);
    assert.equal(chapter.missions[3].rules.aiStartMight, 1);
  }
});

test('campaign unlocks chapters in order and rewards first clears + chapter card', () => {
  const start = createStarterProfile();
  assert.equal(isChapterUnlocked(start, 'classic'), true);
  assert.equal(isChapterUnlocked(start, 'tbc'), false);
  assert.equal(isMissionUnlocked(start, 'classic-1'), true);
  assert.equal(isMissionUnlocked(start, 'classic-2'), false);
  assert.equal(isMissionUnlocked(start, 'tbc-1'), false);

  const preview = getMissionRewardPreview(start, 'classic-1');
  assert.equal(preview.firstClear, true);
  assert.ok(preview.coins > 0);

  const first = recordCampaignResult(start, 'classic-1', PLAYER, '2026-04-01');
  assert.equal(first.rewards.firstClear, true);
  assert.equal(first.profile.coins, start.coins + first.rewards.coins);
  assert.equal(first.profile.daily.progress.wins, 1);
  assert.equal(isMissionUnlocked(first.profile, 'classic-2'), true);

  // a loss records stats but no coins and does not clear
  const lost = recordCampaignResult(first.profile, 'classic-2', AI, '2026-04-01');
  assert.equal(lost.profile.coins, first.profile.coins);
  assert.equal(lost.profile.stats.losses, start.stats.losses + 1);
  assert.equal(isMissionUnlocked(lost.profile, 'classic-3'), false);

  const classic = CAMPAIGN_CHAPTER_BY_ID.classic;
  let profile = first.profile;
  let last;
  for (const id of ['classic-2', 'classic-3', 'classic-4']) {
    last = recordCampaignResult(profile, id, PLAYER, '2026-04-02');
    profile = last.profile;
  }
  assert.equal(last.rewards.chapterComplete, true);
  assert.equal(last.rewards.cardId, classic.rewardCardId);
  assert.equal(
    last.profile.collection[classic.rewardCardId],
    (start.collection[classic.rewardCardId] || 0) + 1,
  );
  assert.equal(getCampaignProgress(profile, 'classic').complete, true);
  assert.equal(isChapterUnlocked(profile, 'tbc'), true);
  assert.equal(isMissionUnlocked(profile, 'tbc-1'), true);

  // replaying a cleared mission gives no first-clear coins
  const replay = recordCampaignResult(profile, 'classic-1', PLAYER, '2026-04-03');
  assert.equal(replay.rewards.firstClear, false);
  assert.equal(replay.rewards.coins, 0);
  assert.equal(replay.profile.coins, profile.coins);

  const totals = getCampaignTotals(profile);
  assert.equal(totals.missionsCleared, 4);
  assert.equal(totals.chaptersComplete, 1);
});

// ---------------------------------------------------------------------------
// Boss Rush
// ---------------------------------------------------------------------------

test('rush payouts and wave scaling follow the schedule', () => {
  assert.equal(RUSH_MAX_WAVES, 8);
  assert.deepEqual(rushPayout(0), { cleared: 0, coins: 0, dust: 0, champion: false });
  assert.deepEqual(rushPayout(4), {
    cleared: 4,
    coins: 4 * RUSH_COIN_PER_WAVE,
    dust: 4 * RUSH_DUST_PER_WAVE,
    champion: false,
  });
  assert.deepEqual(rushPayout(8), {
    cleared: 8,
    coins: 8 * RUSH_COIN_PER_WAVE + RUSH_CHAMPION_BONUS,
    dust: 8 * RUSH_DUST_PER_WAVE + RUSH_CHAMPION_DUST,
    champion: true,
  });
  assert.deepEqual(rushWaveRules(1), { aiHpBonus: 0, aiAttackBonus: 0 });
  assert.deepEqual(rushWaveRules(5), { aiHpBonus: 20, aiAttackBonus: 10 });
  assert.deepEqual(rushWaveRules(8), { aiHpBonus: 35, aiAttackBonus: 15 });
  assert.match(rushModifierText(5), /\+20 enemy HP/);
  assert.equal(rushModifierText(1), 'Standard stats');
});

test('rush opponents are valid decks and waves advance/finish correctly', () => {
  const opp = generateRushOpponent(2, seededRng(9));
  assert.equal(opp.bosses.length, 6);
  assert.equal(new Set(opp.bosses).size, 6);
  assert.equal(opp.spells.length, 5);
  assert.ok(TERRAIN_IDS.includes(opp.terrain));
  assert.equal(opp.name.startsWith('Wave 2'), true);

  let run = createRushRun('deck-1', seededRng(7));
  assert.equal(run.wave, 1);
  assert.equal(run.cleared, 0);
  assert.equal(run.finished, false);
  assert.equal(run.opponentDeck.bosses.length, 6);

  run = advanceRushRun(run, true, seededRng(8));
  assert.deepEqual([run.wave, run.cleared, run.finished], [2, 1, false]);
  assert.equal(run.opponentDeck.name.startsWith('Wave 2'), true);
  assert.deepEqual(run.waveRules, rushWaveRules(2));

  const lost = advanceRushRun(run, false, seededRng(10));
  assert.equal(lost.finished, true);
  assert.equal(lost.champion, false);
  assert.equal(lost.cleared, 1);
  assert.equal(lost.payout.coins, RUSH_COIN_PER_WAVE);

  let champion = createRushRun('deck-1', seededRng(11));
  for (let i = 0; i < RUSH_MAX_WAVES; i += 1) {
    champion = advanceRushRun(champion, true, seededRng(20 + i));
  }
  assert.equal(champion.finished, true);
  assert.equal(champion.champion, true);
  assert.equal(champion.cleared, RUSH_MAX_WAVES);
  assert.equal(champion.payout.coins, 8 * RUSH_COIN_PER_WAVE + RUSH_CHAMPION_BONUS);
  assert.equal(champion.payout.dust, 8 * RUSH_DUST_PER_WAVE + RUSH_CHAMPION_DUST);
});

test('rush payout settles once and tracks best streak', () => {
  const start = createStarterProfile();
  let run = createRushRun('deck-1', seededRng(3));
  run = advanceRushRun(run, true, seededRng(4));
  run = advanceRushRun(run, true, seededRng(5));
  const finished = finishRushRun(run);
  assert.equal(finished.finished, true);
  assert.equal(finished.payout.coins, 2 * RUSH_COIN_PER_WAVE);

  const settled = settleRushRun(start, finished);
  assert.equal(settled.profile.coins, start.coins + 2 * RUSH_COIN_PER_WAVE);
  assert.equal(settled.profile.dust, start.dust + 2 * RUSH_DUST_PER_WAVE);
  assert.equal(settled.profile.stats.rushBest, 2);
  assert.equal(settled.profile.stats.rushRuns, 1);
  assert.equal(settled.profile.stats.rushChampions, 0);
  assert.equal(finishRushRun(finished), finished);
  assert.throws(() => settleRushRun(start, run), /not finished/i);
});

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------

test('achievements track progress, claim rewards once and unlock titles', () => {
  const start = createStarterProfile();
  assert.equal(ACHIEVEMENTS.length >= 16, true);
  for (const a of ACHIEVEMENTS) {
    assert.ok(KEYWORD_IDS.length > 0); // keeps import used
    assert.ok(a.name && a.desc && a.goal > 0);
    assert.ok(['coins', 'dust', 'title'].some((k) => a[k]));
  }

  let state = getAchievementsState(start);
  assert.equal(state.every((a) => !a.claimed), true);
  assert.equal(state.find((a) => a.id === 'first-win').complete, false);

  const win = recordGameResult(start, PLAYER, '2026-04-01');
  const firstWin = getAchievementsState(win.profile).find((a) => a.id === 'first-win');
  assert.equal(firstWin.complete, true);
  assert.equal(firstWin.claimed, false);

  const claimed = claimAchievement(win.profile, 'first-win');
  assert.equal(claimed.profile.coins, win.profile.coins + ACHIEVEMENT_BY_ID['first-win'].coins);
  assert.ok(claimed.profile.achievements.claimed.includes('first-win'));
  assert.throws(() => claimAchievement(claimed.profile, 'first-win'), /already claimed/i);
  assert.throws(() => claimAchievement(start, 'first-win'), /not complete/i);

  const veteranBase = {
    ...claimed.profile,
    stats: { ...claimed.profile.stats, wins: 10 },
  };
  const veteran = claimAchievement(veteranBase, 'raid-veteran');
  assert.equal(veteran.reward.title, 'Raid Veteran');
  assert.equal(veteran.profile.activeTitle, 'Raid Veteran');
  assert.deepEqual(getUnlockedTitles(veteran.profile), ['Raid Veteran']);
  assert.throws(() => equipTitle(veteran.profile, 'Legend of Azeroth'), /not unlocked/i);
  assert.equal(equipTitle(veteran.profile, '').activeTitle, '');
  assert.equal(equipTitle(veteran.profile, 'Raid Veteran').activeTitle, 'Raid Veteran');

  // metric checks for non-battle achievements
  const rich = {
    ...start,
    stats: { ...start.stats, cardsCrafted: 5, cardsDusted: 20, rushBest: 4, rushChampions: 1 },
  };
  assert.equal(metricValue(rich, 'crafted'), 5);
  assert.equal(metricValue(rich, 'dusted'), 20);
  assert.equal(metricValue(rich, 'rushBest'), 4);
  assert.equal(metricValue(rich, 'rushChampions'), 1);
  const richComplete = getAchievementsState(rich).filter((a) => a.complete).map((a) => a.id);
  for (const id of ['master-crafter', 'dust-buster', 'gauntlet-runner', 'gauntlet-champion']) {
    assert.ok(richComplete.includes(id), id);
  }
});

// ---------------------------------------------------------------------------
// Save compatibility (v5)
// ---------------------------------------------------------------------------

test('save version 5 migrates v4 saves and sanitizes new fields', () => {
  assert.equal(SAVE_VERSION, 5);
  const starter = createStarterProfile();
  assert.deepEqual(starter.campaign, { cleared: {}, chapterRewarded: {}, difficulty: {}, stars: {} });
  assert.deepEqual(starter.achievements, { claimed: [] });
  assert.equal(starter.activeTitle, '');

  const starterDeck = starter.decks[0];
  const migrated = normalizeProfile({
    version: 4,
    coins: 450,
    dust: 12,
    stats: { wins: 7, losses: 3, packsOpened: 4, packsSinceLegendary: 2 },
    collection: starter.collection,
    decks: [starterDeck],
    activeDeckId: starterDeck.id,
  });
  assert.equal(migrated.version, 5);
  assert.equal(migrated.coins, 450);
  assert.equal(migrated.stats.wins, 7);
  assert.equal(migrated.stats.packsOpened, 4);
  assert.equal(migrated.stats.rushBest, 0);
  assert.deepEqual(migrated.campaign, { cleared: {}, chapterRewarded: {}, difficulty: {}, stars: {} });
  assert.deepEqual(migrated.achievements, { claimed: [] });

  const repaired = normalizeProfile({
    version: 5,
    coins: 50,
    stats: { wins: 2, arenaChampions: 'x', rushBest: -4 },
    collection: { fyrakk: 1 },
    decks: [starterDeck],
    campaign: {
      cleared: { 'classic-1': true, bogus: true, 'classic-2': false },
      chapterRewarded: { classic: true, bogus: true },
    },
    achievements: { claimed: ['first-win', 'bogus', 'first-win'] },
    activeTitle: 'Raid Veteran',
  });
  assert.equal(repaired.stats.arenaChampions, 0);
  assert.equal(repaired.stats.rushBest, 0);
  assert.deepEqual(repaired.campaign, {
    cleared: { 'classic-1': true },
    chapterRewarded: { classic: true },
    difficulty: {},
    stars: {},
  });
  assert.deepEqual(repaired.achievements, { claimed: ['first-win'] });
  assert.equal(repaired.activeTitle, '');

  // valid claimed title is kept
  const withTitle = normalizeProfile({
    ...starter,
    achievements: { claimed: ['raid-veteran'] },
    activeTitle: 'Raid Veteran',
  });
  assert.equal(withTitle.activeTitle, 'Raid Veteran');
});

// keep unused data imports referenced for completeness
test('campaign arena lookup data is intact', () => {
  assert.ok(ARENA_BY_ID['molten-core']);
  assert.ok(SPELL_IDS.length === 24);
});
