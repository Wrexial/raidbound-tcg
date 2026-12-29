import { useEffect, useMemo, useState } from 'react';
import {
  BOSS_LIST,
  SPELL_LIST,
  TERRAIN_LIST,
  CARDS,
  TYPES,
  RARITIES,
  RARITY_ORDER,
  TYPE_ORDER,
  getCard,
} from '../data/cards.js';
import {
  MAX_COPIES,
  DUST_VALUES,
  CRAFT_COST,
  getExtrasSummary,
  dustExtras,
  dustAllExtras,
  craftCard,
  craftWishlistMissing,
  getWishlistCraftSummary,
  getCollectionRarityProgress,
  exchangeCoinsForDust,
  toggleWishlist,
  masteredBossIds,
  masteryProgress,
  COIN_EXCHANGE_COST,
  COIN_EXCHANGE_DUST,
} from '../game/collection.js';
import { HandCard, SPELL_VISUALS } from './CardView.jsx';
import LoadMoreSentinel from './LoadMoreSentinel.jsx';
import { Emblem, TypeIcon, MightIcon, RarityGem, DustIcon } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import { SpellIcon } from './SpellIcon.jsx';
import { EXPANSIONS, EXPANSION_BY_ID, expansionForBoss } from '../data/expansions.js';
import { KEYWORDS, KEYWORD_IDS, bossKeywords } from '../data/keywords.js';
import { playSound } from '../audio.js';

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
const TOTAL_CARDS = BOSS_LIST.length + SPELL_LIST.length + TERRAIN_LIST.length;
const PAGE_SIZE = 48;

export default function CollectionScreen({ profile, setProfile }) {
  const [filter, setFilter] = useState('all');
  const [expansionFilter, setExpansionFilter] = useState('all');
  const [keywordFilter, setKeywordFilter] = useState('all');
  const [rarityFilter, setRarityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('type');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [ownedFilter, setOwnedFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(() => BOSSES_SORTED[0]?.id || null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [visibleBossLimit, setVisibleBossLimit] = useState(PAGE_SIZE);
  const [showBackTop, setShowBackTop] = useState(false);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 600);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setVisibleBossLimit(PAGE_SIZE);
  }, [filter, expansionFilter, keywordFilter, rarityFilter, sortBy, wishlistOnly, ownedFilter, query]);

  const collection = useMemo(() => profile.collection || {}, [profile.collection]);
  const wishlist = useMemo(() => new Set(profile.wishlist || []), [profile.wishlist]);
  const mastered = useMemo(() => new Set(masteredBossIds(profile)), [profile.mastery]);
  const dust = profile.dust || 0;
  const extrasSummary = useMemo(() => getExtrasSummary(profile), [profile]);
  const wishSummary = useMemo(() => getWishlistCraftSummary(profile), [profile]);
  const rarityProgress = useMemo(() => getCollectionRarityProgress(profile), [profile]);
  const activeFilterCount = [
    kindFilter !== 'all',
    expansionFilter !== 'all',
    keywordFilter !== 'all',
    rarityFilter !== 'all',
    wishlistOnly,
    ownedFilter !== 'all',
  ].filter(Boolean).length;
  const uniqueOwned = useMemo(
    () => Object.keys(CARDS).filter((id) => (collection[id] || 0) > 0).length,
    [collection],
  );
  const playsetProgress = useMemo(
    () =>
      Object.entries(collection).reduce(
        (sum, [id, n]) => (CARDS[id] ? sum + Math.min(n, MAX_COPIES) : sum),
        0,
      ),
    [collection],
  );

  const q = query.trim().toLowerCase();
  const matches = (card) => {
    if (!q) return true;
    const location = card.raid || card.dungeon || '';
    const expansionId = card.expansion || (location ? expansionForBoss(card) : null);
    const expansion = expansionId ? EXPANSION_BY_ID[expansionId] : null;
    return (
      card.name.toLowerCase().includes(q) ||
      (location && location.toLowerCase().includes(q)) ||
      (expansion && expansion.name.toLowerCase().includes(q)) ||
      (card.title && card.title.toLowerCase().includes(q)) ||
      (card.text && card.text.toLowerCase().includes(q))
    );
  };
  const ownedOk = (card) => {
    if (ownedFilter === 'all') return true;
    const owned = collection[card.id] || 0;
    if (ownedFilter === 'mastered') return mastered.has(card.id);
    return ownedFilter === 'owned' ? owned > 0 : owned === 0;
  };
  const passesCommon = (card) =>
    ownedOk(card) &&
    (rarityFilter === 'all' || card.rarity === rarityFilter) &&
    (keywordFilter === 'all' || bossKeywords(card).includes(keywordFilter));
  const bossMatches = (card) => {
    if (!ownedOk(card)) return false;
    if (wishlistOnly && !wishlist.has(card.id)) return false;
    if (filter !== 'all' && card.type !== filter) return false;
    if (expansionFilter !== 'all' && expansionForBoss(card) !== expansionFilter) return false;
    if (rarityFilter !== 'all' && card.rarity !== rarityFilter) return false;
    if (keywordFilter !== 'all' && !bossKeywords(card).includes(keywordFilter)) return false;
    return matches(card);
  };
  const sortedBosses = useMemo(() => {
    const list = BOSSES_SORTED.filter(bossMatches);
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'nameDesc') return [...list].sort((a, b) => b.name.localeCompare(a.name));
    if (sortBy === 'rarity')
      return [...list].sort(
        (a, b) => RARITIES[b.rarity].rank - RARITIES[a.rarity].rank || a.name.localeCompare(b.name),
      );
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
    if (sortBy === 'ownedDesc')
      return [...list].sort(
        (a, b) => (collection[b.id] || 0) - (collection[a.id] || 0) || a.name.localeCompare(b.name),
      );
    if (sortBy === 'ownedAsc')
      return [...list].sort(
        (a, b) => (collection[a.id] || 0) - (collection[b.id] || 0) || a.name.localeCompare(b.name),
      );
    return list;
  }, [
    collection,
    mastered,
    wishlist,
    filter,
    expansionFilter,
    keywordFilter,
    rarityFilter,
    sortBy,
    wishlistOnly,
    ownedFilter,
    query,
  ]);
  const visibleBosses = sortedBosses;
  const displayedBosses = sortedBosses.slice(0, visibleBossLimit);
  const visibleSpells = useMemo(
    () =>
      keywordFilter === 'all' && expansionFilter === 'all'
        ? SPELLS_SORTED.filter(
            (card) =>
              ownedOk(card) &&
              (!wishlistOnly || wishlist.has(card.id)) &&
              passesCommon(card) &&
              matches(card),
          )
        : [],
    [
      collection,
      mastered,
      wishlist,
      keywordFilter,
      expansionFilter,
      rarityFilter,
      wishlistOnly,
      ownedFilter,
      query,
    ],
  );
  const visibleTerrains = useMemo(
    () =>
      keywordFilter === 'all'
        ? TERRAINS_SORTED.filter(
            (card) =>
              ownedOk(card) &&
              (!wishlistOnly || wishlist.has(card.id)) &&
              (filter === 'all' || card.type === filter) &&
              (expansionFilter === 'all' || card.expansion === expansionFilter) &&
              (rarityFilter === 'all' || card.rarity === rarityFilter) &&
              matches(card),
          )
        : [],
    [
      collection,
      mastered,
      wishlist,
      keywordFilter,
      filter,
      expansionFilter,
      rarityFilter,
      wishlistOnly,
      ownedFilter,
      query,
    ],
  );

  const previewCard = selectedId && CARDS[selectedId] ? getCard(selectedId) : null;
  const previewMastery =
    previewCard?.kind === 'boss' ? masteryProgress(profile, previewCard.id) : null;
  const previewOwned = previewCard ? collection[previewCard.id] || 0 : 0;
  const previewExtras = previewCard ? Math.max(0, previewOwned - MAX_COPIES) : 0;
  const previewExtraValue = previewCard
    ? previewExtras * (DUST_VALUES[previewCard.rarity] || 0)
    : 0;
  const previewCost = previewCard ? CRAFT_COST[previewCard.rarity] || 0 : 0;

  function select(id) {
    setSelectedId(id);
  }

  function handleExchange() {
    try {
      const res = exchangeCoinsForDust(profile, 1);
      setProfile(res.profile);
      setToast(`Exchanged ${res.spent} coins for ${res.gained} Arcane Dust.`);
      playSound('dust');
    } catch (err) {
      setToast(err.message);
      playSound('click');
    }
  }

  function handleWishlist(cardId) {
    const card = getCard(cardId);
    const on = wishlist.has(cardId);
    setProfile((prev) => toggleWishlist(prev, cardId));
    setToast(on ? `Removed ${card.name} from wishlist.` : `Added ${card.name} to wishlist.`);
    playSound('click');
  }

  function handleCraft(cardId) {
    try {
      const card = getCard(cardId);
      const res = craftCard(profile, cardId);
      setProfile(res.profile);
      setToast(`Crafted ${card.name} for ${res.spent} dust.`);
      playSound('craft');
    } catch (err) {
      setToast(err.message);
      playSound('click');
    }
  }

  function handleDust(cardId) {
    try {
      const card = getCard(cardId);
      const res = dustExtras(profile, cardId);
      setProfile(res.profile);
      setToast(
        `Dusted ${res.dusted} extra ${res.dusted === 1 ? 'copy' : 'copies'} of ${card.name} for ${res.gained} dust.`,
      );
      playSound('dust');
    } catch (err) {
      setToast(err.message);
      playSound('click');
    }
  }

  function handleCraftWishlist() {
    try {
      const res = craftWishlistMissing(profile);
      setProfile(res.profile);
      setToast(`Crafted ${res.crafted.length} wishlist copies for ${res.spent} dust.`);
      playSound('craft');
    } catch (err) {
      setToast(err.message);
      playSound('click');
    }
  }

  function handleDustAll() {
    try {
      const res = dustAllExtras(profile);
      if (res.dusted === 0) {
        setToast('No extra copies to dust.');
        return;
      }
      setProfile(res.profile);
      setToast(`Dusted ${res.dusted} extra copies for ${res.gained} dust.`);
      playSound('dust');
    } catch (err) {
      setToast(err.message);
    }
  }

  return (
    <div className="menu collection-screen">
      <header className="page-head">
        <div className="section-label">Collection</div>
        <h1 className="page-title">Inspect, Craft & Dust</h1>
        <p className="page-sub">
          Every extra copy beyond {MAX_COPIES} can be dusted for <b>Arcane Dust</b>, then spent
          to craft the cards you're missing — up to {MAX_COPIES} copies of any card. Spells and
          terrain cards are crafted only (they no longer appear in packs).
        </p>
      </header>

      <div className="packs-stats">
        <div className="stat-box">
          <span className="stat-box__label">Arcane Dust</span>
          <span className="stat-box__value dust-value">
            <DustIcon size={20} /> {dust}
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Cards discovered</span>
          <span className="stat-box__value">
            {uniqueOwned} <small>/ {TOTAL_CARDS}</small>
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Playsets (×2)</span>
          <span className="stat-box__value">
            {playsetProgress} <small>/ {TOTAL_CARDS * MAX_COPIES}</small>
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Extra copies</span>
          <span className="stat-box__value">
            {extrasSummary.copies}{' '}
            <small>worth {extrasSummary.dust} dust</small>
          </span>
          <button
            type="button"
            className="btn collection-exchange-btn"
            onClick={handleExchange}
            disabled={profile.coins < COIN_EXCHANGE_COST}
            title={`Convert ${COIN_EXCHANGE_COST} coins into ${COIN_EXCHANGE_DUST} Arcane Dust`}
          >
            {COIN_EXCHANGE_COST} coins → {COIN_EXCHANGE_DUST} dust
          </button>
        </div>
      </div>

      <section className="collection-rarity" aria-label="Collection progress by rarity">
        {RARITY_ORDER.map((rarity) => {
          const row = rarityProgress[rarity] || { owned: 0, total: 0 };
          const pct = row.total ? Math.round((row.owned / row.total) * 100) : 0;
          return (
            <div className="collection-rarity__row" key={rarity}>
              <span className="collection-rarity__name" style={{ color: RARITIES[rarity].color }}>
                {RARITIES[rarity].name}
              </span>
              <div className="ach-progress__bar">
                <span style={{ width: `${pct}%` }} />
              </div>
              <b>
                {row.owned} / {row.total}
              </b>
            </div>
          );
        })}
      </section>

      <div className="builder">
        <section className="builder__main">
          <div className="collection-toolbar collection-toolbar--primary">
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
            <input
              type="search"
              className="collection-search"
              placeholder="Search name, raid or text…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search cards"
            />
            <button
              type="button"
              className="btn collection-filter-toggle"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
            >
              Filters
              {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''} {filtersOpen ? '▴' : '▾'}
            </button>
          </div>

          <div className="collection-toolbar collection-toolbar--kind">
            <div className="filter-chips kind-filter" role="group" aria-label="Filter by card kind">
              {[
                ['all', 'All cards'],
                ['boss', 'Bosses'],
                ['spell', 'Spells'],
                ['terrain', 'Terrains'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`filter-chip ${kindFilter === id ? 'is-active' : ''}`}
                  onClick={() => setKindFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="filter-chips" role="group" aria-label="Filter by ownership">
              <button
                type="button"
                className={`filter-chip ${ownedFilter === 'owned' ? 'is-active' : ''}`}
                onClick={() => setOwnedFilter((v) => (v === 'owned' ? 'all' : 'owned'))}
                aria-pressed={ownedFilter === 'owned'}
              >
                ✓ Owned
              </button>
              <button
                type="button"
                className={`filter-chip ${ownedFilter === 'missing' ? 'is-active' : ''}`}
                onClick={() => setOwnedFilter((v) => (v === 'missing' ? 'all' : 'missing'))}
                aria-pressed={ownedFilter === 'missing'}
              >
                Missing
              </button>
            </div>
          </div>

          <div className={`collection-toolbar collection-toolbar--filters ${filtersOpen ? 'is-open' : ''}`}>
            <select
              className="collection-select"
              value={expansionFilter}
              onChange={(e) => setExpansionFilter(e.target.value)}
              aria-label="Filter by expansion"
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
              aria-label="Filter by keyword"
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
              aria-label="Filter by rarity"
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
              <option value="ownedDesc">Sort: Owned (most → least)</option>
              <option value="ownedAsc">Sort: Owned (least → most)</option>
              <option value="rarity">Sort: Rarity (high → low)</option>
              <option value="nameDesc">Sort: Name (Z → A)</option>
            </select>
            <button
              type="button"
              className={`filter-chip ${ownedFilter === 'mastered' ? 'is-active' : ''}`}
              onClick={() => setOwnedFilter((v) => (v === 'mastered' ? 'all' : 'mastered'))}
              aria-pressed={ownedFilter === 'mastered'}
            >
              ★ Mastered ({mastered.size})
            </button>
            <button
              type="button"
              className={`filter-chip ${wishlistOnly ? 'is-active' : ''}`}
              onClick={() => setWishlistOnly((v) => !v)}
              aria-pressed={wishlistOnly}
            >
              ★ Wishlist ({wishlist.size})
            </button>
            {(expansionFilter !== 'all' || keywordFilter !== 'all' || rarityFilter !== 'all' || wishlistOnly || ownedFilter !== 'all' || kindFilter !== 'all') && (
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setExpansionFilter('all');
                  setKeywordFilter('all');
                  setRarityFilter('all');
                  setWishlistOnly(false);
                  setOwnedFilter('all');
                  setKindFilter('all');
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          <div className="collection-toolbar collection-toolbar--sub">
            <span className="collection-dust-note">
              <DustIcon size={12} /> Dust values: Common {DUST_VALUES.common} · Rare{' '}
              {DUST_VALUES.rare} · Epic {DUST_VALUES.epic} · Legendary {DUST_VALUES.legendary}
            </span>
            <button
              type="button"
              className="btn btn--ghost collection-dust-all"
              onClick={handleDustAll}
              disabled={extrasSummary.copies === 0}
              title={
                extrasSummary.copies === 0
                  ? 'No extra copies beyond 2 to dust'
                  : `Dust ${extrasSummary.copies} extra copies for ${extrasSummary.dust} dust`
              }
            >
              <DustIcon size={13} /> Dust all extras
              {extrasSummary.copies > 0 ? ` (+${extrasSummary.dust})` : ''}
            </button>
            <button
              type="button"
              className="btn btn--ghost collection-wish-craft"
              onClick={handleCraftWishlist}
              disabled={wishSummary.missing === 0 || !wishSummary.affordable}
              title={
                wishSummary.missing === 0
                  ? 'Wishlist is complete or empty'
                  : wishSummary.affordable
                    ? `Craft ${wishSummary.missing} missing wishlist copies for ${wishSummary.cost} dust`
                    : `Need ${wishSummary.cost - dust} more dust to craft your wishlist`
              }
            >
              ★ Craft wishlist ({wishSummary.missing}) — {wishSummary.cost} <DustIcon size={12} />
            </button>
          </div>

          {(kindFilter === 'all' || kindFilter === 'boss') && (
          <>
          <div className="builder-section-head">
            <h3>Bosses</h3>
            <span className="builder-section-note">
              {displayedBosses.length} of {sortedBosses.length} shown · click a card to inspect
            </span>
          </div>
          {sortedBosses.length === 0 ? (
            <p className="collection-empty">No bosses match your filters.</p>
          ) : (
            <div className="collection-grid">
              {displayedBosses.map((card) => {
                const t = TYPES[card.type];
                const rarity = RARITIES[card.rarity];
                const owned = collection[card.id] || 0;
                const extras = Math.max(0, owned - MAX_COPIES);
                const extraValue = extras * (DUST_VALUES[card.rarity] || 0);
                const cost = CRAFT_COST[card.rarity] || 0;
                const canCraft = owned < MAX_COPIES;
                const canAffordCraft = dust >= cost;
                const mastery = masteryProgress(profile, card.id);
                return (
                  <div
                    key={card.id}
                    className={`col-card ${owned === 0 ? 'is-locked' : ''} ${card.rarity === 'legendary' ? 'is-legendary' : ''} ${selectedId === card.id ? 'is-selected' : ''} ${mastery.tier > 0 ? `is-mastered mastery-${mastery.key}` : ''} ${wishlist.has(card.id) ? 'is-wishlisted' : ''}`}
                    style={{ '--tc': t.color, '--tc2': t.color2, '--rc': rarity.color }}
                    onClick={() => select(card.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        select(card.id);
                      }
                    }}
                    aria-label={`${card.name}, ${t.name}, ${card.hp} HP, owned ${owned}. Click to inspect.`}
                    title={`${card.name} — ${card.title}. Owned ${owned}.`}
                  >
                    <div className="col-art">
                      <Emblem name={card.emblem} className="col-art__emblem" />
                      <Portrait id={card.id} className="col-art__portrait" />
                      {owned === 0 && <span className="col-lock">Not owned</span>}
                      <RarityGem rarity={card.rarity} />
                      {mastery.tier > 0 && (
                        <span
                          className={`col-mastery col-mastery--${mastery.key}`}
                          title={`${mastery.label} mastery — ${mastery.wins} wins${mastery.nextAt ? ` · next at ${mastery.nextAt}` : ''}`}
                        >
                          {mastery.glyph}
                        </span>
                      )}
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
                        <span className="col-owned">
                          Owned {owned}
                          {extras > 0 ? ` · ${extras} extra` : ''}
                        </span>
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
                      <div className="collect-controls">
                        <button
                          type="button"
                          className={`collect-btn collect-btn--wish ${wishlist.has(card.id) ? 'is-active' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleWishlist(card.id);
                          }}
                          title={wishlist.has(card.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                          aria-label={wishlist.has(card.id) ? `Remove ${card.name} from wishlist` : `Add ${card.name} to wishlist`}
                        >
                          {wishlist.has(card.id) ? '★' : '☆'}
                        </button>
                        {extras > 0 && (
                          <button
                            type="button"
                            className="collect-btn collect-btn--dust"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDust(card.id);
                            }}
                            title={`Dust ${extras} extra ${extras === 1 ? 'copy' : 'copies'} for ${extraValue} dust`}
                          >
                            <DustIcon size={10} /> Dust +{extraValue}
                          </button>
                        )}
                        {canCraft && (
                          <button
                            type="button"
                            className={`collect-btn collect-btn--craft ${canAffordCraft ? '' : 'is-disabled'}`}
                            disabled={!canAffordCraft}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCraft(card.id);
                            }}
                            title={
                              canAffordCraft
                                ? `Craft ${card.name} for ${cost} dust`
                                : `Need ${cost - dust} more dust to craft ${card.name}`
                            }
                          >
                            Craft {cost} <DustIcon size={10} />
                          </button>
                        )}
                        {!canCraft && extras === 0 && (
                          <span className="collect-max">Max copies</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {displayedBosses.length < sortedBosses.length && (
            <LoadMoreSentinel
              onVisible={() => setVisibleBossLimit((n) => n + PAGE_SIZE)}
              label={`Loading more bosses… (${displayedBosses.length} of ${sortedBosses.length})`}
            />
          )}

          </>
          )}

          {(kindFilter === 'all' || kindFilter === 'spell') && (
          <>
          <div className="builder-section-head builder-section-head--spells">
            <h3>Spells</h3>
            <span className="builder-section-note">{visibleSpells.length} shown · cast 1 per turn</span>
          </div>
          {visibleSpells.length === 0 ? (
            <p className="collection-empty">No spells match your search.</p>
          ) : (
            <div className="spell-grid">
              {visibleSpells.map((card) => {
                const rarity = RARITIES[card.rarity];
                const owned = collection[card.id] || 0;
                const extras = Math.max(0, owned - MAX_COPIES);
                const extraValue = extras * (DUST_VALUES[card.rarity] || 0);
                const cost = CRAFT_COST[card.rarity] || 0;
                const canCraft = owned < MAX_COPIES;
                const canAffordCraft = dust >= cost;
                const visual = SPELL_VISUALS[card.id] || { emblem: 'star' };
                return (
                  <div
                    key={card.id}
                    className={`spell-row ${owned === 0 ? 'is-locked' : ''} ${card.rarity === 'legendary' ? 'is-legendary' : ''} ${selectedId === card.id ? 'is-selected' : ''}`}
                    style={{ '--rc': rarity.color }}
                    onClick={() => select(card.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        select(card.id);
                      }
                    }}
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
                        {extras > 0 ? ` · ${extras} extra` : ''}
                      </div>
                    </div>
                    <div className="collect-controls">
                      <button
                        type="button"
                        className={`collect-btn collect-btn--wish ${wishlist.has(card.id) ? 'is-active' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleWishlist(card.id);
                        }}
                        title={wishlist.has(card.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                      >
                        {wishlist.has(card.id) ? '★' : '☆'}
                      </button>
                      {extras > 0 && (
                        <button
                          type="button"
                          className="collect-btn collect-btn--dust"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDust(card.id);
                          }}
                          title={`Dust ${extras} extra ${extras === 1 ? 'copy' : 'copies'} for ${extraValue} dust`}
                        >
                          <DustIcon size={10} /> Dust +{extraValue}
                        </button>
                      )}
                      {canCraft && (
                        <button
                          type="button"
                          className={`collect-btn collect-btn--craft ${canAffordCraft ? '' : 'is-disabled'}`}
                          disabled={!canAffordCraft}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCraft(card.id);
                          }}
                          title={
                            canAffordCraft
                              ? `Craft ${card.name} for ${cost} dust`
                              : `Need ${cost - dust} more dust to craft ${card.name}`
                          }
                        >
                          Craft {cost} <DustIcon size={10} />
                        </button>
                      )}
                      {!canCraft && extras === 0 && (
                        <span className="collect-max">Max copies</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          </>
          )}

          {(kindFilter === 'all' || kindFilter === 'terrain') && (
          <>
          <div className="builder-section-head builder-section-head--spells">
            <h3>Terrain</h3>
            <span className="builder-section-note">{visibleTerrains.length} shown · 1 per deck · modifies the battle</span>
          </div>
          {visibleTerrains.length === 0 ? (
            <p className="collection-empty">No terrain cards match your search.</p>
          ) : (
            <div className="spell-grid">
              {visibleTerrains.map((card) => {
                const rarity = RARITIES[card.rarity];
                const owned = collection[card.id] || 0;
                const extras = Math.max(0, owned - MAX_COPIES);
                const extraValue = extras * (DUST_VALUES[card.rarity] || 0);
                const cost = CRAFT_COST[card.rarity] || 0;
                const canCraft = owned < MAX_COPIES;
                const canAffordCraft = dust >= cost;
                const t = TYPES[card.type];
                return (
                  <div
                    key={card.id}
                    className={`spell-row spell-row--terrain ${owned === 0 ? 'is-locked' : ''} ${card.rarity === 'legendary' ? 'is-legendary' : ''} ${selectedId === card.id ? 'is-selected' : ''}`}
                    style={{ '--rc': rarity.color }}
                    onClick={() => select(card.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        select(card.id);
                      }
                    }}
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
                        {owned === 0 ? 'Not owned' : `Owned ${owned}`}
                        {extras > 0 ? ` · ${extras} extra` : ''} · {t.name}
                      </div>
                    </div>
                    <div className="collect-controls">
                      <button
                        type="button"
                        className={`collect-btn collect-btn--wish ${wishlist.has(card.id) ? 'is-active' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleWishlist(card.id);
                        }}
                        title={wishlist.has(card.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                      >
                        {wishlist.has(card.id) ? '★' : '☆'}
                      </button>
                      {extras > 0 && (
                        <button
                          type="button"
                          className="collect-btn collect-btn--dust"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDust(card.id);
                          }}
                          title={`Dust ${extras} extra ${extras === 1 ? 'copy' : 'copies'} for ${extraValue} dust`}
                        >
                          <DustIcon size={10} /> Dust +{extraValue}
                        </button>
                      )}
                      {canCraft && (
                        <button
                          type="button"
                          className={`collect-btn collect-btn--craft ${canAffordCraft ? '' : 'is-disabled'}`}
                          disabled={!canAffordCraft}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCraft(card.id);
                          }}
                          title={
                            canAffordCraft
                              ? `Craft ${card.name} for ${cost} dust`
                              : `Need ${cost - dust} more dust to craft ${card.name}`
                          }
                        >
                          Craft {cost} <DustIcon size={10} />
                        </button>
                      )}
                      {!canCraft && extras === 0 && (
                        <span className="collect-max">Max copies</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </>
          )}
        </section>

        <aside className="builder__preview collection-preview">
          <div className="detail-label">Card Preview</div>
          {previewCard ? (
            <>
              <div className="builder-preview-card" aria-hidden="true">
                <HandCard card={previewCard} />
              </div>
              <p className="builder-preview-name">{previewCard.name}</p>
              <div className="collection-detail-meta">
                <span>
                  Owned {previewOwned} / {MAX_COPIES} for decks
                </span>
                {previewExtras > 0 && (
                  <span>
                    {previewExtras} extra {previewExtras === 1 ? 'copy' : 'copies'} · worth{' '}
                    {previewExtraValue} dust
                  </span>
                )}
                <span>{RARITIES[previewCard.rarity].name}</span>
                {previewMastery && (
                  <span>
                    Mastery {previewMastery.wins} wins ·{' '}
                    {previewMastery.tier > 0 ? previewMastery.label : 'Unranked'}
                    {previewMastery.nextAt ? ` (next at ${previewMastery.nextAt})` : ''}
                  </span>
                )}
              </div>
              <div className="collection-detail-actions">
                {previewExtras > 0 && (
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => handleDust(previewCard.id)}
                  >
                    Dust {previewExtras} extra {previewExtras === 1 ? 'copy' : 'copies'} · +
                    {previewExtraValue} <DustIcon size={12} />
                  </button>
                )}
                {previewOwned < MAX_COPIES && (
                  <button
                    type="button"
                    className={`btn ${dust >= previewCost ? 'btn--primary' : ''}`}
                    disabled={dust < previewCost}
                    onClick={() => handleCraft(previewCard.id)}
                    title={
                      dust >= previewCost
                        ? `Craft ${previewCard.name} for ${previewCost} dust`
                        : `Need ${previewCost - dust} more dust`
                    }
                  >
                    Craft copy · {previewCost} <DustIcon size={12} />
                  </button>
                )}
                {previewExtras === 0 && previewOwned >= MAX_COPIES && (
                  <span className="collection-detail-done">Max copies owned</span>
                )}
              </div>
              <p className="builder-preview-note">
                Extra copies beyond {MAX_COPIES} can be dusted; spend dust to craft missing cards.
              </p>
            </>
          ) : (
            <>
              <div className="builder-preview-empty">
                Select a card to preview, craft or dust extra copies.
              </div>
              <p className="builder-preview-note">Click any card tile or spell row.</p>
            </>
          )}
        </aside>
      </div>

      {showBackTop && (
        <button
          type="button"
          className="btn back-to-top-btn"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
        >
          ↑ Top
        </button>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
