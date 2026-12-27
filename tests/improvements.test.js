import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createStarterProfile,
  duplicateDeck,
  normalizeProfile,
  MAX_DECKS,
  buyCosmetic,
  setCardBack,
  setTheme,
} from '../src/game/collection.js';
import { COSMETIC_SHOP, CARD_BACKS, THEMES } from '../src/data/cosmetics.js';
import {
  recordRaidBossResult,
  getRaidBossBestTurns,
  RAID_BOSS_COUNT,
} from '../src/game/raidBosses.js';
import { RAID_BOSSES, RAID_BOSS_BY_ID } from '../src/data/raidBosses.js';
import { PLAYER } from '../src/game/engine.js';
import { simulateOpeningHands } from '../src/game/analyzer.js';
import { buildBattleSummary } from '../src/game/share.js';
import {
  analyzeTradeMatch,
  buildTradeInviteUrl,
} from '../src/game/trading.js';
import { LEADERBOARD_MODES } from '../src/game/online.js';
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID } from '../src/data/achievements.js';
import { getAchievementsState } from '../src/game/achievements.js';

test('opening hand simulator models natural hands, mulligans and samples deterministically', () => {
  const profile = createStarterProfile();
  const deck = profile.decks[0];
  const first = simulateOpeningHands(deck.cards, { iterations: 300, seed: 42 });
  const again = simulateOpeningHands(deck.cards, { iterations: 300, seed: 42 });
  assert.deepEqual(first, again);
  assert.equal(first.handSize, 5);
  assert.equal(first.samples.length, 2);
  assert.ok(first.naturalBossRate >= 0 && first.naturalBossRate <= 1);
  assert.ok(first.bossRate >= first.naturalBossRate);
  assert.ok(first.avgBosses >= 1);

  const empty = simulateOpeningHands([], { iterations: 10 });
  assert.equal(empty.iterations, 0);
  assert.equal(empty.samples.length, 0);
});

test('duplicateDeck copies cards and enforces the deck cap', () => {
  const start = createStarterProfile();
  const source = start.decks[0];
  const next = duplicateDeck(start, source.id);
  assert.equal(next.decks.length, start.decks.length + 1);
  const copy = next.decks[next.decks.length - 1];
  assert.notEqual(copy.id, source.id);
  assert.match(copy.name, / Copy$/);
  assert.deepEqual(copy.cards, source.cards);
  assert.notEqual(copy.cards, source.cards);
  assert.equal(copy.leaderId, source.leaderId);

  const full = {
    ...start,
    decks: Array.from({ length: MAX_DECKS }, (_, i) => ({
      id: `deck-${i + 1}`,
      name: `Deck ${i + 1}`,
      leaderId: source.leaderId,
      cards: [...source.cards],
    })),
  };
  assert.equal(duplicateDeck(full, 'deck-1'), full);
});

test('trade invite links and wishlist matching helpers work', () => {
  assert.equal(
    buildTradeInviteUrl(' rbx-abc234 ', 'https://raidbound-tcg.netlify.app', '/'),
    'https://raidbound-tcg.netlify.app/?trade=RBX-ABC234',
  );
  const profile = {
    ...createStarterProfile(),
    wishlist: ['ragnaros', 'onyxia'],
    collection: { ragnaros: 2, onyxia: 2, potion: 2 },
  };
  const match = analyzeTradeMatch(profile, {
    give: ['ragnaros', 'potion', 'ragnaros'],
    want: ['onyxia'],
  });
  assert.deepEqual(match.wishlistMatches, ['ragnaros']);
  assert.equal(match.canFulfill, true);
  assert.equal(match.isGift, false);
  assert.equal(match.score, 3);

  const blocked = analyzeTradeMatch(profile, { give: ['potion'], want: ['onyxia', 'onyxia'] });
  assert.deepEqual(blocked.wishlistMatches, []);
  assert.equal(blocked.canFulfill, false);
  const gift = analyzeTradeMatch(profile, { give: ['onyxia'], want: [] });
  assert.equal(gift.isGift, true);
  assert.equal(gift.canFulfill, true);
});

test('battle summary formats wins, losses and details', () => {
  const win = buildBattleSummary({
    won: true,
    mode: 'Raid Boss',
    deckName: 'Classic Raid',
    opponentName: 'Ragnaros',
    turns: 7,
    reward: 200,
  });
  assert.match(win, /Victory!/);
  assert.match(win, /Raid Boss/);
  assert.match(win, /Deck: Classic Raid/);
  assert.match(win, /Opponent: Ragnaros/);
  assert.match(win, /7 turns/);
  assert.match(win, /\+200 coins/);
  const loss = buildBattleSummary({ won: false, mode: 'PvP Duel', code: 'ABC123' });
  assert.match(loss, /Defeat/);
  assert.match(loss, /Code: ABC123/);
});

test('new achievements and Raid Boss leaderboard mode are wired up', () => {
  assert.ok(ACHIEVEMENT_BY_ID['pvp-hat-trick']);
  assert.ok(ACHIEVEMENT_BY_ID['trade-baron']);
  assert.ok(ACHIEVEMENTS.length >= 32);
  assert.ok(LEADERBOARD_MODES.some((m) => m.id === 'raidboss'));
  assert.ok(LEADERBOARD_MODES.some((m) => m.id === 'pvp'));

  const profile = {
    ...createStarterProfile(),
    stats: { ...createStarterProfile().stats, pvpBestStreak: 3, tradesCompleted: 5 },
  };
  const state = getAchievementsState(profile);
  assert.ok(state.find((a) => a.id === 'pvp-hat-trick')?.complete);
  assert.ok(state.find((a) => a.id === 'trade-baron')?.complete);
});

test('normalizeProfile preserves the reducedMotion setting', () => {
  const profile = createStarterProfile();
  const raw = {
    ...profile,
    settings: { ...profile.settings, reducedMotion: true },
  };
  assert.equal(normalizeProfile(raw).settings.reducedMotion, true);
  assert.equal(createStarterProfile().settings.reducedMotion, false);
});


test('coin cosmetic shop sells card backs and themes and equips them', () => {
  const base = { ...createStarterProfile(), coins: 5000 };
  assert.ok(COSMETIC_SHOP.length >= 5);
  assert.ok(CARD_BACKS.some((c) => c.id === 'crimson' && c.cost > 0));
  assert.ok(THEMES.some((t) => t.id === 'royal' && t.cost > 0));

  const boughtBack = buyCosmetic(base, 'crimson');
  assert.equal(boughtBack.profile.coins, 5000 - 1200);
  assert.ok(boughtBack.profile.bonusCardBacks.includes('crimson'));
  assert.equal(setCardBack(boughtBack.profile, 'crimson').cardBack, 'crimson');
  assert.throws(() => buyCosmetic(boughtBack.profile, 'crimson'), /already own/i);

  const boughtTheme = buyCosmetic(base, 'royal');
  assert.ok(boughtTheme.profile.bonusThemes.includes('royal'));
  assert.equal(setTheme(boughtTheme.profile, 'royal').theme, 'royal');
  assert.throws(() => buyCosmetic({ ...base, coins: 10 }, 'astral'), /need 1800 coins/i);
  assert.throws(() => buyCosmetic(base, 'bogus'), /unknown cosmetic/i);

  const normalized = normalizeProfile(boughtBack.profile);
  assert.ok(normalized.bonusCardBacks.includes('crimson'));
  assert.equal(setCardBack(normalized, 'crimson').cardBack, 'crimson');
  const normalizedTheme = normalizeProfile(boughtTheme.profile);
  assert.ok(normalizedTheme.bonusThemes.includes('royal'));
  assert.equal(setTheme(normalizedTheme, 'royal').theme, 'royal');
});

test('raid boss roster has 10 bosses and records fastest clear turns and saves', () => {
  assert.equal(RAID_BOSS_COUNT, 10);
  assert.ok(RAID_BOSS_BY_ID.nefarian);
  assert.ok(RAID_BOSS_BY_ID.azshara);
  assert.equal(new Set(RAID_BOSSES.map((r) => r.id)).size, RAID_BOSS_COUNT);

  const start = createStarterProfile();
  const win1 = recordRaidBossResult(start, 'nefarian', PLAYER, new Date('2026-10-02T12:00:00'), 9);
  assert.equal(win1.firstClear, true);
  assert.equal(win1.rewards.newBestTurns, true);
  assert.equal(win1.rewards.bestTurns, 9);
  assert.equal(getRaidBossBestTurns(win1.profile, 'nefarian'), 9);

  const slower = recordRaidBossResult(win1.profile, 'nefarian', PLAYER, new Date('2026-10-02T12:00:00'), 12);
  assert.equal(slower.rewards.newBestTurns, false);
  assert.equal(getRaidBossBestTurns(slower.profile, 'nefarian'), 9);
  const faster = recordRaidBossResult(slower.profile, 'nefarian', PLAYER, new Date('2026-10-02T12:00:00'), 7);
  assert.equal(faster.rewards.newBestTurns, true);
  assert.equal(getRaidBossBestTurns(faster.profile, 'nefarian'), 7);

  const loss = recordRaidBossResult(start, 'nefarian', 'ai', new Date('2026-10-02T12:00:00'), 4);
  assert.equal(getRaidBossBestTurns(loss.profile, 'nefarian'), 0);
  const normalized = normalizeProfile({
    ...faster.profile,
    raidBosses: { ...faster.profile.raidBosses, bestTurns: { nefarian: 7, bogus: 2, bad: -1 } },
  });
  assert.deepEqual(normalized.raidBosses.bestTurns, { nefarian: 7 });
});
