import { useState } from 'react';
import { DECKS } from '../data/decks.js';
import { getCard, TYPES } from '../data/cards.js';
import { LEADERS } from '../data/leaders.js';
import { getValidDecks, deckToBattleDeck, presetToBattleDeck } from '../game/collection.js';
import { Emblem, TypeIcon } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import ModeDeckPicker from './ModeDeckPicker.jsx';
import { playSound } from '../audio.js';

export default function PassPlayScreen({ profile, onStart, onGoDecks }) {
  const [deckId, setDeckId] = useState(profile.activeDeckId || null);
  const [p2DeckId, setP2DeckId] = useState(DECKS[1]?.id || DECKS[0].id);
  const [p2LeaderId, setP2LeaderId] = useState('jaina');
  const validDecks = getValidDecks(profile);
  const p1Deck =
    validDecks.find((d) => d.id === deckId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;
  const p2Deck = DECKS.find((d) => d.id === p2DeckId) || DECKS[0];

  function start() {
    if (!p1Deck) return;
    playSound('click');
    onStart({
      playerDeck: deckToBattleDeck(p1Deck),
      aiDeck: presetToBattleDeck(p2Deck),
      playerLeaderId: profile.leaderId || 'ragnaros',
      aiLeaderId: p2LeaderId,
      playerLabel: 'Player 1',
      aiLabel: 'Player 2',
    });
  }

  return (
    <div className="menu pass-screen">
      <header className="page-head">
        <div className="section-label">Pass &amp; Play · Local Hotseat</div>
        <h1 className="page-title">Two Players, One Device</h1>
        <p className="page-sub">
          Take turns on the same screen. The device tells you when to pass it over, hides the
          active player's hand until they are ready, and lets both players use their own Raid
          Leader power. No collection needed for Player 2.
        </p>
      </header>

      <div className="pass-setup-grid">
        <section className="rush-panel">
          <div className="rush-panel__label">Player 1</div>
          <h2 className="rush-panel__title">Your Deck &amp; Leader</h2>
          <ModeDeckPicker
            profile={profile}
            deckId={p1Deck?.id}
            onChange={setDeckId}
            onGoDecks={onGoDecks}
            label="Player 1 Deck"
          />
          <p className="pack-note">
            Player 1 uses the Raid Leader selected on the Battle screen (
            <b>{LEADERS.find((l) => l.id === (profile.leaderId || 'ragnaros'))?.name}</b>).
          </p>
        </section>

        <section className="rush-panel">
          <div className="rush-panel__label">Player 2</div>
          <h2 className="rush-panel__title">Pick a Preset Raid Deck</h2>
          <div className="pass-decks">
            {DECKS.map((deck) => {
              const active = deck.id === p2Deck.id;
              const firstCard = getCard(deck.bosses[0]);
              const t = TYPES[firstCard.type];
              return (
                <button
                  key={deck.id}
                  type="button"
                  className={`mode-deck ${active ? 'is-selected' : ''}`}
                  onClick={() => {
                    setP2DeckId(deck.id);
                    playSound('click');
                  }}
                  style={{ '--tc': t.color, '--tc2': t.color2 }}
                >
                  <span className="mode-deck__name">{deck.name}</span>
                  <span className="mode-deck__emblems">
                    {deck.bosses.map((id, idx) => {
                      const card = getCard(id);
                      const ct = TYPES[card.type];
                      return (
                        <span
                          key={`${id}-${idx}`}
                          className="mode-deck__emblem"
                          style={{ '--tc': ct.color, '--tc2': ct.color2 }}
                          title={card.name}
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
          <label className="pass-leader-select">
            <span>Player 2 Raid Leader</span>
            <select
              className="collection-select"
              value={p2LeaderId}
              onChange={(e) => setP2LeaderId(e.target.value)}
            >
              {LEADERS.map((leader) => (
                <option key={leader.id} value={leader.id}>
                  {leader.name} — {leader.power.name}
                </option>
              ))}
            </select>
            <small>
              {
                LEADERS.find((l) => l.id === p2LeaderId)?.power.text
              }
            </small>
          </label>
          <div className="rush-actions">
            <button
              type="button"
              className="btn btn--primary btn--big"
              onClick={start}
              disabled={!p1Deck}
            >
              Start Pass &amp; Play
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
