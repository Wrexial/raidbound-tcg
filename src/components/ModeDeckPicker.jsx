import { useEffect, useMemo, useRef, useState } from 'react';
import { getCard, TYPES } from '../data/cards.js';
import { getLeader } from '../data/leaders.js';
import { getValidDecks, deckToBattleDeck } from '../game/collection.js';
import { Emblem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';

/**
 * Compact deck selector shared by Campaign, Boss Rush, Crawl and the other modes.
 * Only battle-ready decks (6 bosses + 5 spells + 1 terrain) are offered.
 * The selected deck is shown as a compact summary; the full list opens in a
 * searchable dialog so the mode's primary action stays above the fold.
 */
export default function ModeDeckPicker({
  profile,
  deckId,
  onChange,
  onGoDecks,
  label = 'Choose Your Deck',
  hideHeading = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchRef = useRef(null);

  const decks = getValidDecks(profile);
  const selected = decks.find((d) => d.id === deckId) || decks[0] || null;

  const searchableDecks = useMemo(() => {
    return decks.map((deck) => {
      const battle = deckToBattleDeck(deck);
      const leader = getLeader(battle.leaderId);
      const bossNames = battle.bosses.map((id) => getCard(id).name);
      return {
        deck,
        battle,
        leader,
        searchText: [deck.name, leader.name, ...bossNames].join(' ').toLowerCase(),
      };
    });
  }, [decks]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return undefined;
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    const focusTimer = setTimeout(() => searchRef.current?.focus(), 30);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (decks.length === 0) {
    return (
      <section className="mode-deck-picker">
        <div className="mode-deck-picker__head">
          <h3>{label}</h3>
        </div>
        <div className="mode-deck-empty">
          <p>You need a battle-ready deck (6 bosses, 5 spells and 1 terrain) to enter.</p>
          {onGoDecks && (
            <button type="button" className="btn btn--primary" onClick={onGoDecks}>
              Open Deck Builder
            </button>
          )}
        </div>
      </section>
    );
  }

  const selectedBattle = selected ? deckToBattleDeck(selected) : null;
  const selectedLeader = selectedBattle ? getLeader(selectedBattle.leaderId) : null;
  const q = query.trim().toLowerCase();
  const filtered = q
    ? searchableDecks.filter((entry) => entry.searchText.includes(q))
    : searchableDecks;

  function choose(nextId) {
    onChange(nextId);
    setOpen(false);
  }

  return (
    <section className="mode-deck-picker">
      {!hideHeading ? (
        <div className="mode-deck-picker__head">
          <h3>{label}</h3>
          {onGoDecks && (
            <button type="button" className="link-btn" onClick={onGoDecks}>
              Edit decks
            </button>
          )}
        </div>
      ) : (
        <div className="mode-deck-picker__head mode-deck-picker__head--compact">
          <span className="visually-hidden">{label}</span>
          {onGoDecks && (
            <button type="button" className="link-btn" onClick={onGoDecks}>
              Edit decks
            </button>
          )}
        </div>
      )}

      {selected && selectedBattle && selectedLeader && (
        <div className="mode-deck-selected">
          <div className="mode-deck-selected__main">
            <span className="mode-deck-selected__label">Selected deck</span>
            <b className="mode-deck-selected__name">{selected.name || 'Untitled Deck'}</b>
            <span className="mode-deck-selected__leader">
              Leader · {selectedLeader.name} ({selectedLeader.power.name})
            </span>
            <span className="mode-deck-selected__bosses">
              {selectedBattle.bosses.map((id) => getCard(id).name).join(' · ')}
            </span>
          </div>
          <div className="mode-deck-selected__emblems" aria-hidden="true">
            {selectedBattle.bosses.map((id, idx) => {
              const card = getCard(id);
              const t = TYPES[card.type];
              return (
                <span
                  key={`${id}-${idx}`}
                  className="mode-deck__emblem"
                  style={{ '--tc': t.color, '--tc2': t.color2 }}
                  title={`${card.name} (${t.name})`}
                >
                  <Emblem name={card.emblem} />
                  <Portrait id={id} className="mode-deck__img" />
                </span>
              );
            })}
          </div>
          <div className="mode-deck-selected__actions">
            <button type="button" className="btn" onClick={() => setOpen(true)}>
              Change deck
            </button>
          </div>
        </div>
      )}

      {open && (
        <div className="deck-picker-overlay" onClick={() => setOpen(false)}>
          <div
            className="deck-picker-modal"
            role="dialog"
            aria-modal="true"
            aria-label={label}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="deck-picker-modal__head">
              <div>
                <span className="section-label">Deck picker</span>
                <h3>{label}</h3>
              </div>
              <button type="button" className="btn btn--ghost" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <input
              ref={searchRef}
              type="search"
              className="collection-search"
              placeholder="Search decks, leaders, bosses…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search decks"
            />
            <div className="deck-picker-modal__list" role="listbox" aria-label={label}>
              {filtered.length === 0 ? (
                <p className="collection-empty">No decks match your search.</p>
              ) : (
                filtered.map(({ deck, battle, leader }) => {
                  const isSelected = selected && deck.id === selected.id;
                  return (
                    <button
                      key={deck.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`mode-deck ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => choose(deck.id)}
                    >
                      <span className="mode-deck__name">{deck.name || 'Untitled Deck'}</span>
                      <span className="mode-deck__leader">Leader · {leader.name}</span>
                      <span className="mode-deck__emblems">
                        {battle.bosses.map((id, idx) => {
                          const card = getCard(id);
                          const t = TYPES[card.type];
                          return (
                            <span
                              key={`${id}-${idx}`}
                              className="mode-deck__emblem"
                              style={{ '--tc': t.color, '--tc2': t.color2 }}
                              title={`${card.name} (${t.name})`}
                            >
                              <Emblem name={card.emblem} />
                              <Portrait id={id} className="mode-deck__img" />
                            </span>
                          );
                        })}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
            {onGoDecks && (
              <div className="deck-picker-modal__foot">
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setOpen(false);
                    onGoDecks();
                  }}
                >
                  Manage decks →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
