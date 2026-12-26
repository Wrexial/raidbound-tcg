import { useEffect, useState } from 'react';
import {
  BOSS_LIST,
  SPELL_LIST,
  CARDS,
  TYPES,
  RARITIES,
  TYPE_ORDER,
  getCard,
} from '../data/cards.js';
import {
  DECK_BOSSES,
  DECK_SPELLS,
  MAX_COPIES,
  MAX_DECKS,
  validateDeck,
  canAddCard,
  createDeck,
  renameDeck,
  deleteDeck,
  setActiveDeck,
  setDeckCards,
} from '../game/collection.js';
import { HandCard, SPELL_VISUALS } from './CardView.jsx';
import { Emblem, TypeIcon, MightIcon, RarityGem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import { SpellIcon } from './SpellIcon.jsx';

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

export default function DeckBuilder({ profile, setProfile, initialDeckId, onGoPlay }) {
  const [selectedId, setSelectedId] = useState(() => {
    if (initialDeckId && profile.decks.some((d) => d.id === initialDeckId)) return initialDeckId;
    return profile.activeDeckId || profile.decks[0]?.id || null;
  });
  const [filter, setFilter] = useState('all');
  const [previewId, setPreviewId] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  const deck =
    profile.decks.find((d) => d.id === selectedId) ||
    profile.decks.find((d) => d.id === profile.activeDeckId) ||
    profile.decks[0];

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
  const bossCount = deck.cards.filter((id) => CARDS[id]?.kind === 'boss').length;
  const spellCount = deck.cards.length - bossCount;
  const copiesOf = (id) => deck.cards.filter((x) => x === id).length;

  const previewCardId = previewId && CARDS[previewId] ? previewId : deck.cards[0] || null;
  const previewCard = previewCardId ? getCard(previewCardId) : null;
  const visibleBosses =
    filter === 'all' ? BOSSES_SORTED : BOSSES_SORTED.filter((b) => b.type === filter);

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

  return (
    <div className="menu builder-screen">
      <header className="page-head">
        <div className="section-label">Deck Builder</div>
        <h1 className="page-title">Build Your Raid Deck</h1>
        <p className="page-sub">
          A deck needs exactly <b>6 bosses</b> and <b>5 spells</b>, with at most <b>2 copies</b>{' '}
          of any card you own. Open packs to discover more bosses and extra copies.
        </p>
      </header>

      <div className="deck-strip" aria-label="Your decks">
        {profile.decks.map((d) => {
          const v = validateDeck(d.cards, profile.collection);
          return (
            <button
              key={d.id}
              type="button"
              className={`deck-pill ${d.id === deck.id ? 'is-active' : ''}`}
              onClick={() => handleSelectDeck(d.id)}
              aria-pressed={d.id === deck.id}
            >
              {d.id === profile.activeDeckId && <span className="deck-pill__active">Active</span>}
              <span className="deck-pill__name">{d.name || 'Untitled Deck'}</span>
              <span className={`deck-pill__status ${v.valid ? 'is-ready' : ''}`}>
                {v.valid ? 'Ready for battle' : `${v.bossCount}/${DECK_BOSSES} bosses · ${v.spellCount}/${DECK_SPELLS} spells`}
              </span>
            </button>
          );
        })}
        <button type="button" className="deck-pill deck-pill--new" onClick={handleNewDeck}>
          + New Deck
        </button>
      </div>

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
            <div className="builder-counts">
              <span className={`count-chip ${bossCount === DECK_BOSSES ? 'is-ok' : 'is-warn'}`}>
                Bosses {bossCount}/{DECK_BOSSES}
              </span>
              <span className={`count-chip ${spellCount === DECK_SPELLS ? 'is-ok' : 'is-warn'}`}>
                Spells {spellCount}/{DECK_SPELLS}
              </span>
            </div>
            <div className="builder-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleDelete}
                disabled={profile.decks.length <= 1}
                title={profile.decks.length <= 1 ? 'You need at least one deck' : 'Delete this deck'}
              >
                Delete
              </button>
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

          <div className="builder-section-head">
            <h3>Bosses</h3>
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

          <div className="collection-grid">
            {visibleBosses.map((card) => {
              const t = TYPES[card.type];
              const rarity = RARITIES[card.rarity];
              const owned = profile.collection[card.id] || 0;
              const copies = copiesOf(card.id);
              const check = canAddCard(deck.cards, card.id, profile.collection);
              return (
                <div
                  key={card.id}
                  className={`col-card ${owned === 0 ? 'is-locked' : ''} ${copies > 0 ? 'in-deck' : ''}`}
                  style={{ '--tc': t.color, '--tc2': t.color2, '--rc': rarity.color }}
                  onMouseEnter={() => setPreviewId(card.id)}
                  onClick={() => setPreviewId(card.id)}
                  title={`${card.name} — ${card.title}. Owned ${owned}.`}
                >
                  <div className="col-art">
                    <Emblem name={card.emblem} className="col-art__emblem" />
                    <Portrait id={card.id} className="col-art__portrait" />
                    {owned === 0 && <span className="col-lock">Not owned</span>}
                    <RarityGem rarity={card.rarity} />
                    {copies > 0 && <span className="col-in-deck">×{copies} in deck</span>}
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

          <div className="builder-section-head builder-section-head--spells">
            <h3>Spells</h3>
            <span className="builder-section-note">Cast 1 per turn · ignore type matchups</span>
          </div>
          <div className="spell-grid">
            {SPELLS_SORTED.map((card) => {
              const rarity = RARITIES[card.rarity];
              const owned = profile.collection[card.id] || 0;
              const copies = copiesOf(card.id);
              const check = canAddCard(deck.cards, card.id, profile.collection);
              const visual = SPELL_VISUALS[card.id] || { emblem: 'star' };
              return (
                <div
                  key={card.id}
                  className={`spell-row ${owned === 0 ? 'is-locked' : ''} ${copies > 0 ? 'in-deck' : ''}`}
                  style={{ '--rc': rarity.color }}
                  onMouseEnter={() => setPreviewId(card.id)}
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
        </section>

        <aside className="builder__preview">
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
            Use − / + to add or remove copies. You can run up to 2 copies of any card you own.
          </p>
        </aside>
      </div>

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
