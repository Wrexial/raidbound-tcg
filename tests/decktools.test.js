import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createStarterProfile,
  createDeck,
  validateDeck,
  setDeckCards,
} from '../src/game/collection.js';
import { autoBuildDeck, getDeckCardCounts } from '../src/game/autoBuild.js';
import {
  filterAndSortDecks,
  getDeckCategoryCounts,
  getDeckMeta,
} from '../src/game/deckFilters.js';
import { buildAiOpponentDeck } from '../src/game/aiDecks.js';
import { THEME_DECKS } from '../src/data/themeDecks.js';
import { DECKS } from '../src/data/decks.js';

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

test('autoBuildDeck creates a valid deck using only owned cards', () => {
  const profile = createStarterProfile();
  const built = autoBuildDeck(profile);
  assert.equal(built.cards.length, 12);
  assert.deepEqual(getDeckCardCounts(built.cards), { boss: 6, spell: 5, terrain: 1 });
  const check = validateDeck(built.cards, profile.collection);
  assert.equal(check.valid, true, check.errors.join('; '));

  const counts = {};
  for (const id of built.cards) {
    counts[id] = (counts[id] || 0) + 1;
    assert.ok(counts[id] <= 2, `${id} exceeds 2 copies in deck`);
    assert.ok(counts[id] <= (profile.collection[id] || 0), `${id} not owned enough`);
  }
  const bossTypes = new Set(
    built.cards
      .filter((id) => profile.collection[id] >= 1 && ['fire','frost','nature','shadow','arcane','fel','holy','physical'].includes(requireCardType(id)))
      .map((id) => requireCardType(id)),
  );
  assert.ok(bossTypes.size >= 4);
  assert.ok(built.leaderId);

  // Preserves an explicitly chosen leader
  const withLeader = autoBuildDeck(profile, { leaderId: 'illidan' });
  assert.equal(withLeader.leaderId, 'illidan');
});

import { getCard } from '../src/data/cards.js';
function requireCardType(id) {
  return getCard(id).type;
}

test('autoBuildDeck fillOnly keeps current cards and fills remaining slots', () => {
  const profile = createStarterProfile();
  const existing = ['ragnaros', 'potion', 'potion', 'molten-core'];
  const filled = autoBuildDeck(profile, {
    fillOnly: true,
    existingCards: existing,
    leaderId: 'malfurion',
  });
  assert.equal(filled.cards.length, 12);
  assert.equal(filled.leaderId, 'malfurion');
  for (const id of existing) assert.ok(filled.cards.includes(id));
  assert.equal(filled.cards.filter((id) => id === 'potion').length, 2);
  const check = validateDeck(filled.cards, profile.collection);
  assert.equal(check.valid, true, check.errors.join('; '));
  assert.ok(filled.addedCount > 0);

  // Over-full/invalid existing piles are trimmed to legal limits before filling.
  const messy = autoBuildDeck(profile, {
    fillOnly: true,
    existingCards: [
      'ragnaros', 'onyxia', 'cthun', 'kelthuzad', 'jaina', 'illidan', 'vashj', 'jaina',
      'potion', 'potion', 'potion', 'shadowbolt', 'drain', 'cleave', 'sprint', 'execute',
      'molten-core', 'icecrown-citadel',
    ],
  });
  const messyCheck = validateDeck(messy.cards, profile.collection);
  assert.equal(messyCheck.valid, true, messyCheck.errors.join('; '));
  assert.deepEqual(getDeckCardCounts(messy.cards), { boss: 6, spell: 5, terrain: 1 });

  // Insufficient collection throws a helpful error.
  const empty = { ...profile, collection: {} };
  assert.throws(() => autoBuildDeck(empty), /not enough owned/i);
});

test('deckFilters search, sort, group and unfinished toggle work', () => {
  const start = createStarterProfile();
  let profile = createDeck(start, 'My Custom Deck');
  const customId = profile.decks[profile.decks.length - 1].id;
  profile = setDeckCards(profile, customId, ['ragnaros', 'potion']);
  const counts = getDeckCategoryCounts(profile.decks);
  assert.deepEqual(counts, { all: 14, starter: 1, theme: 12, custom: 1, favorites: 0 });

  const all = filterAndSortDecks(profile.decks, profile, { activeDeckId: profile.activeDeckId });
  assert.equal(all.length, 14);
  assert.equal(all[0].deck.id, 'starter-deck');
  assert.equal(getDeckMeta(profile.decks[0]).badgeLabel, 'Starter');
  assert.equal(getDeckMeta(profile.decks.find((d) => d.id === 'theme-classic')).badgeLabel, 'Theme · Classic');

  const themes = filterAndSortDecks(profile.decks, profile, { category: 'theme' });
  assert.equal(themes.length, 12);
  assert.equal(themes[0].deck.id, 'theme-classic');

  const custom = filterAndSortDecks(profile.decks, profile, { category: 'custom' });
  assert.equal(custom.length, 1);
  assert.equal(custom[0].deck.id, customId);
  assert.equal(custom[0].valid, false);

  // hide unfinished
  const finishedOnly = filterAndSortDecks(profile.decks, profile, { showUnfinished: false });
  assert.equal(finishedOnly.length, 13);
  assert.equal(finishedOnly.some((i) => i.deck.id === customId), false);
  const showAll = filterAndSortDecks(profile.decks, profile, { showUnfinished: true });
  assert.equal(showAll.length, 14);

  // search by expansion, boss, leader, deck name
  assert.deepEqual(
    filterAndSortDecks(profile.decks, profile, { query: 'classic' }).map((i) => i.deck.id),
    ['theme-classic'],
  );
  assert.ok(
    filterAndSortDecks(profile.decks, profile, { query: 'lich king' }).some(
      (i) => i.deck.id === 'theme-wotlk',
    ),
  );
  assert.ok(
    filterAndSortDecks(profile.decks, profile, { query: 'My Custom Deck' }).some(
      (i) => i.deck.id === customId,
    ),
  );

  // sort by name & expansion
  const byName = filterAndSortDecks(profile.decks, profile, { sortBy: 'name' });
  assert.equal(byName[0].deck.name.toLowerCase() <= byName[1].deck.name.toLowerCase(), true);
  const byExpansion = filterAndSortDecks(profile.decks, profile, { sortBy: 'expansion' });
  assert.equal(byExpansion[0].deck.id, 'starter-deck');
  assert.equal(byExpansion[1].deck.id, 'theme-classic');
});

test('normal casual AI mixes preset decks and expansion theme decks', () => {
  assert.equal(buildAiOpponentDeck('normal', () => 0).id, DECKS[0].id);
  assert.equal(
    buildAiOpponentDeck('normal', () => 0.999999).id,
    THEME_DECKS[THEME_DECKS.length - 1].id,
  );
  const seen = new Set();
  const rng = seededRng(42);
  for (let i = 0; i < 200; i += 1) {
    const deck = buildAiOpponentDeck('normal', rng);
    seen.add(deck.id);
    assert.equal(deck.bosses.length, 6);
    assert.equal(deck.spells.length, 5);
    assert.ok(deck.terrain);
    assert.ok(deck.leaderId);
  }
  assert.ok(DECKS.some((d) => seen.has(d.id)));
  assert.ok(THEME_DECKS.some((d) => seen.has(d.id)));
});
