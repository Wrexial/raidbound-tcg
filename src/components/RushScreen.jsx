import { useState } from 'react';
import { getCard, TYPES } from '../data/cards.js';
import {
  RUSH_MAX_WAVES,
  RUSH_COIN_PER_WAVE,
  RUSH_DUST_PER_WAVE,
  RUSH_CHAMPION_BONUS,
  RUSH_CHAMPION_DUST,
  rushPayout,
  rushModifierText,
  createRushRun,
  finishRushRun,
  settleRushRun,
} from '../game/rush.js';
import { getValidDecks, deckToBattleDeck } from '../game/collection.js';
import { ruleChips } from '../game/rules.js';
import { CoinIcon, DustIcon, Emblem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import ModeDeckPicker from './ModeDeckPicker.jsx';
import { playSound } from '../audio.js';

export default function RushScreen({
  profile,
  setProfile,
  rush,
  setRush,
  onStartBattle,
  onGoDecks,
}) {
  const [deckId, setDeckId] = useState(profile.activeDeckId || null);
  const [confirmRetire, setConfirmRetire] = useState(false);
  const [error, setError] = useState(null);
  const [endless, setEndless] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia('(min-width: 681px)').matches,
  );

  const validDecks = getValidDecks(profile);
  const selectedDeck =
    validDecks.find((d) => d.id === deckId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;

  function startRun() {
    if (!selectedDeck) {
      setError('Choose a battle-ready deck first.');
      return;
    }
    setError(null);
    setConfirmRetire(false);
    setRush(createRushRun(selectedDeck.id, Math.random, { endless }));
    playSound('click');
  }

  // -------------------------------------------------------------------------
  // Intro (no active run)
  // -------------------------------------------------------------------------

  if (!rush) {
    const bank4 = rushPayout(4);
    const bank8 = rushPayout(RUSH_MAX_WAVES);
    return (
      <div className="menu rush-screen">
        <header className="page-head">
          <div className="section-label">Boss Rush · Gauntlet</div>
          <h1 className="page-title">Eight Waves. One Run.</h1>
          <p className="page-sub">
            Fight eight waves of escalating bosses back to back. Every wave you clear builds your
            payout — retire early to bank it, or push on to become <b>Gauntlet Champion</b>.
          </p>
        </header>

        <div className="arena-intro arena-intro--wide">
          <div className="mode-intro-grid">
            <section className="arena-panel mode-setup-panel">
              <ModeDeckPicker
                profile={profile}
                deckId={selectedDeck?.id}
                onChange={setDeckId}
                onGoDecks={onGoDecks}
                label="Choose Your Rush Deck"
              />

              <button
                type="button"
                className={`rush-endless-toggle ${endless ? 'is-on' : ''}`}
                onClick={() => {
                  setEndless((v) => !v);
                  playSound('click');
                }}
                aria-pressed={endless}
                title="After wave 8, keep fighting extra waves with continued scaling and payout."
              >
                <span className="rush-endless-toggle__label">
                  <b>♾ Endless Mode</b>
                  <small>Keep fighting past wave 8 for extra payouts</small>
                </span>
                <span className="switch-pill" aria-hidden="true">
                  <i />
                </span>
              </button>
              <p className="pack-note">
                {endless
                  ? 'Endless Mode: waves continue past 8 with escalating bonuses. The champion bonus is earned at wave 8, then every extra wave keeps adding 40 coins + 5 dust.'
                  : 'Normal run: ends after wave 8. Turn on Endless Mode to keep going past the champion bonus.'}
              </p>

              <div className="arena-start-row">
                <button
                  type="button"
                  className="btn btn--primary btn--big"
                  onClick={startRun}
                  disabled={!selectedDeck}
                >
                  Start Boss Rush
                </button>
                <span className="arena-balance">
                  Best streak: {profile.stats.rushBest || 0} / {RUSH_MAX_WAVES} waves
                </span>
              </div>
              {error && (
                <p className="arena-error" role="alert">
                  {error}
                </p>
              )}
            </section>

            <details
              className="arena-panel arena-how"
              open={rulesOpen}
              onToggle={(e) => setRulesOpen(e.currentTarget.open)}
            >
              <summary>
                <h2>How Boss Rush Works</h2>
                <span>Rewards &amp; rules</span>
              </summary>
              <ul>
                <li>
                  No entry fee. Pick a battle-ready deck and fight <b>{RUSH_MAX_WAVES} waves</b>.
                </li>
                <li>
                  Each wave is a different expansion's raid deck, with <b>escalating bonuses</b> to
                  enemy HP and attack damage.
                </li>
                <li>
                  Waves already cleared are banked: if you lose, you still keep the payout for the
                  waves you beat. Retire any time to lock it in.
                </li>
                <li>
                  Clear all {RUSH_MAX_WAVES} waves for the champion bonus and a spot in the record
                  books.
                </li>
              </ul>

              <table className="arena-prizes">
                <thead>
                  <tr>
                    <th>Waves cleared</th>
                    <th>Payout</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="is-top">
                    <td>
                      {RUSH_MAX_WAVES} waves — Gauntlet Champion
                    </td>
                    <td>
                      <CoinIcon size={13} /> {bank8.coins} · <DustIcon size={12} /> {bank8.dust}
                    </td>
                  </tr>
                  <tr>
                    <td>4 waves</td>
                    <td>
                      <CoinIcon size={13} /> {bank4.coins} · <DustIcon size={12} /> {bank4.dust}
                    </td>
                  </tr>
                  <tr>
                    <td>Each wave cleared</td>
                    <td>
                      <CoinIcon size={13} /> {RUSH_COIN_PER_WAVE} · <DustIcon size={12} />{' '}
                      {RUSH_DUST_PER_WAVE}
                    </td>
                  </tr>
                  <tr>
                    <td>Champion bonus</td>
                    <td>
                      +<CoinIcon size={13} /> {RUSH_CHAMPION_BONUS} · +<DustIcon size={12} />{' '}
                      {RUSH_CHAMPION_DUST}
                    </td>
                  </tr>
                </tbody>
              </table>
            </details>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Finished run
  // -------------------------------------------------------------------------

  if (rush.finished) {
    const payout = rush.payout || rushPayout(rush.cleared);
    return (
      <div className="menu rush-screen">
        <header className="page-head">
          <div className="section-label">Boss Rush Results</div>
          <h1 className="page-title">
            {rush.champion ? 'Gauntlet Champion!' : 'Run Over'}
          </h1>
          <p className="page-sub">
            {rush.champion
              ? 'All eight waves cleared — the crowd chants your name.'
              : `You cleared ${rush.cleared} wave${rush.cleared === 1 ? '' : 's'}. The payout is yours — spend it and come back stronger.`}
          </p>
        </header>

        <section className="rush-result">
          <div className="rush-result__waves">
            {Array.from({ length: RUSH_MAX_WAVES }, (_, i) => (
              <span
                key={i}
                className={`rush-step ${i < rush.cleared ? 'is-cleared' : ''}`}
              >
                {i + 1}
              </span>
            ))}
          </div>
          <div className="rush-result__score">
            {rush.cleared} / {RUSH_MAX_WAVES} waves cleared
          </div>
          <div className="rush-result__payout">
            <span>
              <CoinIcon size={17} /> +{payout.coins} coins
            </span>
            <span>
              <DustIcon size={16} /> +{payout.dust} dust
            </span>
          </div>
          <p className="pack-note">
            Best streak: {profile.stats.rushBest || 0} / {RUSH_MAX_WAVES} waves · Runs:{' '}
            {profile.stats.rushRuns || 0}
          </p>
          <div className="overlay__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setConfirmRetire(false);
                setError(null);
                setRush(null);
                playSound('click');
              }}
            >
              Start New Run
            </button>
            {onGoDecks && (
              <button type="button" className="btn" onClick={onGoDecks}>
                Edit Decks
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Active run
  // -------------------------------------------------------------------------

  const runDeck = validDecks.find((d) => d.id === rush.deckId) || null;
  const currentBank = rushPayout(rush.cleared);
  const nextBank = rushPayout(rush.cleared + 1);
  const opponent = rush.opponentDeck;
  const opponentTerrain = getCard(opponent.terrain);
  const chips = ruleChips(rush.waveRules);
  const isFinalWave = !rush.endless && rush.wave >= RUSH_MAX_WAVES;
  const showNextPreview = !!rush.nextOpponentDeck && (rush.endless || rush.wave < RUSH_MAX_WAVES);
  const nextChips = rush.nextWaveRules ? ruleChips(rush.nextWaveRules) : [];
  const trackCount = rush.endless
    ? Math.max(RUSH_MAX_WAVES, Math.min(14, rush.wave + 1))
    : RUSH_MAX_WAVES;

  function handleFight() {
    if (!runDeck) {
      setError('The deck for this run is no longer battle-ready. Abandon or retire to start a new run.');
      return;
    }
    setError(null);
    playSound('click');
    onStartBattle({
      playerDeck: deckToBattleDeck(runDeck),
      aiDeck: opponent,
      rules: rush.waveRules,
      mode: 'rush',
      rushWave: rush.wave,
    });
  }

  function handleRetireClick() {
    if (!confirmRetire) {
      setConfirmRetire(true);
      return;
    }
    if (rush.cleared === 0) {
      setRush(null);
      setConfirmRetire(false);
      setError(null);
      playSound('click');
      return;
    }
    const finished = finishRushRun(rush);
    const res = settleRushRun(profile, finished);
    setProfile(res.profile);
    setRush(finished);
    setConfirmRetire(false);
    playSound('coin');
  }

  return (
    <div className="menu rush-screen">
      <header className="page-head">
        <div className="section-label">
          Boss Rush · {rush.endless ? `Endless Wave ${rush.wave}` : `Wave ${rush.wave} of ${RUSH_MAX_WAVES}`}
        </div>
        <h1 className="page-title">
          {isFinalWave ? 'The Final Wave' : rush.wave > RUSH_MAX_WAVES ? `Endless Wave ${rush.wave}` : `Wave ${rush.wave}`}
        </h1>
        <p className="page-sub">
          Beat this wave to bank another payout. Retire at any time to keep what you have already
          cleared.
        </p>
      </header>

      <section className="rush-run">
        <div className="rush-track" aria-label={`Wave ${rush.wave}`}>
          {Array.from({ length: trackCount }, (_, i) => {
            const n = i + 1;
            const state = n <= rush.cleared ? 'done' : n === rush.wave ? 'current' : 'todo';
            return (
              <div key={n} className={`rush-node is-${state}`}>
                <span className="rush-node__num">{state === 'done' ? '✓' : n}</span>
                <span className="rush-node__label">Wave {n}</span>
              </div>
            );
          })}
          {rush.endless && rush.wave > 14 && (
            <div className="rush-node is-todo">
              <span className="rush-node__num">…</span>
              <span className="rush-node__label">Endless</span>
            </div>
          )}
        </div>

        <div className="rush-run__grid">
          <article className="rush-panel rush-panel--enemy">
            <div className="rush-panel__label">Current Opponent</div>
            <h2 className="rush-panel__title">{opponent.name}</h2>
            <div className="mission-card__mods">
              {chips.length ? (
                chips.map((chip) => (
                  <span className="rule-chip rule-chip--danger" key={chip}>
                    {chip}
                  </span>
                ))
              ) : (
                <span className="rule-chip">Standard stats</span>
              )}
            </div>
            <p className="rush-panel__note">
              {rushModifierText(rush.wave)} · Terrain · {opponentTerrain.name}
            </p>
            <div className="mission-bosses mission-bosses--rush">
              {opponent.bosses.map((id) => {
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
              {opponent.bosses.map((id, i) => (
                <span key={`${id}-${i}`}>{getCard(id).name}</span>
              ))}
            </div>
            {showNextPreview && (
              <div className="rush-next-preview">
                <span className="rush-next-preview__label">Next wave preview</span>
                <b>
                  Wave {rush.wave + 1} · {rush.nextOpponentDeck.expansionName}
                </b>
                <span className="rush-next-preview__meta">
                  {nextChips.length ? nextChips.join(' · ') : 'Standard stats'}
                </span>
              </div>
            )}
          </article>

          <article className="rush-panel rush-panel--payout">
            <div className="rush-panel__label">Run Payout</div>
            <div className="rush-payout-row">
              <span>Banked now ({rush.cleared} cleared)</span>
              <b>
                <CoinIcon size={13} /> {currentBank.coins} · <DustIcon size={12} />{' '}
                {currentBank.dust}
              </b>
            </div>
            <div className="rush-payout-row">
              <span>If you clear Wave {rush.wave}</span>
              <b>
                <CoinIcon size={13} /> {nextBank.coins} · <DustIcon size={12} /> {nextBank.dust}
              </b>
            </div>
            {isFinalWave && (
              <p className="rush-panel__note">
                Clearing Wave {RUSH_MAX_WAVES} also awards the +{RUSH_CHAMPION_BONUS} coin / +
                {RUSH_CHAMPION_DUST} dust champion bonus.
              </p>
            )}
            {rush.endless && (
              <p className="rush-panel__note">
                ♾ Endless Mode: champion bonus at wave {RUSH_MAX_WAVES}, then keep going for extra
                waves and payout.
              </p>
            )}
            <div className="rush-panel__deck">
              <span className="rush-panel__deck-label">Your deck</span>
              <b>{runDeck ? runDeck.name : 'Deck unavailable'}</b>
              {!runDeck && (
                <span className="rush-panel__warn">
                  This deck is no longer battle-ready. Retire or abandon to start a new run.
                </span>
              )}
            </div>
            <div className="rush-actions">
              <button
                type="button"
                className="btn btn--primary btn--big"
                onClick={handleFight}
                disabled={!runDeck}
              >
                Fight Wave {rush.wave}
              </button>
              <button
                type="button"
                className={`btn ${confirmRetire ? 'btn--danger' : ''}`}
                onClick={handleRetireClick}
              >
                {rush.cleared === 0
                  ? confirmRetire
                    ? 'Confirm abandon run'
                    : 'Abandon Run'
                  : confirmRetire
                    ? `Confirm retire — claim ${currentBank.coins} coins`
                    : `Retire & Claim (${currentBank.coins} coins)`}
              </button>
              {confirmRetire && (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => setConfirmRetire(false)}
                >
                  Keep Fighting
                </button>
              )}
            </div>
            {error && (
              <p className="arena-error" role="alert">
                {error}
              </p>
            )}
          </article>
        </div>
      </section>
    </div>
  );
}
