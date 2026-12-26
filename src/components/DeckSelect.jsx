import { useState } from 'react';
import { DECKS } from '../data/decks.js';
import { getCard, TYPES } from '../data/cards.js';
import { HandCard } from './CardView.jsx';
import { RulesModal } from './RulesModal.jsx';
import { Emblem, TypeIcon } from './icons.jsx';
import { Portrait } from './Portrait.jsx';

export default function DeckSelect({ onStart }) {
  const [selectedId, setSelectedId] = useState(DECKS[0].id);
  const [showRules, setShowRules] = useState(false);

  const selected = DECKS.find((d) => d.id === selectedId) || DECKS[0];

  const spellCounts = {};
  for (const id of selected.spells) {
    spellCounts[id] = (spellCounts[id] || 0) + 1;
  }
  const featured = getCard(selected.bosses[0]);

  function start() {
    const options = DECKS.filter((d) => d.id !== selected.id);
    const opponent = options[Math.floor(Math.random() * options.length)];
    onStart({ playerDeck: selected, aiDeck: opponent });
  }

  return (
    <div className="menu">
      <header className="menu__hero">
        <div className="menu__kicker">Raid bosses · Simple card battles</div>
        <h1 className="menu__title">
          Raidbound <span>TCG</span>
        </h1>
        <p className="menu__tagline">
          Command legendary raid bosses, channel Might, and strike their weaknesses.
          Knock out every enemy boss to win the raid.
        </p>
        <div className="menu__hero-actions">
          <button type="button" className="btn btn--ghost" onClick={() => setShowRules(true)}>
            How to Play
          </button>
        </div>
      </header>

      <div className="section-label">Choose Your Deck</div>
      <div className="deck-grid">
        {DECKS.map((deck) => {
          const accent = TYPES[deck.accent];
          const isSelected = deck.id === selected.id;
          return (
            <button
              type="button"
              key={deck.id}
              className={`deck-tile ${isSelected ? 'deck-tile--selected' : ''}`}
              style={{ '--accent': accent.glow }}
              onClick={() => setSelectedId(deck.id)}
              aria-pressed={isSelected}
            >
              <div className="deck-tile__glow" aria-hidden="true" />
              <div className="deck-tile__top">
                <span className="deck-tile__name">{deck.name}</span>
                {isSelected && <span className="deck-tile__check">Selected</span>}
              </div>
              <p className="deck-tile__tag">{deck.tagline}</p>
              <div className="deck-tile__emblems">
                {deck.bosses.map((id) => {
                  const card = getCard(id);
                  const t = TYPES[card.type];
                  return (
                    <span
                      key={id}
                      className="deck-emblem"
                      style={{ '--tc': t.color, '--tc2': t.color2 }}
                      title={`${card.name} (${t.name})`}
                    >
                      <Emblem name={card.emblem} />
                      <Portrait id={id} className="deck-emblem__img" />
                    </span>
                  );
                })}
              </div>
            </button>
          );
        })}
      </div>

      <section className="deck-detail">
        <div className="deck-detail__main">
          <div className="deck-detail__head">
            <h2>{selected.name}</h2>
            <p>{selected.tagline}</p>
          </div>

          <h3 className="detail-label">
            Bosses <span>{selected.bosses.length}</span>
          </h3>
          <div className="roster-grid">
            {selected.bosses.map((id, idx) => {
              const card = getCard(id);
              const t = TYPES[card.type];
              return (
                <div
                  className="roster-item"
                  key={`${id}-${idx}`}
                  style={{ '--tc': t.color, '--tc2': t.color2 }}
                  title={`${card.name} — ${card.title}. ${card.hp} HP. Strong against ${TYPES[t.strong].name}, weak to ${TYPES[t.weak].name}.`}
                >
                  <div className="roster-item__art">
                    <Emblem name={card.emblem} />
                    <Portrait id={id} className="roster-item__portrait" />
                  </div>
                  <div className="roster-item__info">
                    <div className="roster-item__name">{card.name}</div>
                    <div className="roster-item__meta">
                      <span style={{ color: t.color }}>
                        <TypeIcon type={card.type} size={10} /> {t.name}
                      </span>
                      <span>· {card.hp} HP</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <h3 className="detail-label">
            Spells <span>{selected.spells.length}</span>
          </h3>
          <div className="spell-list">
            {Object.entries(spellCounts).map(([id, count]) => {
              const spell = getCard(id);
              return (
                <div className="spell-chip" key={id} title={spell.text}>
                  <b>{spell.name}</b>
                  <span>×{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="deck-side">
          <div className="featured-card" aria-hidden="true">
            <HandCard card={featured} />
          </div>
          <div className="deck-side__meta">
            <b>{selected.bosses.length + selected.spells.length} cards</b> · {selected.bosses.length}{' '}
            bosses · {selected.spells.length} spells
          </div>
          <button type="button" className="btn btn--primary btn--big" onClick={start}>
            Enter the Raid
          </button>
          <p className="deck-side__note">
            The enemy picks one of the other two decks at random.
          </p>
        </aside>
      </section>

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
