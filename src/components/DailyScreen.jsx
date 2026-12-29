import { useEffect, useState } from 'react';
import { getCard, TYPES } from '../data/cards.js';
import { deckToBattleDeck, getValidDecks } from '../game/collection.js';
import {
  getDailyChallenge,
  isDailyCleared,
  DAILY_REWARD_COINS,
  DAILY_REWARD_DUST,
  DAILY_REWARD_XP,
} from '../game/daily.js';
import { ruleChips } from '../game/rules.js';
import { formatDateKey } from '../game/format.js';
import { normalizeAiDifficulty } from '../game/ai.js';
import { CoinIcon, DustIcon, Emblem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import ModeDeckPicker from './ModeDeckPicker.jsx';
import { playSound } from '../audio.js';

export default function DailyScreen({ profile, onStartBattle, onGoDecks }) {
  const [deckId, setDeckId] = useState(profile.activeDeckId || null);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState(null);
  const challenge = getDailyChallenge(new Date());
  const cleared = isDailyCleared(profile);
  const validDecks = getValidDecks(profile);
  const selectedDeck =
    validDecks.find((d) => d.id === deckId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;
  const chips = ruleChips(challenge.rules);
  const terrain = getCard(challenge.enemyDeck.terrain);
  const prettyDate = formatDateKey(challenge.dateKey);
  const difficulty = normalizeAiDifficulty(profile.settings?.aiDifficulty);
  const difficultyLabel = { easy: 'Easy', normal: 'Normal', hard: 'Hard' }[difficulty] || 'Normal';

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  function start() {
    if (!selectedDeck) {
      setError('Choose a battle-ready deck first.');
      return;
    }
    setError(null);
    playSound('click');
    onStartBattle({
      playerDeck: deckToBattleDeck(selectedDeck),
      aiDeck: challenge.enemyDeck,
      rules: challenge.rules,
      mode: 'daily',
      daily: challenge,
      dailyKey: challenge.dateKey,
    });
  }

  function copySeed() {
    const text = `Raidbound Daily ${challenge.dateKey} — ${challenge.name} (${challenge.modifierName})`;
    try {
      navigator.clipboard?.writeText(text);
      setToast('Daily seed copied to clipboard!');
      playSound('click');
    } catch {
      setToast(text);
    }
  }

  return (
    <div className="menu daily-screen">
      <header className="page-head">
        <div className="section-label">Daily Challenge · {prettyDate}</div>
        <h1 className="page-title">{challenge.name}</h1>
        <p className="page-sub">
          A seeded encounter everyone shares today. First clear pays{' '}
          <b>
            <CoinIcon size={12} /> {DAILY_REWARD_COINS} coins
          </b>
          ,{' '}
          <b>
            <DustIcon size={12} /> {DAILY_REWARD_DUST} dust
          </b>{' '}
          and <b>+{DAILY_REWARD_XP} XP</b>. Replays are for practice only.
        </p>
        <div className="reward-strip">
          <span className="reward-chip">
            Modifier · {challenge.modifierName}
          </span>
          <span className="reward-chip">AI · {difficultyLabel}</span>
          <span className={`reward-chip ${cleared ? 'reward-chip--cleared' : ''}`}>
            {cleared ? 'Cleared today ✓' : 'Not cleared yet'}
          </span>
        </div>
      </header>

      <div className="daily-challenge-grid">
        <section className="rush-panel">
          <div className="rush-panel__label">Today's Encounter</div>
          <h2 className="rush-panel__title">Enemy Deck &amp; Modifiers</h2>
          <div className="mission-card__mods">
            {chips.map((chip) => (
              <span className="rule-chip rule-chip--danger" key={chip}>
                {chip}
              </span>
            ))}
          </div>
          <p className="rush-panel__note">
            {challenge.modifierText} · Terrain · {terrain.name}
          </p>
          <div className="mission-bosses mission-bosses--rush">
            {challenge.enemyDeck.bosses.map((id) => {
              const card = getCard(id);
              const t = TYPES[card.type];
              return (
                <span
                  key={id}
                  className="mission-boss"
                  style={{ '--tc': t.color, '--tc2': t.color2 }}
                  title={`${card.name} — ${t.name}, ${card.hp} HP`}
                >
                  <Emblem name={card.emblem} />
                  <Portrait id={id} />
                </span>
              );
            })}
          </div>
          <div className="rush-panel__roster-names">
            {challenge.enemyDeck.bosses.map((id, i) => (
              <span key={`${id}-${i}`}>{getCard(id).name}</span>
            ))}
          </div>
          <div className="enemy-spells-list" aria-label="Enemy spells">
            {challenge.enemyDeck.spells.map((id) => (
              <span className="enemy-spell-chip" key={id}>
                {getCard(id).name}
              </span>
            ))}
          </div>
          <button type="button" className="link-btn daily-seed-btn" onClick={copySeed}>
            📋 Copy Daily Seed
          </button>
        </section>

        <section className="rush-panel">
          <div className="rush-panel__label">Your Loadout</div>
          <ModeDeckPicker
            profile={profile}
            deckId={selectedDeck?.id}
            onChange={setDeckId}
            onGoDecks={onGoDecks}
            label="Choose Your Daily Deck"
          />
          <div className="rush-actions">
            <button
              type="button"
              className="btn btn--primary btn--big"
              onClick={start}
              disabled={!selectedDeck}
            >
              {cleared ? 'Replay Daily Challenge' : 'Enter Daily Challenge'}
            </button>
          </div>
          {error && (
            <p className="arena-error" role="alert">
              {error}
            </p>
          )}
          <p className="pack-note">
            Everyone gets the same enemy deck, terrain and modifier today ({prettyDate}).
            Difficulty is <b>{difficultyLabel}</b> from your saved AI setting on the Battle tab.
          </p>
        </section>
      </div>

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
