import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  PLAYER,
  AI,
  createGame,
  chooseStarter,
  applyAction,
  maxHp,
  previewAttack,
} from '../src/game/engine.js';
import { chooseAiStarter, nextAiAction } from '../src/game/ai.js';
import { getCard, CARDS } from '../src/data/cards.js';
import { RAID_BOSSES, RAID_BOSS_BY_ID, raidEnrageText } from '../src/data/raidBosses.js';
import { ARENA_BY_ID } from '../src/data/arenas.js';
import { KEYWORDS } from '../src/data/keywords.js';
import { PASSIVES } from '../src/data/passives.js';
import {
  getRaidBossDeck,
  isRaidBossCleared,
  getRaidBossClearedCount,
  recordRaidBossResult,
  RAID_BOSS_COUNT,
  RAID_BOSS_ALL_CLEAR_COINS,
  RAID_BOSS_ALL_CLEAR_DUST,
  RAID_BOSS_ALL_CLEAR_CARD_BACK,
} from '../src/game/raidBosses.js';
import { createStarterProfile, normalizeProfile, setCardBack } from '../src/game/collection.js';
import { metricValue, getAchievementsState } from '../src/game/achievements.js';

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

function raidBattle(raidId, playerBoss = 'ragnaros', seed = 1) {
  const raid = RAID_BOSS_BY_ID[raidId];
  let s = createGame({
    playerDeck: [playerBoss],
    aiDeck: [raid.cardId],
    rng: seededRng(seed),
    leaders: { player: 'malfurion', ai: 'jaina' },
  });
  s = chooseStarter(s, PLAYER, s.players.player.hand[0].uid);
  s = chooseStarter(s, AI, chooseAiStarter(s, AI));
  s.turn = 2;
  s.activePlayer = PLAYER;
  s.players.player.active.might = 2;
  return s;
}

test('raid boss roster uses valid synthetic cards and covers all 8 types', () => {
  assert.equal(RAID_BOSS_COUNT, RAID_BOSSES.length);
  assert.ok(RAID_BOSSES.length >= 6);
  const ids = new Set();
  const cardIds = new Set();
  const types = new Set();
  for (const raid of RAID_BOSSES) {
    assert.ok(RAID_BOSS_BY_ID[raid.id]);
    assert.equal(ids.has(raid.id), false);
    ids.add(raid.id);
    assert.equal(cardIds.has(raid.cardId), false);
    cardIds.add(raid.cardId);

    const card = getCard(raid.cardId);
    assert.equal(card.kind, 'boss');
    assert.equal(card.id, raid.cardId);
    assert.equal(card.hp, raid.hp);
    assert.ok(card.hp > 200, `${raid.id} should be raid-sized`);
    assert.ok(card.attacks.length >= 2);
    for (const atk of card.attacks) {
      assert.ok(atk.name && atk.cost >= 1 && atk.damage > 0);
    }
    for (const kw of card.keywords || []) {
      assert.ok(KEYWORDS[kw], `${raid.id} unknown keyword ${kw}`);
    }
    if (raid.passive) assert.ok(PASSIVES[raid.passive], `${raid.id} unknown passive`);
    assert.ok(raid.phase && raid.phase.name && raid.phase.text, `${raid.id} needs a phase`);
    assert.ok(raid.phase.threshold > 0 && raid.phase.threshold < 1);
    assert.equal(card.phase.name, raid.phase.name);
    assert.ok(raid.enrage && raid.enrage.hpThreshold > 0 && raid.enrage.hpThreshold < 1);
    assert.ok(raid.enrage.turnLimit > 0 && raid.enrage.attackBonus > 0);
    assert.equal(card.enrage.turnLimit, raid.enrage.turnLimit);
    assert.ok(raidEnrageText(raid.enrage).startsWith('Enrage ('));
    assert.ok(ARENA_BY_ID[raid.terrain], `${raid.id} unknown terrain ${raid.terrain}`);
    assert.ok(raid.rewardCoins > 0 && raid.rewardDust > 0 && raid.rewardXp > 0);
    types.add(card.type);

    // Raid cards are battle-only and never enter collection / pack pools.
    assert.equal(CARDS[raid.cardId], undefined);
    const deck = getRaidBossDeck(raid);
    assert.deepEqual(deck.bosses, [raid.cardId]);
    assert.equal(deck.spells.length, 0);
    assert.equal(deck.terrain, raid.terrain);
    assert.ok(deck.name.includes(raid.name));
  }
  assert.equal(types.size, 8);
});

test('a lone raid boss can be defeated in the real engine for a player win', () => {
  const raid = RAID_BOSS_BY_ID.ragnaros;
  const rng = seededRng(11);
  let s = createGame({
    playerDeck: ['onyxia', 'bloodlust'],
    aiDeck: [raid.cardId],
    rng,
    terrainIds: { player: null, ai: raid.terrain },
    leaders: { player: 'ragnaros', ai: 'jaina' },
  });
  const playerBoss = s.players.player.hand.find((c) => c.cardId === 'onyxia');
  s = chooseStarter(s, PLAYER, playerBoss.uid);
  s = chooseStarter(s, AI, chooseAiStarter(s, AI));

  assert.equal(s.phase, 'battle');
  assert.equal(s.players.ai.active.cardId, raid.cardId);
  assert.ok(maxHp(s.players.ai.active) > 250);
  assert.equal(s.players.ai.bench.length, 0);

  // Put the raid boss on 1 HP and swing: killing the only enemy boss wins at once.
  s.turn = 2;
  s.activePlayer = PLAYER;
  s.players.player.active.might = 10;
  s.players.ai.active.damage = maxHp(s.players.ai.active) - 1;
  s = applyAction(s, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(s.winner, PLAYER);

  // The AI can take a turn against a normal board without needing spells or a bench.
  const aiTurn = createGame({
    playerDeck: ['onyxia', 'potion'],
    aiDeck: [raid.cardId],
    rng: seededRng(12),
    terrainIds: { player: null, ai: raid.terrain },
    leaders: { player: 'ragnaros', ai: 'jaina' },
  });
  const pb = aiTurn.players.player.hand.find((c) => c.cardId === 'onyxia');
  let s2 = chooseStarter(aiTurn, PLAYER, pb.uid);
  s2 = chooseStarter(s2, AI, chooseAiStarter(s2, AI));
  s2.activePlayer = AI;
  s2.turn = 2;
  const action = nextAiAction(s2, AI, 'normal');
  assert.ok(action);
  assert.doesNotThrow(() => applyAction(s2, action));
});

test('raid bosses enter Phase 2 at half HP with their signature effect', () => {
  // Ragnaros: +1 Might and summons a Cinder Elemental add.
  let rag = raidBattle('ragnaros', 'ragnaros', 1);
  rag.players.ai.active.damage = 134; // 280 HP -> 146 (>140); 35 dmg crosses 50%
  rag = applyAction(rag, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(rag.players.ai.active.phase2, true);
  assert.equal(rag.players.ai.bench.length, 1);
  assert.equal(rag.players.ai.bench[0].cardId, 'token-fire');
  assert.equal(rag.players.ai.active.might, 1);
  assert.ok(rag.log.some((l) => /enters Phase 2 — Molten Fury/.test(l.text)));

  // C'Thun: Dark Glare deals 25 to the player's active boss and gains +1 Might.
  let cthun = raidBattle('cthun', 'ragnaros', 2);
  cthun.players.ai.active.damage = 150; // 360 HP -> 210 (>180); 35 dmg crosses 50%
  cthun = applyAction(cthun, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(cthun.players.ai.active.phase2, true);
  assert.equal(cthun.players.ai.active.might, 1);
  assert.equal(cthun.players.player.active.damage, 35); // 25 Dark Glare + 10 Thorns
  assert.ok(cthun.log.some((l) => /Dark Glare deals 25 damage/.test(l.text)));

  // G'huun: heals 25 HP and summons a Treant Sapling.
  let ghuun = raidBattle('ghuun', 'ragnaros', 3);
  ghuun.players.ai.active.damage = 134; // 270 HP -> 136 (>135); 35 dmg crosses 50%
  ghuun = applyAction(ghuun, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(ghuun.players.ai.active.phase2, true);
  assert.equal(ghuun.players.ai.bench.length, 1);
  assert.equal(ghuun.players.ai.bench[0].cardId, 'token-nature');
  assert.ok(ghuun.log.some((l) => /heals 25 HP/.test(l.text)));

  // Argus: restores Spell Shield and gains +10 phase attack damage.
  let argus = raidBattle('argus', 'ragnaros', 4);
  argus.players.ai.active.shieldBroken = true;
  argus.players.ai.active.damage = 160; // 340 HP -> 180 (>170); 35 dmg crosses 50%
  argus = applyAction(argus, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(argus.players.ai.active.phase2, true);
  assert.equal(argus.players.ai.active.shieldBroken, false);
  assert.equal(argus.players.ai.active.phaseAttackBonus, 10);
  const pv = previewAttack(argus, AI, 0);
  assert.equal(pv.phaseBonus, 10);
  assert.equal(pv.damage, 65); // Cosmic Cleave 55 + phase 10
  assert.ok(argus.log.some((l) => /Spell Shield flares back to life/.test(l.text)));
});

test('raid bosses enrage once at 20% HP or on the turn timer and boost attacks', () => {
  // HP threshold: 280 HP -> 45 left (<=56) triggers Enrage once.
  let hp = raidBattle('ragnaros', 'ragnaros', 21);
  hp.players.ai.active.phase2 = true; // isolate Enrage from Phase 2
  hp.players.ai.active.damage = 200; // 280 -> 80 HP before the attack
  hp = applyAction(hp, { type: 'attack', side: PLAYER, attackIndex: 0 });
  assert.equal(hp.players.ai.active.enraged, true);
  assert.equal(hp.players.ai.active.enrageAttackBonus, 20);
  assert.equal(hp.players.ai.active.might, 1);
  assert.ok(hp.log.some((l) => /ENRAGED \(20% HP\)/.test(l.text)));
  const pv = previewAttack(hp, AI, 0);
  assert.equal(pv.raidEnrageBonus, 20);
  // Sulfuras Smash 50 + Ferocious 5 + Enrage keyword 10 + raid Enrage 20 = 85.
  assert.equal(pv.damage, 85);

  // Turn timer: starting turn 12 triggers Enrage even at full HP.
  let timer = raidBattle('ragnaros', 'ragnaros', 22);
  timer.turn = 11;
  timer = applyAction(timer, { type: 'endTurn', side: PLAYER });
  assert.equal(timer.turn, 12);
  assert.equal(timer.players.ai.active.enraged, true);
  assert.equal(timer.players.ai.active.enrageAttackBonus, 20);
  assert.equal(timer.players.ai.active.might, 1);
  assert.equal(timer.players.ai.active.phase2, undefined);
  assert.ok(timer.log.some((l) => /ENRAGED \(turn 12\)/.test(l.text)));

  // Enrage never stacks on later turns.
  timer = applyAction(timer, { type: 'endTurn', side: AI });
  assert.equal(timer.players.ai.active.enrageAttackBonus, 20);
  assert.equal(timer.players.ai.active.might, 1);
});

test('raid boss first clear pays once, records progress and sanitizes saves', () => {
  const start = createStarterProfile();
  const raid = RAID_BOSS_BY_ID.ragnaros;
  assert.equal(isRaidBossCleared(start, raid.id), false);
  assert.equal(getRaidBossClearedCount(start), 0);
  assert.equal(start.stats.raidBossClears, 0);

  const win = recordRaidBossResult(start, raid.id, PLAYER, new Date('2026-10-01T12:00:00'));
  assert.equal(win.firstClear, true);
  assert.equal(win.profile.coins, start.coins + raid.rewardCoins);
  assert.equal(win.profile.dust, start.dust + raid.rewardDust);
  assert.equal(isRaidBossCleared(win.profile, raid.id), true);
  assert.equal(getRaidBossClearedCount(win.profile), 1);
  assert.equal(win.profile.stats.raidBossClears, 1);

  const replay = recordRaidBossResult(win.profile, raid.id, PLAYER, new Date('2026-10-01T12:00:00'));
  assert.equal(replay.firstClear, false);
  assert.equal(replay.profile.coins, win.profile.coins);
  assert.equal(replay.profile.dust, win.profile.dust);
  assert.ok(replay.rewards.xp > 0);

  const lost = recordRaidBossResult(start, 'lich-king', AI, new Date('2026-10-01T12:00:00'));
  assert.equal(lost.firstClear, false);
  assert.equal(lost.profile.coins, start.coins);
  assert.equal(isRaidBossCleared(lost.profile, 'lich-king'), false);
  assert.throws(() => recordRaidBossResult(start, 'bogus', PLAYER), /unknown raid boss/i);

  assert.equal(metricValue(win.profile, 'raidBossClears'), 1);
  const slayer = getAchievementsState(win.profile).find((a) => a.id === 'raid-boss-slayer');
  assert.equal(slayer.complete, true);
  assert.equal(
    getAchievementsState(win.profile).some((a) => a.id === 'raid-boss-legend'),
    true,
  );

  const normalized = normalizeProfile({
    ...win.profile,
    raidBosses: { cleared: { [raid.id]: true, bogus: true } },
    stats: { ...win.profile.stats, raidBossClears: 'nope' },
  });
  assert.deepEqual(normalized.raidBosses.cleared, { [raid.id]: true });
  assert.equal(normalized.stats.raidBossClears, 0);
});


test('clearing all raid bosses grants the all-clear bonus and Raid Breaker card back once', () => {
  let p = createStarterProfile();
  for (const raid of RAID_BOSSES.slice(0, -1)) {
    p = recordRaidBossResult(p, raid.id, PLAYER, new Date('2026-11-01T12:00:00')).profile;
  }
  const last = RAID_BOSSES[RAID_BOSSES.length - 1];
  const before = p;
  const final = recordRaidBossResult(p, last.id, PLAYER, new Date('2026-11-01T12:00:00'));
  assert.equal(final.firstClear, true);
  assert.equal(final.rewards.allClear, true);
  assert.equal(final.rewards.allClearCoins, RAID_BOSS_ALL_CLEAR_COINS);
  assert.equal(final.rewards.allClearDust, RAID_BOSS_ALL_CLEAR_DUST);
  assert.equal(final.rewards.cardBack, RAID_BOSS_ALL_CLEAR_CARD_BACK);
  assert.equal(
    final.profile.coins,
    before.coins + last.rewardCoins + RAID_BOSS_ALL_CLEAR_COINS,
  );
  assert.equal(
    final.profile.dust,
    before.dust + last.rewardDust + RAID_BOSS_ALL_CLEAR_DUST,
  );
  assert.equal(final.profile.raidBosses.allClearClaimed, true);
  assert.ok(final.profile.bonusCardBacks.includes(RAID_BOSS_ALL_CLEAR_CARD_BACK));
  assert.equal(setCardBack(final.profile, RAID_BOSS_ALL_CLEAR_CARD_BACK).cardBack, RAID_BOSS_ALL_CLEAR_CARD_BACK);

  const replay = recordRaidBossResult(final.profile, last.id, PLAYER);
  assert.equal(replay.rewards.allClear, false);
  assert.equal(replay.profile.coins, final.profile.coins);

  const equipped = setCardBack(final.profile, RAID_BOSS_ALL_CLEAR_CARD_BACK);
  const norm = normalizeProfile(equipped);
  assert.equal(norm.cardBack, RAID_BOSS_ALL_CLEAR_CARD_BACK);
  assert.ok(norm.bonusCardBacks.includes(RAID_BOSS_ALL_CLEAR_CARD_BACK));

  const partial = normalizeProfile({
    ...equipped,
    raidBosses: { cleared: { ragnaros: true } },
  });
  assert.equal(partial.cardBack, 'default');
  assert.equal(partial.bonusCardBacks.includes(RAID_BOSS_ALL_CLEAR_CARD_BACK), false);
});
