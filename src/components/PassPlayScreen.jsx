import { useState } from 'react';
import { getValidDecks, deckToBattleDeck } from '../game/collection.js';
import { getLeader } from '../data/leaders.js';
import ModeDeckPicker from './ModeDeckPicker.jsx';
import { playSound } from '../audio.js';

export default function PassPlayScreen({ profile, onStart, onGoDecks }) {
  const [p1DeckId, setP1DeckId] = useState(profile.activeDeckId || null);
  const [p2DeckId, setP2DeckId] = useState(null);

  const validDecks = getValidDecks(profile);
  const p1Deck =
    validDecks.find((d) => d.id === p1DeckId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;
  const p2Deck =
    validDecks.find((d) => d.id === p2DeckId) ||
    validDecks.find((d) => d.id !== p1Deck?.id) ||
    p1Deck ||
    null;
  const p1Leader = p1Deck ? getLeader(p1Deck.leaderId) : null;
  const p2Leader = p2Deck ? getLeader(p2Deck.leaderId) : null;

  function start() {
    if (!p1Deck || !p2Deck) return;
    playSound('click');
    onStart({
      playerDeck: deckToBattleDeck(p1Deck),
      aiDeck: deckToBattleDeck(p2Deck),
      playerLeaderId: p1Leader.id,
      aiLeaderId: p2Leader.id,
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
          Take turns on the same screen. Both players pick from the same collected deck list — each
          deck brings its own Raid Leader, terrain and cards. The device tells you when to pass it
          over and hides the active player's hand until they are ready.
        </p>
      </header>

      <div className="pass-setup-grid">
        <section className="rush-panel">
          <div className="rush-panel__label">Player 1</div>
          <h2 className="rush-panel__title">Choose Player 1's Deck</h2>
          <ModeDeckPicker
            profile={profile}
            deckId={p1Deck?.id}
            onChange={setP1DeckId}
            onGoDecks={onGoDecks}
            label="Player 1 Deck"
            hideHeading
          />
          {p1Leader && (
            <div className="pass-leader-preview">
              <span>Raid Leader</span>
              <b>
                {p1Leader.name} — {p1Leader.power.name}
              </b>
              <small>{p1Leader.power.text} (once per game)</small>
            </div>
          )}
        </section>

        <section className="rush-panel">
          <div className="rush-panel__label">Player 2</div>
          <h2 className="rush-panel__title">Choose Player 2's Deck</h2>
          <ModeDeckPicker
            profile={profile}
            deckId={p2Deck?.id}
            onChange={setP2DeckId}
            onGoDecks={onGoDecks}
            label="Player 2 Deck"
            hideHeading
          />
          {p2Leader && (
            <div className="pass-leader-preview">
              <span>Raid Leader</span>
              <b>
                {p2Leader.name} — {p2Leader.power.name}
              </b>
              <small>{p2Leader.power.text} (once per game)</small>
            </div>
          )}
        </section>
      </div>

      <section className="rush-panel pass-start-panel">
        {p1Deck && p2Deck && p1Leader && p2Leader && (
          <div className="pass-matchup-summary" aria-label="Matchup summary">
            <div className="pass-matchup-side">
              <span className="pass-matchup-side__label">Player 1</span>
              <b>{p1Deck.name || 'Raid Deck'}</b>
              <small>{p1Leader.name} · {p1Leader.power.name}</small>
            </div>
            <span className="pass-matchup-vs" aria-hidden="true">VS</span>
            <div className="pass-matchup-side pass-matchup-side--right">
              <span className="pass-matchup-side__label">Player 2</span>
              <b>{p2Deck.name || 'Raid Deck'}</b>
              <small>{p2Leader.name} · {p2Leader.power.name}</small>
            </div>
          </div>
        )}
        <button
          type="button"
          className="btn btn--primary btn--big pass-start-btn"
          onClick={start}
          disabled={!p1Deck || !p2Deck}
        >
          Start Pass &amp; Play
        </button>
        <p className="pack-note">
          Both players can use any battle-ready deck from your collection — including the same
          deck. Leaders are locked to each deck in the Deck Builder, so pick decks with the
          commanders you want.
        </p>
      </section>
    </div>
  );
}
