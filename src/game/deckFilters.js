// ---------------------------------------------------------------------------
// Raidbound TCG — Deck browser helpers (search, filter, sort, badges)
// Keeps the Play screen and Deck Builder deck menus consistent for large
// collections of decks (Starter + 12 expansion themes + custom decks).
// ---------------------------------------------------------------------------

import { validateDeck } from './collection.js';
import { THEME_DECK_BY_ID } from '../data/themeDecks.js';
import { EXPANSION_BY_ID, EXPANSIONS } from '../data/expansions.js';
import { getCard } from '../data/cards.js';
import { getLeader } from '../data/leaders.js';

export const DECK_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'starter', label: 'Starter' },
  { id: 'theme', label: 'Themes' },
  { id: 'custom', label: 'My Decks' },
  { id: 'favorites', label: 'Starred' },
];

export const DECK_SORT_OPTIONS = [
  { id: 'default', label: 'Sort: Default' },
  { id: 'name', label: 'Sort: Name' },
  { id: 'expansion', label: 'Sort: Expansion' },
];

export function getDeckMeta(deck) {
  const id = deck?.id || '';
  const theme = THEME_DECK_BY_ID[id];
  if (theme) {
    const expansion = EXPANSION_BY_ID[theme.expansionId];
    return {
      category: 'theme',
      expansionId: theme.expansionId,
      expansionShort: expansion?.short || theme.expansionId,
      expansionName: expansion?.name || theme.expansionId,
      expansionOrder: Math.max(0, EXPANSIONS.findIndex((e) => e.id === theme.expansionId)),
      badgeLabel: `Theme · ${expansion?.short || theme.expansionId}`,
    };
  }
  if (id === 'starter-deck') {
    return {
      category: 'starter',
      expansionId: null,
      expansionShort: 'Starter',
      expansionName: 'Starter',
      expansionOrder: -1,
      badgeLabel: 'Starter',
    };
  }
  return {
    category: 'custom',
    expansionId: null,
    expansionShort: 'Custom',
    expansionName: 'Custom',
    expansionOrder: 999,
    badgeLabel: 'Custom',
  };
}

export function deckMatchesQuery(deck, meta, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const parts = [deck.name || '', meta.badgeLabel || '', meta.expansionName || ''];
  try {
    parts.push(getLeader(deck.leaderId).name);
  } catch {
    // ignore invalid leader
  }
  for (const id of deck.cards || []) {
    try {
      parts.push(getCard(id).name);
    } catch {
      // ignore unknown card
    }
  }
  return parts.some((p) => String(p).toLowerCase().includes(q));
}

function categoryRank(meta) {
  if (meta.category === 'starter') return 0;
  if (meta.category === 'theme') return 1;
  return 2;
}

/**
 * Filter + sort decks for the menu. Returns `{ deck, meta, valid }` items.
 * `showUnfinished: false` hides decks that fail validateDeck.
 */
export function filterAndSortDecks(decks, profile, options = {}) {
  const {
    category = 'all',
    query = '',
    showUnfinished = true,
    sortBy = 'default',
    activeDeckId = null,
  } = options;
  const items = [];
  (decks || []).forEach((deck, index) => {
    if (!deck) return;
    const meta = getDeckMeta(deck);
    const favorites = new Set(profile?.favoriteDecks || []);
    if (category === 'favorites') {
      if (!favorites.has(deck.id)) return;
    } else if (category !== 'all' && meta.category !== category) return;
    if (!deckMatchesQuery(deck, meta, query)) return;
    const validation = validateDeck(deck.cards || [], profile.collection || {});
    const valid = validation.valid;
    if (!showUnfinished && !valid) return;
    items.push({ deck, meta, valid, validation, index });
  });

  items.sort((a, b) => {
    if (sortBy === 'name') {
      const diff = (a.deck.name || '').localeCompare(b.deck.name || '');
      return diff !== 0 ? diff : a.index - b.index;
    }
    if (sortBy === 'expansion') {
      const diff = a.meta.expansionOrder - b.meta.expansionOrder;
      if (diff !== 0) return diff;
      const catDiff = categoryRank(a.meta) - categoryRank(b.meta);
      if (catDiff !== 0) return catDiff;
      return (a.deck.name || '').localeCompare(b.deck.name || '') || a.index - b.index;
    }
    // default: active deck first, then starter → themes in expansion order → custom
    if (activeDeckId) {
      if (a.deck.id === activeDeckId && b.deck.id !== activeDeckId) return -1;
      if (b.deck.id === activeDeckId && a.deck.id !== activeDeckId) return 1;
    }
    const catDiff = categoryRank(a.meta) - categoryRank(b.meta);
    if (catDiff !== 0) return catDiff;
    const expDiff = a.meta.expansionOrder - b.meta.expansionOrder;
    if (expDiff !== 0) return expDiff;
    return (a.deck.name || '').localeCompare(b.deck.name || '') || a.index - b.index;
  });

  return items;
}

export function getDeckCategoryCounts(decks, favoriteDecks = []) {
  const favorites = new Set(favoriteDecks || []);
  const counts = { all: 0, starter: 0, theme: 0, custom: 0, favorites: 0 };
  for (const deck of decks || []) {
    if (!deck) continue;
    const meta = getDeckMeta(deck);
    counts.all += 1;
    counts[meta.category] += 1;
    if (favorites.has(deck.id)) counts.favorites += 1;
  }
  return counts;
}
