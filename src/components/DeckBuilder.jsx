import { useEffect, useMemo, useState } from 'react';
import {
  BOSS_LIST,
  SPELL_LIST,
  TERRAIN_LIST,
  CARDS,
  TYPES,
  RARITIES,
  TYPE_ORDER,
  getCard,
} from '../data/cards.js';
import {
  DECK_BOSSES,
  DECK_SPELLS,
  DECK_TERRAINS,
  MAX_COPIES,
  MAX_DECKS,
  validateDeck,
  canAddCard,
  createDeck,
  duplicateDeck,
  toggleFavoriteDeck,
  renameDeck,
  deleteDeck,
  setActiveDeck,
  setDeckCards,
  encodeDeckCode,
  decodeDeckShare,
  setDeckLeader,
  deckToBattleDeck,
  presetToBattleDeck,
} from '../game/collection.js';
import { HandCard, SPELL_VISUALS } from './CardView.jsx';
import LoadMoreSentinel from './LoadMoreSentinel.jsx';
import { Emblem, TypeIcon, MightIcon, RarityGem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import { SpellIcon } from './SpellIcon.jsx';
import { playSound } from '../audio.js';
import { analyzeDeck, simulateOpeningHands } from '../game/analyzer.js';
import { autoBuildDeck } from '../game/autoBuild.js';
import { simulateMatchup } from '../game/matchup.js';
import { DECKS } from '../data/decks.js';
import {
  filterAndSortDecks,
  getDeckCategoryCounts,
  DECK_CATEGORIES,
  DECK_SORT_OPTIONS,
} from '../game/deckFilters.js';
import { EXPANSIONS, expansionForBoss } from '../data/expansions.js';
import { KEYWORDS, KEYWORD_IDS, bossKeywords } from '../data/keywords.js';
import { LEADERS, DEFAULT_LEADER_ID, normalizeLeaderId, getLeader } from '../data/leaders.js';

const TYPE_INDEX = Object.fromEntries(TYPE_ORDER.map((t, i) => [t, i]));
const BOSSES_SORTED = [...BOSS_LIST].sort((a, b) => {
  if (a.type !== b.type) return TYPE_INDEX[a.type] - TYPE_INDEX[b.type];
  const rd = RARITIES[a.rarity].rank - RARITIES[b.rarity].rank;
  if (rd !== 0) return rd;
  return a.name.localeCompare(b.name);
});
const SPELLS_SORTED = [...SPELL_LIST].sort(
  (a, b) => RARITIES[a.rarity].rank - RARITIES[b.rarity].rank || a.name.localeCompare(b.name),
);
const TERRAINS_SORTED = [...TERRAIN_LIST].sort(
  (a, b) => RARITIES[a.rarity].rank - RARITIES[b.rarity].rank || a.name.localeCompare(b.name),
);

export default function DeckBuilder({
  profile,
  setProfile,
  initialDeckId,
  initialImportCode = null,
  onImportCodeConsumed = null,
  onGoPlay,
}) {
  const [viewMode, setViewMode] = useState('builder');
  const [selectedId, setSelectedId] = useState(() => {
    if (initialDeckId && profile.decks.some((d) => d.id === initialDeckId)) return initialDeckId;
    return profile.activeDeckId || profile.decks[0]?.id || null;
  });
  const [filter, setFilter] = useState('all');
  const [expansionFilter, setExpansionFilter] = useState('all');
  const [keywordFilter, setKeywordFilter] = useState('all');
  const [rarityFilter, setRarityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('type');
  const [previewId, setPreviewId] = useState(null);
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null);
  const [importCode, setImportCode] = useState('');
  const [importError, setImportError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [deckCategory, setDeckCategory] = useState('all');
  const [deckQuery, setDeckQuery] = useState('');
  const [deckSort, setDeckSort] = useState('default');
  const [showUnfinished, setShowUnfinished] = useState(true);
  const [handSimSeed, setHandSimSeed] = useState(1);
  const [cardQuery, setCardQuery] = useState('');
  const [matchupOpponent, setMatchupOpponent] = useState(DECKS[0].id);
  const [matchupResult, setMatchupResult] = useState(null);
  const [matchupRunning, setMatchupRunning] = useState(false);
  const [visibleCardLimit, setVisibleCardLimit] = useState(48);
  const [cardFiltersOpen, setCardFiltersOpen] = useState(false);
  const [sideTab, setSideTab] = useState('deck');

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!initialImportCode) return;
    setImportCode(decodeURIComponent(initialImportCode));
    setImportError(null);
    setModal('import');
    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // ignore history failures
    }
    if (onImportCodeConsumed) onImportCodeConsumed();
  }, [initialImportCode, onImportCodeConsumed]);

  const deck =
    profile.decks.find((d) => d.id === selectedId) ||
    profile.decks.find((d) => d.id === profile.activeDeckId) ||
    profile.decks[0];

  const handSim = useMemo(
    () => simulateOpeningHands(deck?.cards || [], { iterations: 400, seed: handSimSeed }),
    [deck?.cards, handSimSeed],
  );

  if (!deck) {
    return (
      <div className="menu">
        <div className="empty-panel">
          <p className="overlay__sub">Something went wrong loading your decks.</p>
        </div>
      </div>
    );
  }

  const validation = validateDeck(deck.cards, profile.collection);
  const isActive = profile.activeDeckId === deck.id;
  const deckLeaderId = normalizeLeaderId(deck.leaderId);
  const analysis = analyzeDeck(deck.cards);
  const deckLeader = getLeader(deckLeaderId);
  const deckCategoryCounts = getDeckCategoryCounts(profile.decks, profile.favoriteDecks);
  const isFavorite = (profile.favoriteDecks || []).includes(deck?.id);
  const filteredDecks = filterAndSortDecks(profile.decks, profile, {
    category: deckCategory,
    query: deckQuery,
    showUnfinished,
    sortBy: deckSort,
    activeDeckId: profile.activeDeckId,
  });

  function handleDeckLeader(leaderId) {
    setProfile((prev) => setDeckLeader(prev, deck.id, leaderId));
    playSound('click');
  }
  const activeCardFilterCount = [
    expansionFilter !== 'all',
    keywordFilter !== 'all',
    rarityFilter !== 'all',
  ].filter(Boolean).length;
  const bossCount = deck.cards.filter((id) => CARDS[id]?.kind === 'boss').length;
  const spellCount = deck.cards.filter((id) => CARDS[id]?.kind === 'spell').length;
  const terrainCount = deck.cards.filter((id) => CARDS[id]?.kind === 'terrain').length;
  const copiesOf = (id) => deck.cards.filter((x) => x === id).length;

  const previewCardId = previewId && CARDS[previewId] ? previewId : deck.cards[0] || null;
  const previewCard = previewCardId ? getCard(previewCardId) : null;
  useEffect(() => {
    setVisibleCardLimit(48);
  }, [cardQuery, filter, expansionFilter, keywordFilter, rarityFilter, sortBy]);

  const cardSearch = cardQuery.trim().toLowerCase();
  const cardMatches = (card) => {
    if (!cardSearch) return true;
    return [card.name, card.title, card.raid, card.dungeon, card.text, card.type]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(cardSearch));
  };
  const filteredBosses = BOSSES_SORTED.filter((b) => {
    if ((profile.collection[b.id] || 0) <= 0) return false;
    if (!cardMatches(b)) return false;
    if (filter !== 'all' && b.type !== filter) return false;
    if (expansionFilter !== 'all' && expansionForBoss(b) !== expansionFilter) return false;
    if (rarityFilter !== 'all' && b.rarity !== rarityFilter) return false;
    if (keywordFilter !== 'all' && !bossKeywords(b).includes(keywordFilter)) return false;
    return true;
  });
  const visibleBosses = (() => {
    const list = filteredBosses;
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'hp') return [...list].sort((a, b) => b.hp - a.hp || a.name.localeCompare(b.name));
    if (sortBy === 'attack')
      return [...list].sort(
        (a, b) =>
          Math.max(...b.attacks.map((x) => x.damage)) -
            Math.max(...a.attacks.map((x) => x.damage)) || a.name.localeCompare(b.name),
      );
    if (sortBy === 'cost')
      return [...list].sort(
        (a, b) =>
          Math.max(...a.attacks.map((x) => x.cost)) -
            Math.max(...b.attacks.map((x) => x.cost)) || a.name.localeCompare(b.name),
      );
    return list;
  })();
  const displayedBosses = visibleBosses.slice(0, visibleCardLimit);
  const deckCounts = {};
  for (const id of deck.cards) deckCounts[id] = (deckCounts[id] || 0) + 1;
  const missingCards = Object.entries(deckCounts)
    .filter(([id, n]) => (profile.collection[id] || 0) < n)
    .map(([id, n]) => ({
      card: getCard(id),
      need: n,
      have: profile.collection[id] || 0,
    }));

  // Group the current deck for the side panel, preserving card order.
  const deckEntries = [];
  for (const id of deck.cards) {
    if (!CARDS[id]) continue;
    const found = deckEntries.find((entry) => entry.id === id);
    if (found) found.count += 1;
    else deckEntries.push({ id, count: 1 });
  }
  const deckGroups = {
    boss: deckEntries.filter((e) => CARDS[e.id].kind === 'boss'),
    spell: deckEntries.filter((e) => CARDS[e.id].kind === 'spell'),
    terrain: deckEntries.filter((e) => CARDS[e.id].kind === 'terrain'),
  };

  function removeFromDeck(id) {
    removeCard(id);
    playSound('click');
  }
  const shareCode = modal === 'share' ? encodeDeckCode(deck.cards, deckLeaderId) : '';

  // -------------------------------------------------------------------------
  // Deck operations
  // -------------------------------------------------------------------------

  function addCard(id) {
    const check = canAddCard(deck.cards, id, profile.collection);
    if (!check.ok) {
      setToast(check.reason);
      return;
    }
    setProfile((prev) => {
      const current = prev.decks.find((d) => d.id === deck.id);
      if (!current) return prev;
      const recheck = canAddCard(current.cards, id, prev.collection);
      if (!recheck.ok) return prev;
      return setDeckCards(prev, deck.id, [...current.cards, id]);
    });
    setToast(null);
  }

  function removeCard(id) {
    setProfile((prev) => {
      const current = prev.decks.find((d) => d.id === deck.id);
      if (!current) return prev;
      const idx = current.cards.lastIndexOf(id);
      if (idx < 0) return prev;
      const cards = [...current.cards];
      cards.splice(idx, 1);
      return setDeckCards(prev, deck.id, cards);
    });
  }

  function handleNewDeck() {
    if (profile.decks.length >= MAX_DECKS) {
      setToast(`You can keep up to ${MAX_DECKS} decks.`);
      return;
    }
    const next = createDeck(profile);
    setProfile(next);
    setSelectedId(next.decks[next.decks.length - 1].id);
    setPreviewId(null);
  }

  function handleSelectDeck(id) {
    setSelectedId(id);
    setPreviewId(null);
  }

  function handleRename(value) {
    setProfile((prev) => renameDeck(prev, deck.id, value));
  }

  function handleDelete() {
    if (profile.decks.length <= 1) {
      setToast('You need at least one deck.');
      return;
    }
    if (typeof window !== 'undefined' && !window.confirm(`Delete "${deck.name || 'Untitled Deck'}"?`)) {
      return;
    }
    const next = deleteDeck(profile, deck.id);
    setProfile(next);
    setSelectedId(next.activeDeckId || next.decks[0].id);
    setPreviewId(null);
  }

  function handleSetActive() {
    if (!validation.valid) {
      setToast(validation.errors[0]);
      return;
    }
    setProfile((prev) => setActiveDeck(prev, deck.id));
  }

  function handleAutoBuild() {
    if (
      deck.cards.length > 0 &&
      typeof window !== 'undefined' &&
      !window.confirm('Replace the cards in this deck with an auto-built deck?')
    ) {
      return;
    }
    try {
      const result = autoBuildDeck(profile, { leaderId: deckLeaderId });
      setProfile((prev) => setDeckCards(prev, deck.id, result.cards));
      setPreviewId(null);
      setToast('✨ Auto-Build created a complete deck from your collection!');
      playSound('craft');
    } catch (err) {
      setToast(err.message || 'Could not auto-build a deck.');
      playSound('click');
    }
  }

  function handleClearDeck() {
    if (deck.cards.length === 0) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Remove all cards from "${deck.name || 'Untitled Deck'}"?`)
    ) {
      return;
    }
    setProfile((prev) => setDeckCards(prev, deck.id, []));
    setPreviewId(null);
    setToast('Deck cleared.');
    playSound('click');
  }

  function handleSimulateMatchup() {
    if (!validation.valid) {
      setToast('Complete your deck before running simulations.');
      return;
    }
    const opponent = DECKS.find((d) => d.id === matchupOpponent) || DECKS[0];
    setMatchupRunning(true);
    setMatchupResult(null);
    setTimeout(() => {
      try {
        const res = simulateMatchup(deckToBattleDeck(deck), presetToBattleDeck(opponent), {
          games: 20,
          seed: handSimSeed || 1,
        });
        setMatchupResult({ ...res, opponent: opponent.name });
        playSound('click');
      } catch (err) {
        setToast(err.message || 'Could not simulate this matchup.');
      } finally {
        setMatchupRunning(false);
      }
    }, 30);
  }

  function handleToggleFavorite() {
    setProfile((prev) => toggleFavoriteDeck(prev, deck.id));
    setToast(isFavorite ? 'Removed from starred decks.' : 'Starred deck!');
    playSound('click');
  }

  function handleDuplicate() {
    const next = duplicateDeck(profile, deck.id);
    if (next === profile) {
      setToast(profile.decks.length >= MAX_DECKS ? 'Deck limit reached.' : 'Could not duplicate this deck.');
      return;
    }
    const copy = next.decks[next.decks.length - 1];
    setProfile(next);
    setSelectedId(copy.id);
    setToast(`Duplicated as "${copy.name}".`);
    playSound('click');
  }

  function handleSmartFill() {
    try {
      const result = autoBuildDeck(profile, {
        fillOnly: true,
        existingCards: deck.cards,
        leaderId: deckLeaderId,
      });
      setProfile((prev) => setDeckCards(prev, deck.id, result.cards));
      setPreviewId(null);
      setToast(
        result.addedCount > 0
          ? `Smart Fill added ${result.addedCount} card${result.addedCount === 1 ? '' : 's'}.`
          : 'Deck is already complete.',
      );
      playSound('craft');
    } catch (err) {
      setToast(err.message || 'Could not fill the deck.');
      playSound('click');
    }
  }

  function openShare() {
    if (!validation.valid) {
      setToast('Complete your deck before sharing it.');
      return;
    }
    setCopied(false);
    setModal('share');
    playSound('click');
  }

  function openImport() {
    setImportCode('');
    setImportError(null);
    setModal('import');
    playSound('click');
  }

  function closeModal() {
    setModal(null);
    setImportError(null);
    setCopied(false);
  }

  function copyShareCode(code) {
    const done = (ok) => {
      setCopied(ok);
      if (ok) {
        setToast('Deck code copied!');
        playSound('coin');
      } else {
        setToast('Could not copy automatically — select the code and copy it.');
      }
    };
    const fallback = () => {
      try {
        const el = document.getElementById('deck-share-code');
        if (el) {
          el.focus();
          el.select();
          return document.execCommand('copy');
        }
      } catch {
        // fall through
      }
      return false;
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(code)
        .then(() => done(true))
        .catch(() => done(fallback()));
    } else {
      done(fallback());
    }
  }

  function copyDeckLink() {
    const url = `${window.location.origin}/?deck=${encodeURIComponent(shareCode)}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(() => {
          setCopied(true);
          setToast('Deck link copied!');
          playSound('coin');
        })
        .catch(() => setToast('Could not copy link — copy the code instead.'));
    } else {
      setToast('Clipboard not available — copy the code instead.');
    }
  }

  function handleImport() {
    try {
      const share = decodeDeckShare(importCode);
      const cards = share.cards;
      if (profile.decks.length >= MAX_DECKS) {
        throw new Error(`You can keep up to ${MAX_DECKS} decks.`);
      }
      const base = createDeck(profile, 'Imported Deck');
      const newDeck = base.decks.find((d) => !profile.decks.some((old) => old.id === d.id));
      if (!newDeck) throw new Error('Could not create a new deck.');
      let next = setDeckLeader(base, newDeck.id, share.leaderId || DEFAULT_LEADER_ID);
      next = setDeckCards(next, newDeck.id, cards);
      setProfile(next);
      setSelectedId(newDeck.id);
      setPreviewId(null);
      setModal(null);
      setImportCode('');
      setImportError(null);
      const ready = validateDeck(cards, profile.collection).valid;
      setToast(
        ready
          ? 'Deck imported and ready for battle!'
          : 'Deck imported — some cards are not owned yet.',
      );
      playSound('craft');
    } catch (err) {
      setImportError(err.message);
      playSound('click');
    }
  }

  return (
    <div className={`menu builder-screen builder-screen--${viewMode}`}>
      <header className="page-head">
        <div className="section-label">Deck Builder</div>
        <h1 className="page-title">Build Your Raid Deck</h1>
        <p className="page-sub">
          A deck needs exactly <b>6 bosses</b>, <b>5 spells</b> and <b>1 terrain</b>, with at most{' '}
          <b>2 copies</b> of any card you own. Open packs to discover more bosses and extra copies.
        </p>
      </header>

      <div className="deck-view-bar">
        <div className="deck-view-tabs" role="tablist" aria-label="Deck view">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'builder'}
            className={`profile-tab ${viewMode === 'builder' ? 'is-active' : ''}`}
            onClick={() => {
              setViewMode('builder');
              playSound('click');
            }}
          >
            🛠 Builder
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'gallery'}
            className={`profile-tab ${viewMode === 'gallery' ? 'is-active' : ''}`}
            onClick={() => {
              setViewMode('gallery');
              playSound('click');
            }}
          >
            🖼 Deck Gallery
          </button>
        </div>
        <span className="builder-section-note">
          {viewMode === 'gallery'
            ? `${profile.decks.length} deck${profile.decks.length === 1 ? '' : 's'} — visual overview of bosses, leader, spells and terrain`
            : 'Hover any card to preview it; the side panel tracks your current deck and analysis'}
        </span>
      </div>

      <div className="deck-browser-toolbar">
        <input
          type="search"
          className="collection-search"
          placeholder="Search decks, bosses, leaders…"
          value={deckQuery}
          onChange={(e) => setDeckQuery(e.target.value)}
          aria-label="Search decks"
        />
        <div className="filter-chips" role="group" aria-label="Filter deck category">
          {DECK_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`filter-chip ${deckCategory === cat.id ? 'is-active' : ''}`}
              onClick={() => setDeckCategory(cat.id)}
            >
              {cat.label} ({deckCategoryCounts[cat.id] || 0})
            </button>
          ))}
        </div>
        <select
          className="collection-select"
          value={deckSort}
          onChange={(e) => setDeckSort(e.target.value)}
          aria-label="Sort decks"
        >
          {DECK_SORT_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`btn deck-unfinished-toggle ${showUnfinished ? 'btn--active' : ''}`}
          onClick={() => setShowUnfinished((v) => !v)}
          aria-pressed={showUnfinished}
          title="Include decks that are missing cards or slots"
        >
          {showUnfinished ? 'Hide unfinished' : 'Show unfinished'}
        </button>
      </div>

      {viewMode === 'builder' && (
        <div className="builder-deck-switch-row">
          <label className="builder-deck-switch">
            <span>Editing deck</span>
            <select
              className="collection-select"
              value={deck.id}
              onChange={(e) => handleSelectDeck(e.target.value)}
              aria-label="Switch deck"
            >
              {filteredDecks.length === 0 && (
                <option value={deck.id}>{deck.name || 'Untitled Deck'}</option>
              )}
              {filteredDecks.map(({ deck: d, meta, validation: dv }) => {
                const v = dv || validateDeck(d.cards || [], profile.collection || {});
                return (
                  <option key={d.id} value={d.id}>
                    {(profile.favoriteDecks || []).includes(d.id) ? '★ ' : ''}
                    {d.name || 'Untitled Deck'} · {meta.badgeLabel}
                    {d.id === profile.activeDeckId ? ' · Active' : ''}
                    {v.valid ? '' : ' · unfinished'}
                  </option>
                );
              })}
            </select>
          </label>
          <button type="button" className="btn btn--ghost" onClick={handleNewDeck}>
            + New Deck
          </button>
        </div>
      )}

      {viewMode === 'gallery' ? (
        <div className="deck-gallery">
          {filteredDecks.length === 0 && (
            <p className="collection-empty">No decks match your search or filters.</p>
          )}
          {filteredDecks.map(({ deck: d, meta, validation: dv }) => {
            const v = dv || validateDeck(d.cards || [], profile.collection || {});
            const battle = deckToBattleDeck(d);
            const leader = getLeader(battle.leaderId);
            const isActive = d.id === profile.activeDeckId;
            const terrain = battle.terrain ? getCard(battle.terrain) : null;
            const spellCounts = {};
            for (const id of battle.spells) spellCounts[id] = (spellCounts[id] || 0) + 1;
            const lt = TYPES[leader.type];
            return (
              <article
                key={d.id}
                className={`gallery-card ${v.valid ? '' : 'is-unfinished'} ${isActive ? 'is-active' : ''}`}
              >
                <div className="gallery-card__head">
                  <div>
                    <h3>{d.name || 'Untitled Deck'}</h3>
                    <span className="gallery-card__badge">{meta.badgeLabel}</span>
                    <span className={`gallery-card__status ${v.valid ? 'is-ok' : ''}`}>
                      {v.valid
                        ? 'Battle ready'
                        : `${v.bossCount}/6 bosses · ${v.spellCount}/5 spells · ${v.terrainCount}/1 terrain`}
                    </span>
                  </div>
                  {isActive && <span className="gallery-card__active">Active</span>}
                </div>
                <div
                  className="gallery-leader"
                  style={{ '--tc': lt.color, '--tc2': lt.color2 }}
                >
                  <span className="gallery-leader__label">Raid Leader</span>
                  <b>
                    {leader.name} — {leader.power.name}
                  </b>
                  <small>{leader.power.text}</small>
                </div>
                <div className="gallery-bosses">
                  {battle.bosses.map((id, idx) => {
                    const card = getCard(id);
                    const t = TYPES[card.type];
                    return (
                      <div
                        key={`${id}-${idx}`}
                        className="gallery-boss"
                        style={{ '--tc': t.color, '--tc2': t.color2 }}
                        title={`${card.name} — ${t.name}, ${card.hp} HP`}
                      >
                        <span className="gallery-boss__art">
                          <Emblem name={card.emblem} />
                          <Portrait id={id} />
                        </span>
                        <span className="gallery-boss__name">{card.name}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="gallery-extra">
                  <div className="gallery-spells">
                    {Object.entries(spellCounts).map(([id, count]) => {
                      const spell = getCard(id);
                      return (
                        <span className="spell-chip" key={id} title={spell.text}>
                          <b>{spell.name}</b>
                          <span>×{count}</span>
                        </span>
                      );
                    })}
                  </div>
                  {terrain && (
                    <span className="gallery-terrain" title={terrain.text}>
                      <Emblem name={terrain.emblem} /> Terrain · {terrain.name}
                    </span>
                  )}
                </div>
                <div className="gallery-card__actions">
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => {
                      setSelectedId(d.id);
                      setPreviewId(null);
                      setViewMode('builder');
                      playSound('click');
                    }}
                  >
                    Edit Deck
                  </button>
                  {v.valid && !isActive && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setProfile((prev) => setActiveDeck(prev, d.id));
                        playSound('click');
                      }}
                    >
                      Set Active
                    </button>
                  )}
                  <span className="gallery-card__count">{d.cards.length} cards</span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
      <div className="builder">
        <section className="builder__main">
          <div className="builder-bar">
            <input
              className="deck-name-input"
              value={deck.name}
              maxLength={24}
              onChange={(e) => handleRename(e.target.value)}
              onBlur={() => {
                if (!deck.name.trim()) handleRename('Untitled Deck');
              }}
              aria-label="Deck name"
              placeholder="Deck name"
            />
            <div className="builder-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleAutoBuild}
                title="Replace this deck with a complete auto-built deck from your collection"
              >
                ✨ Auto-Build
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleSmartFill}
                disabled={validation.valid}
                title="Keep your current cards and fill empty slots from your collection"
              >
                Smart Fill
              </button>
              <button
                type="button"
                className={`btn btn--ghost ${isFavorite ? 'btn--active' : ''}`}
                onClick={handleToggleFavorite}
                title={isFavorite ? 'Remove from starred decks' : 'Star this deck for quick filtering'}
              >
                {isFavorite ? '★ Starred' : '☆ Star'}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleDuplicate}
                disabled={profile.decks.length >= MAX_DECKS}
                title={
                  profile.decks.length >= MAX_DECKS
                    ? 'Deck limit reached'
                    : 'Create a copy of this deck'
                }
              >
                Duplicate
              </button>
              <details className="builder-more">
                <summary className="btn btn--ghost">More ▾</summary>
                <div className="builder-more__menu">
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={handleClearDeck}
                    disabled={deck.cards.length === 0}
                    title="Remove all cards from this deck"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={openImport}
                    title="Import a deck from a share code"
                  >
                    Import
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={openShare}
                    disabled={!validation.valid}
                    title={
                      validation.valid
                        ? 'Share this deck as a text code'
                        : 'Complete your deck before sharing it'
                    }
                  >
                    Share
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={handleDelete}
                    disabled={profile.decks.length <= 1}
                    title={profile.decks.length <= 1 ? 'You need at least one deck' : 'Delete this deck'}
                  >
                    Delete
                  </button>
                </div>
              </details>
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleSetActive}
                disabled={!validation.valid || isActive}
              >
                {isActive ? 'Active Deck ✓' : 'Set Active'}
              </button>
            </div>
          </div>

          <div className={`builder-status ${validation.valid ? 'is-ok' : 'is-warn'}`}>
            {validation.valid ? (
              <>
                <span>✓ Deck complete — ready for battle.</span>
                <button type="button" className="link-btn" onClick={onGoPlay}>
                  Go to Battle →
                </button>
              </>
            ) : (
              <span>{validation.errors[0]}</span>
            )}
          </div>
          {missingCards.length > 0 && (
            <p className="builder-needs-list">
              Needs from your collection:{' '}
              {missingCards
                .map((m) => `${m.card.name} (${m.have}/${m.need})`)
                .join(' · ')}
            </p>
          )}

          <details className="deck-leader-picker deck-leader-picker--details">
            <summary>
              <div className="deck-leader-picker__summary">
                <span className="detail-label">Deck Raid Leader</span>
                <b>
                  <TypeIcon type={deckLeader.type} size={10} /> {deckLeader.name} —{' '}
                  {deckLeader.power.name}
                </b>
                <small>{deckLeader.power.text} (once per game)</small>
              </div>
              <span className="deck-leader-picker__change">Change ▾</span>
            </summary>
            <div className="leader-grid leader-grid--builder">
              {LEADERS.map((leader) => {
                const t = TYPES[leader.type];
                const active = leader.id === deckLeaderId;
                return (
                  <button
                    key={leader.id}
                    type="button"
                    className={`leader-option ${active ? 'is-selected' : ''}`}
                    style={{ '--tc': t.color, '--tc2': t.color2 }}
                    onClick={() => handleDeckLeader(leader.id)}
                    title={`${leader.name}, ${leader.title} — ${leader.power.name}: ${leader.power.text} (once per game)`}
                  >
                    <span className="leader-option__top">
                      <TypeIcon type={leader.type} size={10} />
                      <b>{leader.name}</b>
                    </span>
                    <span className="leader-option__power">{leader.power.name}</span>
                    <span className="leader-option__text">{leader.power.text}</span>
                  </button>
                );
              })}
            </div>
          </details>

          <div className="builder-section-head">
            <div className="builder-section-head__title">
              <h3>Bosses</h3>
              <span className="builder-section-note">
                Owned only · {Math.min(displayedBosses.length, visibleBosses.length)} of {visibleBosses.length} shown
              </span>
            </div>
            <div className="filter-chips" role="group" aria-label="Filter bosses by type">
              <button
                type="button"
                className={`filter-chip ${filter === 'all' ? 'is-active' : ''}`}
                onClick={() => setFilter('all')}
              >
                All
              </button>
              {TYPE_ORDER.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`filter-chip ${filter === type ? 'is-active' : ''}`}
                  style={{ color: filter === type ? undefined : TYPES[type].color }}
                  onClick={() => setFilter(type)}
                >
                  <TypeIcon type={type} size={10} /> {TYPES[type].name}
                </button>
              ))}
            </div>
          </div>

          <div className="builder-card-controls">
            <input
              type="search"
              className="collection-search"
              placeholder="Search cards by name, raid or text…"
              value={cardQuery}
              onChange={(e) => setCardQuery(e.target.value)}
              aria-label="Search cards"
            />
            <button
              type="button"
              className={`btn builder-filter-toggle ${cardFiltersOpen ? 'btn--active' : ''}`}
              onClick={() => setCardFiltersOpen((v) => !v)}
              aria-expanded={cardFiltersOpen}
            >
              Filters{activeCardFilterCount > 0 ? ` (${activeCardFilterCount})` : ''}{' '}
              {cardFiltersOpen ? '▴' : '▾'}
            </button>
          </div>
          {cardFiltersOpen && (
          <div className="collection-toolbar builder-filters-panel">
            <select
              className="collection-select"
              value={expansionFilter}
              onChange={(e) => setExpansionFilter(e.target.value)}
              aria-label="Filter bosses by expansion"
            >
              <option value="all">All expansions</option>
              {EXPANSIONS.map((exp) => (
                <option key={exp.id} value={exp.id}>
                  {exp.name}
                </option>
              ))}
            </select>
            <select
              className="collection-select"
              value={keywordFilter}
              onChange={(e) => setKeywordFilter(e.target.value)}
              aria-label="Filter bosses by keyword"
            >
              <option value="all">All keywords</option>
              {KEYWORD_IDS.map((id) => (
                <option key={id} value={id}>
                  {KEYWORDS[id].name}
                </option>
              ))}
            </select>
            <select
              className="collection-select"
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value)}
              aria-label="Filter bosses by rarity"
            >
              <option value="all">All rarities</option>
              <option value="common">Common</option>
              <option value="rare">Rare</option>
              <option value="epic">Epic</option>
              <option value="legendary">Legendary</option>
            </select>
            <select
              className="collection-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort bosses"
            >
              <option value="type">Sort: Type</option>
              <option value="name">Sort: Name</option>
              <option value="hp">Sort: HP (high → low)</option>
              <option value="attack">Sort: Attack damage</option>
              <option value="cost">Sort: Attack cost</option>
            </select>
            {(expansionFilter !== 'all' || keywordFilter !== 'all' || rarityFilter !== 'all' || cardQuery.trim()) && (
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setExpansionFilter('all');
                  setKeywordFilter('all');
                  setRarityFilter('all');
                  setCardQuery('');
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          )}

          {visibleBosses.length === 0 && (
            <p className="collection-empty">No bosses match your filters.</p>
          )}

          <div className="collection-grid">
            {displayedBosses.map((card) => {
              const t = TYPES[card.type];
              const rarity = RARITIES[card.rarity];
              const owned = profile.collection[card.id] || 0;
              const copies = copiesOf(card.id);
              const check = canAddCard(deck.cards, card.id, profile.collection);
              return (
                <div
                  key={card.id}
                  className={`col-card ${owned === 0 ? 'is-locked' : ''} ${card.rarity === 'legendary' ? 'is-legendary' : ''} ${copies > 0 ? 'in-deck' : ''} ${previewId === card.id ? 'is-previewing' : ''}`}
                  style={{ '--tc': t.color, '--tc2': t.color2, '--rc': rarity.color }}
                  onMouseEnter={() => setPreviewId(card.id)}
                  onFocus={() => setPreviewId(card.id)}
                  onClick={() => setPreviewId(card.id)}
                  title={`${card.name} — ${card.title}. Owned ${owned}.`}
                >
                  <div className="col-art">
                    <Emblem name={card.emblem} className="col-art__emblem" />
                    <Portrait id={card.id} className="col-art__portrait" />
                    {owned === 0 && <span className="col-lock">Not owned</span>}
                    <RarityGem rarity={card.rarity} />
                    {copies > 0 && <span className="col-in-deck">×{copies} in deck</span>}
                    {bossKeywords(card).length > 0 && (
                      <div className="col-keywords">
                        {bossKeywords(card).map((kw) => (
                          <span
                            key={kw}
                            className={`keyword-chip keyword-chip--${kw}`}
                            title={KEYWORDS[kw].name}
                          >
                            {KEYWORDS[kw].short || KEYWORDS[kw].name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="col-body">
                    <div className="col-name">{card.name}</div>
                    <div className="col-meta">
                      <span style={{ color: t.color }}>
                        <TypeIcon type={card.type} size={9} /> {t.name}
                      </span>
                      <span>{card.hp} HP</span>
                      <span className="col-owned">Owned {owned}</span>
                    </div>
                    <div className="col-attacks">
                      {card.attacks.map((atk) => (
                        <span
                          key={atk.name}
                          className="col-atk"
                          title={`${atk.name} — ${atk.cost} Might for ${atk.damage} damage`}
                        >
                          {Array.from({ length: atk.cost }, (_, i) => (
                            <MightIcon key={i} size={7} />
                          ))}
                          <b>{atk.damage}</b>
                        </span>
                      ))}
                    </div>
                    <div className="col-controls">
                      <button
                        type="button"
                        className="copy-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeCard(card.id);
                        }}
                        disabled={copies === 0}
                        aria-label={`Remove one copy of ${card.name}`}
                      >
                        −
                      </button>
                      <span className="copy-count">
                        {copies} <small>/ {Math.min(MAX_COPIES, owned)}</small>
                      </span>
                      <button
                        type="button"
                        className={`copy-btn ${check.ok ? '' : 'is-disabled'}`}
                        aria-disabled={!check.ok}
                        onClick={(e) => {
                          e.stopPropagation();
                          addCard(card.id);
                        }}
                        aria-label={`Add one copy of ${card.name}`}
                        title={check.ok ? `Add ${card.name}` : check.reason}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {displayedBosses.length < visibleBosses.length && (
            <LoadMoreSentinel
              onVisible={() => setVisibleCardLimit((n) => n + 48)}
              label={`Loading more bosses… (${displayedBosses.length} of ${visibleBosses.length})`}
            />
          )}

          <div className="builder-section-head builder-section-head--spells">
            <h3>Spells</h3>
            <span className="builder-section-note">Owned only · Cast 1 per turn · ignore type matchups</span>
          </div>
          <div className="spell-grid">
            {SPELLS_SORTED.filter((card) => (profile.collection[card.id] || 0) > 0 && cardMatches(card)).map((card) => {
              const rarity = RARITIES[card.rarity];
              const owned = profile.collection[card.id] || 0;
              const copies = copiesOf(card.id);
              const check = canAddCard(deck.cards, card.id, profile.collection);
              const visual = SPELL_VISUALS[card.id] || { emblem: 'star' };
              return (
                <div
                  key={card.id}
                  className={`spell-row ${owned === 0 ? 'is-locked' : ''} ${card.rarity === 'legendary' ? 'is-legendary' : ''} ${copies > 0 ? 'in-deck' : ''} ${previewId === card.id ? 'is-previewing' : ''}`}
                  style={{ '--rc': rarity.color }}
                  onMouseEnter={() => setPreviewId(card.id)}
                  onFocus={() => setPreviewId(card.id)}
                  onClick={() => setPreviewId(card.id)}
                >
                  <div className="spell-row__icon">
                    <SpellIcon
                      id={card.id}
                      emblem={visual.emblem}
                      className="spell-row__img"
                      fallbackClassName="spell-row__emblem"
                    />
                  </div>
                  <div className="spell-row__info">
                    <div className="spell-row__name">
                      {card.name} <RarityGem rarity={card.rarity} />
                    </div>
                    <div className="spell-row__text">{card.text}</div>
                    <div className="spell-row__owned">
                      {owned === 0 ? 'Not owned' : `Owned ${owned}`}
                    </div>
                  </div>
                  <div className="col-controls">
                    <button
                      type="button"
                      className="copy-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeCard(card.id);
                      }}
                      disabled={copies === 0}
                      aria-label={`Remove one copy of ${card.name}`}
                    >
                      −
                    </button>
                    <span className="copy-count">
                      {copies} <small>/ {Math.min(MAX_COPIES, owned)}</small>
                    </span>
                    <button
                      type="button"
                      className={`copy-btn ${check.ok ? '' : 'is-disabled'}`}
                      aria-disabled={!check.ok}
                      onClick={(e) => {
                        e.stopPropagation();
                        addCard(card.id);
                      }}
                      aria-label={`Add one copy of ${card.name}`}
                      title={check.ok ? `Add ${card.name}` : check.reason}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="builder-section-head builder-section-head--spells">
            <h3>Terrain</h3>
            <span className="builder-section-note">Owned only · 1 per deck · modifies the whole battle for both players</span>
          </div>
          <div className="spell-grid">
            {TERRAINS_SORTED.filter((card) => (profile.collection[card.id] || 0) > 0 && cardMatches(card)).map((card) => {
              const rarity = RARITIES[card.rarity];
              const owned = profile.collection[card.id] || 0;
              const copies = copiesOf(card.id);
              const check = canAddCard(deck.cards, card.id, profile.collection);
              const t = TYPES[card.type];
              return (
                <div
                  key={card.id}
                  className={`spell-row spell-row--terrain ${owned === 0 ? 'is-locked' : ''} ${copies > 0 ? 'in-deck' : ''}`}
                  style={{ '--rc': rarity.color }}
                  onMouseEnter={() => setPreviewId(card.id)}
                  onClick={() => setPreviewId(card.id)}
                >
                  <div
                    className="spell-row__icon"
                    style={{
                      background: `radial-gradient(125% 125% at 50% 0%, ${t.color}, ${t.color2} 60%, #0c0916)`,
                    }}
                  >
                    <Emblem name={card.emblem} />
                  </div>
                  <div className="spell-row__info">
                    <div className="spell-row__name">
                      {card.name} <RarityGem rarity={card.rarity} />
                    </div>
                    <div className="spell-row__text">{card.text}</div>
                    <div className="spell-row__owned">
                      {owned === 0 ? 'Not owned' : `Owned ${owned}`} · {t.name}
                    </div>
                  </div>
                  <div className="col-controls">
                    <button
                      type="button"
                      className="copy-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeCard(card.id);
                      }}
                      disabled={copies === 0}
                      aria-label={`Remove ${card.name}`}
                    >
                      −
                    </button>
                    <span className="copy-count">
                      {copies} <small>/ {Math.min(MAX_COPIES, owned)}</small>
                    </span>
                    <button
                      type="button"
                      className={`copy-btn ${check.ok ? '' : 'is-disabled'}`}
                      aria-disabled={!check.ok}
                      onClick={(e) => {
                        e.stopPropagation();
                        addCard(card.id);
                      }}
                      aria-label={`Add ${card.name}`}
                      title={check.ok ? `Add ${card.name}` : check.reason}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <aside className="builder__side">
          <div className="builder-side-tabs" role="tablist" aria-label="Deck side panels">
            <button
              type="button"
              role="tab"
              aria-selected={sideTab === 'preview'}
              className={`builder-side-tab-btn ${sideTab === 'preview' ? 'is-active' : ''}`}
              onClick={() => setSideTab('preview')}
            >
              Preview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sideTab === 'deck'}
              className={`builder-side-tab-btn ${sideTab === 'deck' ? 'is-active' : ''}`}
              onClick={() => setSideTab('deck')}
            >
              Current Deck ({deck.cards.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sideTab === 'analysis'}
              className={`builder-side-tab-btn ${sideTab === 'analysis' ? 'is-active' : ''}`}
              onClick={() => setSideTab('analysis')}
            >
              Analysis
            </button>
          </div>
          <div className="builder-preview-box" hidden={sideTab !== 'preview'}>
            <div className="detail-label">Card Preview</div>
            {previewCard ? (
              <div className="builder-preview-card" aria-hidden="true">
                <HandCard card={previewCard} />
              </div>
            ) : (
              <div className="builder-preview-empty">Hover a card to preview it.</div>
            )}
            {previewCard && (
              <p className="builder-preview-name">
                {previewCard.name}
                {previewCard.kind === 'boss' && (
                  <span> · Weak to {TYPES[TYPES[previewCard.type].weak].name}</span>
                )}
              </p>
            )}
            <p className="builder-preview-note">
              Hover or tap any card to inspect it. Use − / + to add or remove copies; up to 2
              copies of any card you own.
            </p>
          </div>

          <div className="builder-deck-panel" hidden={sideTab !== 'deck'}>
            <div className="builder-deck-panel__head">
              <div className="detail-label">Current Deck</div>
              <span className="builder-deck-panel__total">{deck.cards.length} / 12 cards</span>
            </div>
            <div className="builder-deck-panel__counts">
              <span className={bossCount === DECK_BOSSES ? 'is-ok' : 'is-warn'}>
                Bosses {bossCount}/{DECK_BOSSES}
              </span>
              <span className={spellCount === DECK_SPELLS ? 'is-ok' : 'is-warn'}>
                Spells {spellCount}/{DECK_SPELLS}
              </span>
              <span className={terrainCount === DECK_TERRAINS ? 'is-ok' : 'is-warn'}>
                Terrain {terrainCount}/{DECK_TERRAINS}
              </span>
            </div>

            <div className="builder-deck-list">
              {[
                { key: 'boss', label: 'Bosses', entries: deckGroups.boss, target: DECK_BOSSES },
                { key: 'spell', label: 'Spells', entries: deckGroups.spell, target: DECK_SPELLS },
                { key: 'terrain', label: 'Terrain', entries: deckGroups.terrain, target: DECK_TERRAINS },
              ].map((group) => (
                <div className={`deck-group deck-group--${group.key}`} key={group.key}>
                  <div className="deck-group__head">
                    <span>{group.label}</span>
                    <b>
                      {group.entries.reduce((sum, e) => sum + e.count, 0)}/{group.target}
                    </b>
                  </div>
                  {group.entries.length === 0 ? (
                    <p className="deck-group__empty">None yet</p>
                  ) : (
                    group.entries.map(({ id, count }) => {
                      const card = getCard(id);
                      const t = card.kind === 'boss' ? TYPES[card.type] : null;
                      const visual = SPELL_VISUALS[card.id] || { emblem: 'star' };
                      return (
                        <div
                          className={`deck-item ${card.rarity === 'legendary' ? 'is-legendary' : ''} ${previewId === card.id ? 'is-active' : ''}`}
                          key={id}
                          style={
                            t
                              ? { '--tc': t.color, '--tc2': t.color2 }
                              : undefined
                          }
                          onMouseEnter={() => setPreviewId(card.id)}
                          onFocus={() => setPreviewId(card.id)}
                          onClick={() => setPreviewId(card.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setPreviewId(card.id);
                            }
                          }}
                          aria-label={`${card.name} — click to preview`}
                          title={`${card.name} — click to preview`}
                        >
                          <span className={`deck-item__art deck-item__art--${card.kind}`}>
                            {card.kind === 'boss' ? (
                              <>
                                <Emblem name={card.emblem} />
                                <Portrait id={card.id} />
                              </>
                            ) : card.kind === 'spell' ? (
                              <SpellIcon
                                id={card.id}
                                emblem={visual.emblem}
                                className="deck-item__img"
                                fallbackClassName="deck-item__emblem"
                              />
                            ) : (
                              <Emblem name={card.emblem} />
                            )}
                          </span>
                          <span className="deck-item__info">
                            <span className="deck-item__name">{card.name}</span>
                            <span className="deck-item__meta">
                              {card.kind === 'boss'
                                ? `${t.name} · ${card.hp} HP`
                                : card.kind === 'spell'
                                  ? card.rarity
                                  : `${TYPES[card.type].name} terrain`}
                            </span>
                          </span>
                          <span className="deck-item__count">×{count}</span>
                          <button
                            type="button"
                            className="deck-item__remove"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromDeck(id);
                            }}
                            aria-label={`Remove one copy of ${card.name} from the deck`}
                            title={`Remove ${card.name}`}
                          >
                            −
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="builder-analysis" hidden={sideTab !== 'analysis'}>
            <div className="builder-deck-panel__head">
              <div className="detail-label">Deck Analysis</div>
              <span className="builder-deck-panel__total">
                {analysis.coveredTypes.length}/8 types
              </span>
            </div>
            <div className="analysis-stats">
              <div className="analysis-stat">
                <span>Avg HP</span>
                <b>{analysis.avgHp || '—'}</b>
              </div>
              <div className="analysis-stat">
                <span>Avg Attack</span>
                <b>{analysis.avgDamage || '—'}</b>
              </div>
              <div className="analysis-stat">
                <span>Avg Top Cost</span>
                <b>{analysis.avgCost || '—'}</b>
              </div>
            </div>
            <div className="analysis-hands">
              <div className="analysis-subhead analysis-hands__head">
                <span>Opening Hand Sim</span>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setHandSimSeed((n) => n + 1);
                    playSound('click');
                  }}
                  title="Re-roll sample openings"
                >
                  🎲 Re-roll
                </button>
              </div>
              {deck.cards.length === 0 ? (
                <p className="pack-note">Add cards to simulate opening hands.</p>
              ) : (
                <>
                  <div className="analysis-hands__stats">
                    <span>Natural boss <b>{Math.round(handSim.naturalBossRate * 100)}%</b></span>
                    <span>Avg bosses <b>{handSim.avgBosses}</b></span>
                    <span>Avg spells <b>{handSim.avgSpells}</b></span>
                  </div>
                  {handSim.samples.map((hand, idx) => (
                    <div className="analysis-hands__sample" key={idx}>
                      <span>{idx === 0 ? 'Sample hand' : 'Mulligan sample'}:</span>{' '}
                      {hand.map((id, i) => (
                        <span key={`${id}-${i}`}>
                          {i > 0 ? ', ' : ''}
                          {getCard(id).name}
                        </span>
                      ))}
                    </div>
                  ))}
                </>
              )}
            </div>
            <div className="analysis-matchup">
              <div className="analysis-subhead">Matchup Lab</div>
              <div className="analysis-matchup__controls">
                <select
                  className="collection-select"
                  value={matchupOpponent}
                  onChange={(e) => setMatchupOpponent(e.target.value)}
                  aria-label="Opponent preset deck"
                >
                  {DECKS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn"
                  onClick={handleSimulateMatchup}
                  disabled={!validation.valid || matchupRunning}
                  title={
                    validation.valid
                      ? 'Simulate 20 AI-vs-AI games with the real engine'
                      : 'Complete your deck first'
                  }
                >
                  {matchupRunning ? 'Simulating…' : '▶ Simulate 20 Games'}
                </button>
              </div>
              {matchupResult && (
                <div className="analysis-matchup__result">
                  <b>{matchupResult.winRate}%</b> win rate · {matchupResult.wins}W /{' '}
                  {matchupResult.losses}L{matchupResult.draws ? ` / ${matchupResult.draws}D` : ''} · avg{' '}
                  {matchupResult.avgTurns || '—'} turns vs {matchupResult.opponent}
                </div>
              )}
              {!validation.valid && (
                <p className="pack-note">Complete your deck to run AI simulations.</p>
              )}
            </div>
            <div className="analysis-might">
              <div className="analysis-subhead">Attack Might Curve</div>
              {[1, 2, 3].map((cost) => {
                const count = analysis.mightCurve[cost] || 0;
                const max = Math.max(1, ...Object.values(analysis.mightCurve));
                return (
                  <div className="analysis-bar-row" key={cost}>
                    <span>{cost} Might</span>
                    <div className="analysis-bar">
                      <i style={{ width: `${Math.round((count / max) * 100)}%` }} />
                    </div>
                    <b>{count}</b>
                  </div>
                );
              })}
            </div>
            <div className="analysis-types">
              <div className="analysis-subhead">Type Coverage</div>
              <div className="analysis-type-list">
                {analysis.coveredTypes.length === 0 ? (
                  <span className="deck-group__empty">No bosses yet</span>
                ) : (
                  analysis.coveredTypes.map((type) => (
                    <span
                      key={type}
                      className="analysis-type-chip"
                      style={{ color: TYPES[type].color, borderColor: `${TYPES[type].color}66` }}
                      title={`${TYPES[type].name}: ${analysis.typeCounts[type]} boss(es)`}
                    >
                      {TYPES[type].name} · {analysis.typeCounts[type]}
                    </span>
                  ))
                )}
              </div>
            </div>
            {analysis.warnings.length > 0 && (
              <div className="analysis-warnings">
                <div className="analysis-subhead">Warnings</div>
                <ul>
                  {analysis.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            {analysis.warnings.length === 0 && analysis.bossCount > 0 && analysis.spellCount > 0 && (
              <p className="analysis-ok">✓ No obvious weaknesses found.</p>
            )}
          </div>
        </aside>
      </div>
      )}

      {modal === 'share' && (
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-label="Share deck"
          onClick={closeModal}
        >
          <div
            className="modal__panel deck-code-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal__head">
              <h2 className="modal__title">Share Deck</h2>
              <button type="button" className="btn btn--ghost" onClick={closeModal}>
                Close
              </button>
            </div>
            <p className="deck-code-text">
              Send this code to a friend — they can import it with the <b>Import</b> button on
              the Decks tab. The <b>RB2</b> code includes your Raid Leader:{' '}
              <b>{deckLeader.name}</b> ({deckLeader.power.name}).
            </p>
            <textarea
              id="deck-share-code"
              className="deck-code-area"
              readOnly
              rows={4}
              value={shareCode}
              onFocus={(e) => e.target.select()}
              aria-label="Deck share code"
            />
            <div className="deck-code-actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => copyShareCode(shareCode)}
              >
                {copied ? 'Copied ✓' : 'Copy Code'}
              </button>
              <button type="button" className="btn" onClick={copyDeckLink}>
                🔗 Copy Deck Link
              </button>
              <button type="button" className="btn" onClick={closeModal}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'import' && (
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-label="Import deck"
          onClick={closeModal}
        >
          <div
            className="modal__panel deck-code-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal__head">
              <h2 className="modal__title">Import Deck</h2>
              <button type="button" className="btn btn--ghost" onClick={closeModal}>
                Close
              </button>
            </div>
            <p className="deck-code-text">
              Paste a Raidbound deck code below (it starts with <b>RB1:</b> or <b>RB2:</b>). RB2 codes also carry the deck's Raid Leader.
            </p>
            <textarea
              className="deck-code-area"
              rows={4}
              placeholder="RB1:..."
              value={importCode}
              onChange={(e) => {
                setImportCode(e.target.value);
                if (importError) setImportError(null);
              }}
              aria-label="Deck code to import"
            />
            {importError && (
              <p className="deck-code-error" role="alert">
                {importError}
              </p>
            )}
            <div className="deck-code-actions">
              <button type="button" className="btn btn--primary" onClick={handleImport}>
                Import Deck
              </button>
              <button type="button" className="btn" onClick={closeModal}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
