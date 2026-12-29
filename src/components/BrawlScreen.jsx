import { useState } from 'react';
import { getCard, TYPES } from '../data/cards.js';
import { deckToBattleDeck, getValidDecks } from '../game/collection.js';
import {
  getWeeklyBrawl,
  getBrawlHistory,
  getBrawlSchedule,
  isBrawlCleared,
  BRAWL_REWARD_COINS,
  BRAWL_REWARD_DUST,
  BRAWL_REWARD_XP,
} from '../game/brawl.js';
import { ruleChips } from '../game/rules.js';
import { formatWeekKey } from '../game/format.js';
import { CoinIcon, DustIcon, Emblem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import ModeDeckPicker from './ModeDeckPicker.jsx';
import { playSound } from '../audio.js';

export default function BrawlScreen({ profile, onStartBattle, onGoDecks }) {
  const [deckId, setDeckId] = useState(profile.activeDeckId || null);
  const [error, setError] = useState(null);
  const today = new Date();
  const brawl = getWeeklyBrawl(today);
  const lastWeek = getWeeklyBrawl(new Date(today.getTime() - 7 * 86400000));
  const nextWeek = getWeeklyBrawl(new Date(today.getTime() + 7 * 86400000));
  const schedule = getBrawlSchedule(today, 3);
  const history = getBrawlHistory(profile).slice(0, 8);
  const cleared = isBrawlCleared(profile, today);
  const validDecks = getValidDecks(profile);
  const selectedDeck =
    validDecks.find((d) => d.id === deckId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;
  const chips = ruleChips(brawl.rules);
  const terrain = getCard(brawl.enemyDeck.terrain);
  const weekLabel = formatWeekKey(brawl.weekKey);

  function start() {
    if (!selectedDeck) {
      setError('Choose a battle-ready deck first.');
      return;
    }
    setError(null);
    playSound('click');
    onStartBattle({
      playerDeck: deckToBattleDeck(selectedDeck),
      aiDeck: brawl.enemyDeck,
      rules: brawl.rules,
      mode: 'brawl',
      brawl,
    });
  }

  return (
    <div className="menu brawl-screen">
      <header className="page-head">
        <div className="section-label">Tavern Brawl · {weekLabel}</div>
        <h1 className="page-title">{brawl.name}</h1>
        <p className="page-sub">
          {brawl.blurb} A new ruleset rotates every week. First clear pays{' '}
          <b>
            <CoinIcon size={12} /> {BRAWL_REWARD_COINS} coins
          </b>
          ,{' '}
          <b>
            <DustIcon size={12} /> {BRAWL_REWARD_DUST} dust
          </b>{' '}
          and <b>+{BRAWL_REWARD_XP} XP</b>. Replays are for practice only.
        </p>
        <div className="reward-strip">
          <span className="reward-chip">Modifier · {brawl.modifierName}</span>
          <span className={`reward-chip ${cleared ? 'reward-chip--cleared' : ''}`}>
            {cleared ? 'Cleared this week ✓' : 'Not cleared yet'}
          </span>
        </div>
      </header>

      <div className="daily-challenge-grid">
        <section className="rush-panel">
          <div className="rush-panel__label">This Week's Brawl</div>
          <h2 className="rush-panel__title">Rules &amp; Enemy Deck</h2>
          <div className="mission-card__mods">
            {chips.map((chip) => (
              <span
                className={`rule-chip ${chip.includes(' your ') ? 'rule-chip--good' : 'rule-chip--danger'}`}
                key={chip}
              >
                {chip}
              </span>
            ))}
          </div>
          <p className="rush-panel__note">
            {brawl.expansionName} enemy deck · Terrain · {terrain.name}
          </p>
          <div className="mission-bosses mission-bosses--rush">
            {brawl.enemyDeck.bosses.map((id) => {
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
            {brawl.enemyDeck.bosses.map((id, i) => (
              <span key={`${id}-${i}`}>{getCard(id).name}</span>
            ))}
          </div>
          <div className="enemy-spells-list" aria-label="Enemy spells">
            {brawl.enemyDeck.spells.map((id) => (
              <span className="enemy-spell-chip" key={id}>
                {getCard(id).name}
              </span>
            ))}
          </div>
        </section>

        <section className="rush-panel">
          <div className="rush-panel__label">Your Loadout</div>
          <ModeDeckPicker
            profile={profile}
            deckId={selectedDeck?.id}
            onChange={setDeckId}
            onGoDecks={onGoDecks}
            label="Choose Your Brawl Deck"
          />
          <div className="rush-actions">
            <button
              type="button"
              className="btn btn--primary btn--big"
              onClick={start}
              disabled={!selectedDeck}
            >
              {cleared ? 'Replay Tavern Brawl' : 'Enter Tavern Brawl'}
            </button>
          </div>
          {error && (
            <p className="arena-error" role="alert">
              {error}
            </p>
          )}
          <p className="pack-note">
            The brawl modifier applies to both players — build a deck that takes advantage of it!
          </p>
        </section>
      </div>

      <details className="rush-panel brawl-meta-panel">
        <summary>
          <span className="section-label">Rotation &amp; History</span>
          <span className="builder-section-note">
            Last week: {lastWeek.modifierName} · Next week: {nextWeek.modifierName}
          </span>
        </summary>
        <div className="brawl-meta-grid">
          <div className="brawl-rotation">
            <span>
              <b>Last week:</b> {lastWeek.modifierName}
            </span>
            <span>
              <b>Next week:</b> {nextWeek.modifierName}
            </span>
          </div>
          <div className="brawl-schedule">
            <div className="section-label">Rotation Schedule</div>
            {schedule.map((week) => (
              <span key={week.weekKey} className={week.isCurrent ? 'is-current' : ''}>
                <b>{formatWeekKey(week.weekKey)}</b> · {week.modifierName} · {week.expansionName}
              </span>
            ))}
          </div>
          <div className="brawl-history">
            <div className="section-label">Cleared Brawls</div>
            {history.length === 0 ? (
              <span>No brawls cleared yet — win this week's brawl to start your record.</span>
            ) : (
              history.map((entry) => (
                <span key={entry.weekKey}>
                  <b>{formatWeekKey(entry.weekKey)}</b> · {entry.modifierName}
                </span>
              ))
            )}
          </div>
        </div>
      </details>
    </div>
  );
}
