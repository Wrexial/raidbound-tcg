import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  PLAYER,
  AI,
  createGame,
  chooseStarter,
  applyAction,
  maxHp,
} from '../src/game/engine.js';
import { chooseAiStarter, nextAiAction } from '../src/game/ai.js';
import { getCard, CARDS } from '../src/data/cards.js';
import { RAID_BOSSES, RAID_BOSS_BY_ID } from '../src/data/raidBosses.js';
import { ARENA_BY_ID } from '../src/data/arenas.js';
import { KEYWORDS } from '../src/data/keywords.js';
import { PASSIVES } from '../src/data/passives.js';
import {
  getRaidBossDeck,
  isRaidBossCleared,
  getRaidBossClearedCount,
  recordRaidBossResult,
  RAID_BOSS_COUNT,
} from '../src/game/raidBosses.js';
import { createStarterProfile, normalizeProfile } from '../src/game/collection.js';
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
