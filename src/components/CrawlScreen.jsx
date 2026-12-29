import { useState } from 'react';
import { getCard, TYPES } from '../data/cards.js';
import { deckToBattleDeck, getValidDecks } from '../game/collection.js';
import {
  CRAWL_FIGHTS,
  CRAWL_BOONS,
  createCrawlRun,
  chooseCrawlReward,
  combinedCrawlRules,
  finishCrawlRun,
  settleCrawlRun,
  crawlPayout,
} from '../game/crawl.js';
import { ruleChips } from '../game/rules.js';
import { CoinIcon, DustIcon, Emblem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import ModeDeckPicker from './ModeDeckPicker.jsx';
import { playSound } from '../audio.js';

export default function CrawlScreen({
  profile,
  setProfile,
  crawl,
  setCrawl,
  onStartBattle,
  onGoDecks,
}) {
  const [deckId, setDeckId] = useState(profile.activeDeckId || null);
  const [confirmRetire, setConfirmRetire] = useState(false);
  const [error, setError] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia('(min-width: 681px)').matches,
  );

  const validDecks = getValidDecks(profile);
  const selectedDeck =
    validDecks.find((d) => d.id === deckId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;

  function startCrawl() {
    if (!selectedDeck) {
      setError('Choose a battle-ready deck first.');
      return;
    }
    setError(null);
    setConfirmRetire(false);
    setCrawl(createCrawlRun(deckToBattleDeck(selectedDeck), Math.random));
    playSound('click');
  }

  function startFight() {
    if (!crawl || crawl.finished || crawl.pendingReward) return;
    setError(null);
    playSound('click');
    onStartBattle({
      playerDeck: crawl.deck,
      aiDeck: crawl.opponentDeck,
      rules: combinedCrawlRules(crawl),
      mode: 'crawl',
      crawlFight: crawl.fight,
      crawlCleared: crawl.cleared,
    });
  }

  function pickReward(optionId) {
    try {
      const next = chooseCrawlReward(crawl, optionId, Math.random);
      setCrawl(next);
      playSound('craft');
    } catch (err) {
      setError(err.message);
    }
  }

  function retire() {
    if (!confirmRetire) {
      setConfirmRetire(true);
      return;
    }
    const finished = finishCrawlRun(crawl);
    const res = settleCrawlRun(profile, finished);
    setProfile(res.profile);
    setCrawl(finished);
    setConfirmRetire(false);
    playSound('coin');
  }

  // Intro
  if (!crawl) {
    return (
      <div className="menu crawl-screen">
        <header className="page-head">
          <div className="section-label">Raid Crawl · Roguelike</div>
          <h1 className="page-title">Seven Fights. One Run.</h1>
          <p className="page-sub">
            Take a deck into {CRAWL_FIGHTS} escalating encounters. After every win, choose one
            reward: a new boss, a new spell or a permanent boon for the rest of the run. The final
            fight fields Elite bosses. Retire or fall and you still keep the payout for cleared
            fights.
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
                label="Choose Your Crawl Deck"
              />
              <div className="arena-start-row">
                <button
                  type="button"
                  className="btn btn--primary btn--big"
                  onClick={startCrawl}
                  disabled={!selectedDeck}
                >
                  Start Raid Crawl
                </button>
                <span className="arena-balance arena-balance--stats">
                  <span>
                    <b>{profile.stats.crawlBest || 0}/{CRAWL_FIGHTS}</b> best run
                  </span>
                  <span>
                    <b>{profile.stats.crawlWins || 0}</b> clears
                  </span>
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
                <h2>How Raid Crawl Works</h2>
                <span>Rewards &amp; rules</span>
              </summary>
              <ul>
                <li>
                  Start with any battle-ready deck. Your run deck can grow to {9} bosses and {8}{' '}
                  spells as you pick rewards.
                </li>
                <li>
                  Enemy decks scale in rarity and stats each fight; fight {CRAWL_FIGHTS} is the final
                  Elite boss encounter.
                </li>
                <li>
                  Rewards after each win: add a boss, add a spell, or take a permanent run boon
                  ({CRAWL_BOONS.map((b) => b.name).join(', ')}).
                </li>
                <li>
                  Clearing all {CRAWL_FIGHTS} fights pays a champion payout; retiring or losing pays
                  for fights already cleared.
                </li>
              </ul>
            </details>
          </div>
        </div>
      </div>
    );
  }

  // Finished
  if (crawl.finished) {
    const payout = crawl.payout || crawlPayout(crawl.cleared, crawl.victory);
    return (
      <div className="menu crawl-screen">
        <header className="page-head">
          <div className="section-label">Raid Crawl Results</div>
          <h1 className="page-title">{crawl.victory ? 'Crawl Complete!' : 'Run Over'}</h1>
          <p className="page-sub">
            {crawl.victory
              ? 'You survived all seven fights and defeated the final Elite encounter.'
              : `You cleared ${crawl.cleared} fight${crawl.cleared === 1 ? '' : 's'}. The payout is yours.`}
          </p>
        </header>
        <section className="rush-result">
          <div className="rush-result__waves">
            {Array.from({ length: CRAWL_FIGHTS }, (_, i) => (
              <span key={i} className={`rush-step ${i < crawl.cleared ? 'is-cleared' : ''}`}>
                {i + 1}
              </span>
            ))}
          </div>
          <div className="rush-result__score">
            {crawl.cleared} / {CRAWL_FIGHTS} fights cleared
          </div>
          <div className="rush-result__payout">
            <span>
              <CoinIcon size={17} /> +{payout.coins} coins
            </span>
            <span>
              <DustIcon size={16} /> +{payout.dust} dust
            </span>
            <span>+{payout.xp} XP</span>
          </div>
          <p className="pack-note">
            Best run: {profile.stats.crawlBest || 0}/{CRAWL_FIGHTS} · Full clears:{' '}
            {profile.stats.crawlWins || 0}
          </p>
          <div className="overlay__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setConfirmRetire(false);
                setError(null);
                setCrawl(null);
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

  // Reward selection after a win
  if (crawl.pendingReward?.length) {
    return (
      <div className="menu crawl-screen">
        <header className="page-head">
          <div className="section-label">
            Raid Crawl · Fight {crawl.cleared} of {CRAWL_FIGHTS} cleared
          </div>
          <h1 className="page-title">Choose Your Reward</h1>
          <p className="page-sub">
            Pick one reward to carry into Fight {crawl.fight + 1} of {CRAWL_FIGHTS}. Choose wisely —
            the next fight will be tougher.
          </p>
        </header>
        <section className="crawl-rewards">
          {crawl.pendingReward.map((option) => {
            const card = option.cardId ? getCard(option.cardId) : null;
            const t = card ? TYPES[card.type] : null;
            return (
              <button
                key={option.id}
                type="button"
                className={`crawl-reward-card crawl-reward-card--${option.kind}`}
                onClick={() => pickReward(option.id)}
                style={t ? { '--tc': t.color, '--tc2': t.color2 } : undefined}
              >
                <span className="crawl-reward-card__kind">
                  {option.kind === 'boss'
                    ? 'New Boss'
                    : option.kind === 'spell'
                      ? 'New Spell'
                      : 'Permanent Boon'}
                </span>
                {card && (
                  <span className="crawl-reward-card__art">
                    {option.kind === 'boss' ? (
                      <>
                        <Emblem name={card.emblem} />
                        <Portrait id={card.id} />
                      </>
                    ) : (
                      <Emblem name={card.emblem} />
                    )}
                  </span>
                )}
                {!card && (
                  <span className="crawl-reward-card__boon" aria-hidden="true">
                    ✦
                  </span>
                )}
                <b>{option.name}</b>
                <span>{option.desc}</span>
                <span className="crawl-reward-card__pick">Choose Reward →</span>
              </button>
            );
          })}
        </section>
        {error && (
          <p className="arena-error" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  // Active run
  const opponent = crawl.opponentDeck;
  const chips = ruleChips(combinedCrawlRules(crawl));
  const runPayout = crawlPayout(crawl.cleared, false);
  const leaderPowers = ruleChips(crawl.rules);
  const opponentTerrain = getCard(opponent.terrain);

  return (
    <div className="menu crawl-screen">
      <header className="page-head">
        <div className="section-label">
          Raid Crawl · Fight {crawl.fight} of {CRAWL_FIGHTS}
        </div>
        <h1 className="page-title">
          {crawl.fight >= CRAWL_FIGHTS ? 'The Final Elite' : `Fight ${crawl.fight}`}
        </h1>
        <p className="page-sub">
          Beat this fight to earn a boss, spell or permanent boon. Retire at any time to bank what
          you have already cleared.
        </p>
      </header>
      <section className="rush-run">
        <div className="rush-track" aria-label={`Fight ${crawl.fight} of ${CRAWL_FIGHTS}`}>
          {Array.from({ length: CRAWL_FIGHTS }, (_, i) => {
            const n = i + 1;
            const state = n <= crawl.cleared ? 'done' : n === crawl.fight ? 'current' : 'todo';
            return (
              <div key={n} className={`rush-node is-${state}`}>
                <span className="rush-node__num">{state === 'done' ? '✓' : n}</span>
                <span className="rush-node__label">Fight {n}</span>
              </div>
            );
          })}
        </div>
        <div className="rush-run__grid">
          <article className="rush-panel rush-panel--enemy">
            <div className="rush-panel__label">Opponent</div>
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
            <p className="rush-panel__note">Terrain · {opponentTerrain.name}</p>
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
              {opponent.bosses.map((id) => (
                <span key={id}>{getCard(id).name}</span>
              ))}
            </div>
            <p className="rush-panel__note">
              Enemy spells: {opponent.spells.map((id) => getCard(id).name).join(', ')}
            </p>
          </article>

          <article className="rush-panel rush-panel--payout">
            <div className="rush-panel__label">Your Run Deck</div>
            <div className="rush-panel__deck">
              <span className="rush-panel__deck-label">Roster</span>
              <b>
                {crawl.deck.bosses.length} bosses · {crawl.deck.spells.length} spells · 1 terrain
              </b>
              <span className="crawl-deck-list">
                {crawl.deck.bosses.map((id) => getCard(id).name).join(', ')}
              </span>
            </div>
            {leaderPowers.length > 0 && (
              <div className="mission-card__mods">
                {leaderPowers.map((chip) => (
                  <span className="rule-chip" key={chip}>
                    {chip}
                  </span>
                ))}
              </div>
            )}
            <div className="rush-payout-row">
              <span>Payout if you retire now</span>
              <b>
                <CoinIcon size={13} /> {runPayout.coins} · <DustIcon size={12} /> {runPayout.dust}
              </b>
            </div>
            <div className="rush-actions">
              <button
                type="button"
                className="btn btn--primary btn--big"
                onClick={startFight}
              >
                Fight {crawl.fight} of {CRAWL_FIGHTS}
              </button>
              <button
                type="button"
                className={`btn ${confirmRetire ? 'btn--danger' : ''}`}
                onClick={retire}
              >
                {crawl.cleared === 0
                  ? confirmRetire
                    ? 'Confirm abandon run'
                    : 'Abandon Run'
                  : confirmRetire
                    ? `Confirm retire — claim ${runPayout.coins} coins`
                    : `Retire & Claim (${runPayout.coins} coins)`}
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
