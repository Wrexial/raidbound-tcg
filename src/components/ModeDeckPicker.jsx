import { getCard, TYPES } from '../data/cards.js';
import { getLeader } from '../data/leaders.js';
import { getValidDecks, deckToBattleDeck } from '../game/collection.js';
import { Emblem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';

/**
 * Compact deck selector shared by Campaign and Boss Rush.
 * Only battle-ready decks (6 bosses + 5 spells + 1 terrain) are offered.
 */
export default function ModeDeckPicker({
  profile,
  deckId,
  onChange,
  onGoDecks,
  label = 'Choose Your Deck',
}) {
  const decks = getValidDecks(profile);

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

  return (
    <section className="mode-deck-picker">
      <div className="mode-deck-picker__head">
        <h3>{label}</h3>
        {onGoDecks && (
          <button type="button" className="link-btn" onClick={onGoDecks}>
            Edit decks
          </button>
        )}
      </div>
      <div className="mode-deck-list" role="listbox" aria-label={label}>
        {decks.map((deck) => {
          const battle = deckToBattleDeck(deck);
          const selected = deck.id === deckId;
          return (
            <button
              key={deck.id}
              type="button"
              role="option"
              aria-selected={selected}
              className={`mode-deck ${selected ? 'is-selected' : ''}`}
              onClick={() => onChange(deck.id)}
            >
              <span className="mode-deck__name">{deck.name || 'Untitled Deck'}</span>
              <span className="mode-deck__leader">
                Leader · {getLeader(battle.leaderId).name}
              </span>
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
        })}
      </div>
    </section>
  );
}
