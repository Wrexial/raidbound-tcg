import { useState } from 'react';
import { getCard, TYPES } from '../data/cards.js';
import { DECKS } from '../data/decks.js';
import { presetToBattleDeck } from '../game/collection.js';
import {
  ARENA_ENTRY_COST,
  ARENA_BOSS_PICKS,
  ARENA_SPELL_PICKS,
  ARENA_TERRAIN_PICKS,
  ARENA_DECK_SIZE,
  ARENA_MAX_WINS,
  ARENA_MAX_LOSSES,
  ARENA_REWARDS,
  arenaStageFor,
  startArenaDraft,
  chooseDraftCard,
  draftToBattleDeck,
} from '../game/arena.js';
import { HandCard } from './CardView.jsx';
import { CoinIcon } from './icons.jsx';
import { playSound } from '../audio.js';
import { LEADERS, DEFAULT_LEADER_ID, normalizeLeaderId, getLeader } from '../data/leaders.js';
import { TypeIcon } from './icons.jsx';

export default function ArenaScreen({ profile, setProfile, arena, setArena, onStartBattle }) {
  const [error, setError] = useState(null);
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  const coins = profile.coins || 0;
  const canEnter = coins >= ARENA_ENTRY_COST;
  const stage = !arena
    ? 'intro'
    : arena.finished
      ? 'finished'
      : arenaStageFor(arena.picks.length);

  function handleStartDraft() {
    try {
      const res = startArenaDraft(profile, Math.random);
      setProfile(res.profile);
      setArena({ ...res.run, leaderId: normalizeLeaderId(profile.leaderId) });
      setError(null);
      setConfirmAbandon(false);
      playSound('coin');
    } catch (err) {
      setError(err.message);
    }
  }

  function handlePick(cardId) {
    if (!arena) return;
    try {
      const next = chooseDraftCard(arena, cardId, Math.random);
      setArena(next);
      setError(null);
      playSound(next.picks.length >= ARENA_DECK_SIZE ? 'craft' : 'flip');
    } catch (err) {
      setError(err.message);
    }
  }

  function handleFight() {
    if (!arena || arena.finished || arena.picks.length < ARENA_DECK_SIZE) return;
    const preset = DECKS[Math.floor(Math.random() * DECKS.length)];
    const playerDeck = {
      ...draftToBattleDeck(arena.picks),
      leaderId: normalizeLeaderId(arena.leaderId || profile.leaderId),
    };
    onStartBattle(playerDeck, presetToBattleDeck(preset));
    playSound('click');
  }

  function handleAbandon() {
    if (!confirmAbandon) {
      setConfirmAbandon(true);
      return;
    }
    setArena(null);
    setConfirmAbandon(false);
    setError(null);
    playSound('click');
  }

  // -------------------------------------------------------------------------
  // Intro
  // -------------------------------------------------------------------------

  if (stage === 'intro') {
    return (
      <div className="menu arena-screen">
        <header className="page-head">
          <div className="section-label">Arena Draft</div>
          <h1 className="page-title">Draft. Fight. Cash Out.</h1>
          <p className="page-sub">
            Build a deck from scratch — no collection needed — then chase three wins before two
            losses.
          </p>
        </header>

        <div className="arena-intro arena-intro--arena">
          <div className="arena-intro__main">
            <section className="rush-panel arena-start-panel">
              <div>
                <div className="rush-panel__label">Ready to draft?</div>
                <h2 className="rush-panel__title">Start an Arena Run</h2>
                <p className="pack-note">
                  Pay the {ARENA_ENTRY_COST}-coin entry fee, draft {ARENA_BOSS_PICKS} bosses,{' '}
                  {ARENA_SPELL_PICKS} spells and {ARENA_TERRAIN_PICKS} terrain, then fight for{' '}
                  {ARENA_MAX_WINS} wins before {ARENA_MAX_LOSSES} losses.
                </p>
              </div>
              <div className="arena-start-row">
                <button
                  type="button"
                  className="btn btn--primary btn--big"
                  onClick={handleStartDraft}
                  disabled={!canEnter}
                >
                  <CoinIcon size={15} /> Start Draft — {ARENA_ENTRY_COST} coins
                </button>
                <span className="arena-balance">
                  Balance: <b><CoinIcon size={12} /> {coins.toLocaleString()} coins</b>
                </span>
              </div>
              {!canEnter && (
                <p className="pack-note">
                  Not enough coins — earn more in battles, daily quests or by dusting extras.
                </p>
              )}
              {error && <p className="arena-error" role="alert">{error}</p>}
            </section>

            <section className="arena-panel">
              <h2>How Arena Works</h2>
            <ul>
              <li>
                Pay <b>{ARENA_ENTRY_COST} coins</b> to enter.
              </li>
              <li>
                Draft <b>{ARENA_BOSS_PICKS} bosses</b>, <b>{ARENA_SPELL_PICKS} spells</b> and{' '}
                <b>{ARENA_TERRAIN_PICKS} terrain</b> — pick 1 of 3 cards each round.
              </li>
              <li>
                Fight a random preset raid deck each round until you reach{' '}
                <b>{ARENA_MAX_WINS} wins</b> or <b>{ARENA_MAX_LOSSES} losses</b>.
              </li>
              <li>
                Arena battles don't pay regular battle coins — your prize is paid out automatically
                when the run ends. Daily quest progress still counts.
              </li>
            </ul>

              <table className="arena-prizes">
                <thead>
                  <tr>
                    <th>Run result</th>
                    <th>Prize</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="is-top">
                    <td>{ARENA_MAX_WINS} wins — Arena Champion</td>
                    <td>
                      <CoinIcon size={13} /> {ARENA_REWARDS[3]}
                    </td>
                  </tr>
                  <tr>
                    <td>2 wins</td>
                    <td>
                      <CoinIcon size={13} /> {ARENA_REWARDS[2]}
                    </td>
                  </tr>
                  <tr>
                    <td>1 win</td>
                    <td>
                      <CoinIcon size={13} /> {ARENA_REWARDS[1]}
                    </td>
                  </tr>
                  <tr>
                    <td>0 wins</td>
                    <td>
                      <CoinIcon size={13} /> {ARENA_REWARDS[0]}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>
          <aside className="rush-panel arena-record" aria-label="Arena record">
            <div className="rush-panel__label">Your Arena Record</div>
            <h2 className="rush-panel__title">Draft History</h2>
            <div className="arena-record__stats">
              <div>
                <span>Runs drafted</span>
                <b>{profile.stats.arenaRuns || 0}</b>
              </div>
              <div>
                <span>Titles won</span>
                <b>{profile.stats.arenaChampions || 0}</b>
              </div>
              <div>
                <span>Entry fee</span>
                <b>
                  <CoinIcon size={12} /> {ARENA_ENTRY_COST}
                </b>
              </div>
              <div>
                <span>Top prize</span>
                <b>
                  <CoinIcon size={12} /> {ARENA_REWARDS[3]}
                </b>
              </div>
            </div>
            <p className="pack-note">
              {(profile.stats.arenaRuns || 0) === 0
                ? 'No runs yet — start your first draft to begin your record.'
                : (profile.stats.arenaChampions || 0) > 0
                  ? `You have won ${profile.stats.arenaChampions} Arena title${profile.stats.arenaChampions === 1 ? '' : 's'}. Chase ${ARENA_MAX_WINS} wins before ${ARENA_MAX_LOSSES} losses for another.`
                  : `Win ${ARENA_MAX_WINS} duels before losing ${ARENA_MAX_LOSSES} to become an Arena Champion.`}
            </p>
          </aside>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Drafting
  // -------------------------------------------------------------------------

  if (stage === 'boss' || stage === 'spell' || stage === 'terrain') {
    const isBossPick = stage === 'boss';
    const isSpellPick = stage === 'spell';
    const isTerrainPick = stage === 'terrain';
    const pickNumber = isBossPick
      ? arena.picks.length + 1
      : isSpellPick
        ? arena.picks.length - ARENA_BOSS_PICKS + 1
        : arena.picks.length - ARENA_BOSS_PICKS - ARENA_SPELL_PICKS + 1;
    const totalPicks = isBossPick
      ? ARENA_BOSS_PICKS
      : isSpellPick
        ? ARENA_SPELL_PICKS
        : ARENA_TERRAIN_PICKS;
    const pickedBosses = arena.picks.slice(0, ARENA_BOSS_PICKS).map(getCard);
    const pickedSpells = arena.picks
      .slice(ARENA_BOSS_PICKS, ARENA_BOSS_PICKS + ARENA_SPELL_PICKS)
      .map(getCard);
    const pickedTerrains = arena.picks
      .slice(ARENA_BOSS_PICKS + ARENA_SPELL_PICKS)
      .map(getCard);

    return (
      <div className="menu arena-screen">
        <header className="page-head">
          <div className="section-label">Arena Draft</div>
          <h1 className="page-title">
            {isBossPick ? 'Choose a Boss' : isSpellPick ? 'Choose a Spell' : 'Choose a Terrain'}
          </h1>
          <p className="page-sub">
            Pick {pickNumber} of {totalPicks} ({arena.picks.length}/{ARENA_DECK_SIZE} cards
            drafted). Every choice is permanent.
          </p>
        </header>

        <section className="arena-draft">
          <div className="arena-progress">
            <span className="count-chip is-ok">
              Bosses {pickedBosses.length}/{ARENA_BOSS_PICKS}
            </span>
            <span className={`count-chip ${pickedSpells.length === ARENA_SPELL_PICKS ? 'is-ok' : 'is-warn'}`}>
              Spells {pickedSpells.length}/{ARENA_SPELL_PICKS}
            </span>
            <span className={`count-chip ${pickedTerrains.length === ARENA_TERRAIN_PICKS ? 'is-ok' : 'is-warn'}`}>
              Terrain {pickedTerrains.length}/{ARENA_TERRAIN_PICKS}
            </span>
          </div>

          <div className="arena-options">
            {arena.options.map((id) => (
              <div className="arena-option" key={id}>
                <HandCard card={getCard(id)} playable onClick={() => handlePick(id)} />
              </div>
            ))}
          </div>
          <p className="arena-draft-hint">Click a card to add it to your Arena deck.</p>

          <div className="arena-picked">
            <div className="arena-picked__group">
              <span className="arena-picked__label">Bosses</span>
              <div className="arena-picked__list">
                {pickedBosses.length === 0 ? (
                  <span className="arena-draft-hint">None yet</span>
                ) : (
                  pickedBosses.map((card, i) => (
                    <span className="arena-pick-chip" key={`${card.id}-${i}`}>
                      {card.name}
                    </span>
                  ))
                )}
              </div>
            </div>
            <div className="arena-picked__group">
              <span className="arena-picked__label">Spells</span>
              <div className="arena-picked__list">
                {pickedSpells.length === 0 ? (
                  <span className="arena-draft-hint">Pick spells after your 6 bosses</span>
                ) : (
                  pickedSpells.map((card, i) => (
                    <span className="arena-pick-chip" key={`${card.id}-${i}`}>
                      {card.name}
                    </span>
                  ))
                )}
              </div>
            </div>
            <div className="arena-picked__group">
              <span className="arena-picked__label">Terrain</span>
              <div className="arena-picked__list">
                {pickedTerrains.length === 0 ? (
                  <span className="arena-draft-hint">Pick a terrain after your spells</span>
                ) : (
                  pickedTerrains.map((card, i) => (
                    <span className="arena-pick-chip" key={`${card.id}-${i}`}>
                      {card.name}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          {error && <p className="arena-error" role="alert">{error}</p>}

          <div className="arena-actions">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                if (confirmAbandon) {
                  setArena(null);
                  setConfirmAbandon(false);
                  setError(null);
                } else {
                  setConfirmAbandon(true);
                }
              }}
            >
              {confirmAbandon ? 'Confirm abandon (forfeit entry)' : 'Abandon Draft'}
            </button>
          </div>
        </section>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Run complete -> results
  // -------------------------------------------------------------------------

  if (stage === 'finished') {
    const champion = arena.wins >= ARENA_MAX_WINS;
    return (
      <div className="menu arena-screen">
        <header className="page-head">
          <div className="section-label">Arena Results</div>
          <h1 className="page-title">{champion ? 'Arena Champion!' : 'Run Over'}</h1>
          <p className="page-sub">
            {champion
              ? 'Three victories — the arena crowd roars your name.'
              : 'Every run is a draft away from a comeback.'}
          </p>
        </header>

        <section className="arena-run">
          <div className="arena-result-title">
            {arena.wins} win{arena.wins === 1 ? '' : 's'} · {arena.losses} loss
            {arena.losses === 1 ? '' : 'es'}
          </div>
          <div className="arena-payout">
            <CoinIcon size={18} /> +{arena.payout} coins
          </div>
          <p className="arena-result-text">Prize added to your coin balance automatically.</p>

          <div className="arena-scoreboard">
            <div className="arena-score">
              <span className="arena-score__label">Wins</span>
              <span className="arena-score__value">{arena.wins} / {ARENA_MAX_WINS}</span>
            </div>
            <div className="arena-score">
              <span className="arena-score__label">Losses</span>
              <span className="arena-score__value">{arena.losses} / {ARENA_MAX_LOSSES}</span>
            </div>
            <div className="arena-score">
              <span className="arena-score__label">Coins now</span>
              <span className="arena-score__value">{coins}</span>
            </div>
          </div>

          <div className="arena-actions">
            <button
              type="button"
              className="btn btn--primary btn--big"
              onClick={handleStartDraft}
              disabled={!canEnter}
            >
              <CoinIcon size={15} /> Draft Again — {ARENA_ENTRY_COST} coins
            </button>
            <button type="button" className="btn" onClick={() => { setArena(null); setError(null); }}>
              Arena Home
            </button>
          </div>
          {!canEnter && (
            <p className="pack-note">Not enough coins for another draft yet.</p>
          )}
          {error && <p className="arena-error" role="alert">{error}</p>}
        </section>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Draft complete -> ready to battle / next battle
  // -------------------------------------------------------------------------

  const firstBattle = arena.wins === 0 && arena.losses === 0;
  return (
    <div className="menu arena-screen">
      <header className="page-head">
        <div className="section-label">Arena Run</div>
        <h1 className="page-title">{firstBattle ? 'Your Arena Deck Is Ready' : 'Next Arena Battle'}</h1>
        <p className="page-sub">
          Fight preset raid decks until you reach {ARENA_MAX_WINS} wins or {ARENA_MAX_LOSSES}{' '}
          losses. Prizes pay out when the run ends.
        </p>
      </header>

      <section className="arena-run">
        <div className="arena-scoreboard">
          <div className="arena-score">
            <span className="arena-score__label">Wins</span>
            <span className="arena-score__value">{arena.wins} / {ARENA_MAX_WINS}</span>
          </div>
          <div className="arena-score">
            <span className="arena-score__label">Losses</span>
            <span className="arena-score__value">{arena.losses} / {ARENA_MAX_LOSSES}</span>
          </div>
          <div className="arena-score">
            <span className="arena-score__label">Entry paid</span>
            <span className="arena-score__value">{ARENA_ENTRY_COST} coins</span>
          </div>
        </div>

        <div className="arena-deck-grid">
          {arena.picks.map((id, i) => (
            <div className="arena-deck-card" key={`${id}-${i}`}>
              <HandCard card={getCard(id)} />
            </div>
          ))}
        </div>

        <div className="arena-leader-picker">
          <div className="deck-leader-picker__head">
            <h3>Arena Raid Leader</h3>
            <span>
              {getLeader(normalizeLeaderId(arena.leaderId || profile.leaderId)).name} —{' '}
              {getLeader(normalizeLeaderId(arena.leaderId || profile.leaderId)).power.name}:{' '}
              {getLeader(normalizeLeaderId(arena.leaderId || profile.leaderId)).power.text} (once
              per game)
            </span>
          </div>
          <div className="leader-grid leader-grid--builder">
            {LEADERS.map((leader) => {
              const active =
                leader.id === normalizeLeaderId(arena.leaderId || profile.leaderId);
              return (
                <button
                  key={leader.id}
                  type="button"
                  className={`leader-option ${active ? 'is-selected' : ''}`}
                  style={{
                    '--tc': TYPES[leader.type]?.color || '#e9c877',
                    '--tc2': TYPES[leader.type]?.color2 || '#7a5a1a',
                  }}
                  onClick={() => {
                    setArena({ ...arena, leaderId: leader.id });
                    playSound('click');
                  }}
                  title={`${leader.name} — ${leader.power.name}: ${leader.power.text} (once per game)`}
                >
                  <span className="leader-option__top">
                    <TypeIcon type={leader.type} size={10} />
                    <b>{leader.name}</b>
                  </span>
                  <span className="leader-option__power">{leader.power.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="arena-actions">
          <button type="button" className="btn btn--primary btn--big" onClick={handleFight}>
            {firstBattle ? 'Start Run' : 'Fight Next Battle'}
          </button>
          <button type="button" className="btn btn--ghost" onClick={handleAbandon}>
            {confirmAbandon ? 'Confirm abandon (forfeit run)' : 'Abandon Run'}
          </button>
        </div>
        {error && <p className="arena-error" role="alert">{error}</p>}
      </section>
    </div>
  );
}
