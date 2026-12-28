import { useEffect, useRef, useState } from 'react';
import { getCard } from '../data/cards.js';
import {
  PLAYER,
  AI,
  otherSide,
  applyAction,
  effectiveHp,
  canUseAttack,
  previewAttack,
  tauntBlocksSwitch,
} from '../game/engine.js';
import { getLeader } from '../data/leaders.js';
import { HandCard } from './CardView.jsx';
import { BossUnit } from './BossUnit.jsx';
import { MightIcon } from './icons.jsx';
import SoundToggle from './SoundToggle.jsx';
import ArenaBanner from './ArenaBanner.jsx';
import BattleFxLayer from './BattleFxLayer.jsx';
import { useBattleFx, unitFxFor } from './useBattleFx.js';
import { playSound } from '../audio.js';

/**
 * Single-player guided board used by the scripted Tutorial Battle and the
 * "Win this turn" Puzzle boards. Uses the real engine for every action.
 */
export default function GuidedBattle({
  initialState,
  tag = 'GUIDED',
  title,
  subtitle = '',
  getGuide = null,
  winTitle = 'Victory!',
  winText = '',
  exitLabel = 'Back',
  onWin = null,
  onExit,
  onReset = null,
}) {
  const [game, setGame] = useState(() => structuredClone(initialState));
  const [mode, setMode] = useState(null);
  const [toast, setToast] = useState(null);
  const reportedRef = useRef(false);
  const logRef = useRef(null);
  const { unitFx, callouts, turnBanner } = useBattleFx(game);

  const player = game.players[PLAYER];
  const ai = game.players[AI];
  const playerLeader = game.leaders?.player ? getLeader(game.leaders.player) : null;
  const aiLeader = game.leaders?.ai ? getLeader(game.leaders.ai) : null;
  const guide = getGuide ? getGuide(game) : null;
  const isMyTurn =
    game.phase === 'battle' &&
    !game.winner &&
    !game.pending &&
    game.activePlayer === PLAYER;
  const pendingForPlayer =
    game.pending?.type === 'promotion' && game.pending.player === PLAYER;
  const pendingForEnemy =
    game.pending?.type === 'promotion' && game.pending.player !== PLAYER;

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [game.log.length]);

  useEffect(() => {
    if (!game.winner || reportedRef.current) return;
    reportedRef.current = true;
    playSound(game.winner === PLAYER ? 'win' : 'lose');
    if (onWin) onWin(game);
  }, [game, onWin]);

  function tryRun(action) {
    if (guide?.allowed && !guide.allowed(action)) {
      setToast('Follow the highlighted guide step.');
      playSound('click');
      return null;
    }
    try {
      const next = applyAction(game, action);
      setGame(next);
      setToast(null);
      if (['attach', 'retreat', 'endTurn', 'promote', 'playBoss'].includes(action.type)) {
        playSound('click');
      }
      return next;
    } catch (err) {
      setToast(err.message);
      playSound('click');
      return null;
    }
  }

  function reset() {
    reportedRef.current = false;
    setGame(structuredClone(initialState));
    setMode(null);
    setToast(null);
    if (onReset) onReset();
  }

  function handleHandClick(cardInst) {
    if (!isMyTurn) {
      setToast(game.winner ? 'The battle is over.' : "It's not your turn.");
      return;
    }
    const card = getCard(cardInst.cardId);
    if (mode && mode.kind === 'spell' && mode.uid === cardInst.uid) {
      setMode(null);
      return;
    }
    if (card.kind === 'boss') {
      setMode(null);
      tryRun({ type: 'playBoss', side: PLAYER, uid: cardInst.uid });
      return;
    }
    if (player.spellPlayed) {
      setToast('You can only cast one spell per turn.');
      return;
    }
    if (card.effect === 'revive') {
      const hasBoss = player.discard.some((c) => getCard(c.cardId).kind === 'boss');
      if (!hasBoss) {
        setToast('No boss in your discard pile to revive.');
        return;
      }
    }
    if (card.targeting) {
      if (card.effect === 'heal') {
        const anyDamaged =
          (player.active && player.active.damage > 0) ||
          player.bench.some((b) => b.damage > 0);
        if (!anyDamaged) {
          setToast('No damaged boss to heal.');
          return;
        }
      }
      if (card.effect === 'switch') {
        if (!player.active || player.bench.length === 0) {
          setToast('You need an active boss and a benched boss to switch.');
          return;
        }
        if (tauntBlocksSwitch(game, PLAYER)) {
          setToast('A Taunt boss blocks switching.');
          return;
        }
      }
      if (card.effect === 'disarm') {
        const enemy = game.players[AI];
        const hasMight =
          (enemy.active && enemy.active.might > 0) ||
          enemy.bench.some((b) => b.might > 0);
        if (!hasMight) {
          setToast('No enemy boss has Might to remove.');
          return;
        }
      }
      setMode({
        kind: 'spell',
        uid: cardInst.uid,
        targeting: card.targeting,
        effect: card.effect,
      });
      return;
    }
    setMode(null);
    tryRun({ type: 'spell', side: PLAYER, uid: cardInst.uid });
  }

  function handleUnitClick(side, zone, boss) {
    if (!mode) return;
    if (mode.kind === 'attach') {
      if (side !== PLAYER) {
        setToast('Choose one of your bosses.');
        return;
      }
      if (tryRun({ type: 'attach', side: PLAYER, bossUid: boss.uid })) setMode(null);
      return;
    }
    if (mode.kind === 'retreat') {
      if (side !== PLAYER) return;
      if (zone !== 'bench') {
        setToast('Choose a benched boss to switch in.');
        return;
      }
      if (tryRun({ type: 'retreat', side: PLAYER, benchUid: boss.uid })) setMode(null);
      return;
    }
    if (mode.kind === 'spell') {
      const { targeting } = mode;
      if (targeting === 'enemy' && side !== AI) return;
      if ((targeting === 'own' || targeting === 'ownBench') && side !== PLAYER) return;
      if (targeting === 'ownBench' && zone !== 'bench') return;
      if (
        tryRun({
          type: 'spell',
          side: PLAYER,
          uid: mode.uid,
          targetUid: boss.uid,
        })
      ) {
        setMode(null);
      }
    }
  }

  function isHighlighted(side, zone, boss) {
    if (!mode) return false;
    if (mode.kind === 'attach') return side === PLAYER;
    if (mode.kind === 'retreat') return side === PLAYER && zone === 'bench';
    if (mode.kind === 'spell') {
      if (mode.targeting === 'enemy') {
        return side === AI && (mode.effect === 'disarm' ? boss.might > 0 : true);
      }
      if (mode.targeting === 'own') {
        return side === PLAYER && (mode.effect === 'heal' ? boss.damage > 0 : true);
      }
      if (mode.targeting === 'ownBench') return side === PLAYER && zone === 'bench';
    }
    return false;
  }

  const canClick = !!mode && !game.winner && !game.pending;
  const canRetreat =
    isMyTurn &&
    !player.retreated &&
    !tauntBlocksSwitch(game, PLAYER) &&
    !!player.active &&
    player.active.might >= 1 &&
    player.bench.length > 0;

  const playerAttacks = player.active
    ? {
        enabled: isMyTurn && !mode,
        canUse: (i) => {
          if (!canUseAttack(game, PLAYER, i)) return false;
          if (guide?.allowed) {
            return guide.allowed({ type: 'attack', side: PLAYER, attackIndex: i });
          }
          return true;
        },
        showEffective: !!ai.active,
        preview: (i) => previewAttack(game, PLAYER, i),
        onAttack: (i) => {
          if (tryRun({ type: 'attack', side: PLAYER, attackIndex: i })) setMode(null);
        },
      }
    : null;

  const aiAttacks = ai.active
    ? {
        enabled: false,
        showEffective: !!player.active,
        preview: (i) => previewAttack(game, AI, i),
        onAttack: () => {},
      }
    : null;

  const renderSide = (side) => {
    const isBottom = side === PLAYER;
    const ps = game.players[side];
    const active = ps.active;
    const leader = side === PLAYER ? playerLeader : aiLeader;
    return (
      <section className={`side ${isBottom ? 'side--player' : 'side--ai'}`}>
        <div className="side-meta">
          <span className="meta-chip meta-chip--name">
            {isBottom ? 'You' : 'Enemy'}
          </span>
          <span className="meta-chip">Hand {ps.hand.length}</span>
          <span className="meta-chip">Deck {ps.deck.length}</span>
          <span className="meta-chip">Discard {ps.discard.length}</span>
          {leader && (
            <span className="meta-chip meta-chip--leader" title={`${leader.name}: ${leader.power.text}`}>
              Leader · {leader.name}
            </span>
          )}
        </div>
        {isBottom ? (
          <>
            <div className="active-row">
              {active ? (
                <BossUnit
                  key={active.uid}
                  boss={active}
                  side={side}
                  zone="active"
                  highlight={isHighlighted(side, 'active', active)}
                  onClick={canClick ? () => handleUnitClick(side, 'active', active) : undefined}
                  attacks={playerAttacks}
                  hit={game.lastHit}
                  fx={unitFxFor(unitFx, side, active.uid)}
                />
              ) : (
                <div className="active-empty">No active boss</div>
              )}
            </div>
            <div className="bench-row">
              {[0, 1, 2].map((i) => {
                const b = ps.bench[i];
                if (!b) {
                  return (
                    <div className="bench-slot-empty" key={`${side}-bench-${i}`}>
                      Bench
                    </div>
                  );
                }
                return (
                  <BossUnit
                    key={b.uid}
                    boss={b}
                    side={side}
                    zone="bench"
                    matchupCard={ai.active ? getCard(ai.active.cardId) : null}
                    highlight={isHighlighted(side, 'bench', b)}
                    onClick={canClick ? () => handleUnitClick(side, 'bench', b) : undefined}
                    hit={game.lastHit}
                    fx={unitFxFor(unitFx, side, b.uid)}
                  />
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div className="bench-row">
              {[0, 1, 2].map((i) => {
                const b = ps.bench[i];
                if (!b) {
                  return (
                    <div className="bench-slot-empty" key={`${side}-bench-${i}`}>
                      Bench
                    </div>
                  );
                }
                return (
                  <BossUnit
                    key={b.uid}
                    boss={b}
                    side={side}
                    zone="bench"
                    matchupCard={player.active ? getCard(player.active.cardId) : null}
                    highlight={isHighlighted(side, 'bench', b)}
                    onClick={canClick ? () => handleUnitClick(side, 'bench', b) : undefined}
                    hit={game.lastHit}
                    fx={unitFxFor(unitFx, side, b.uid)}
                  />
                );
              })}
            </div>
            <div className="active-row">
              {active ? (
                <BossUnit
                  key={active.uid}
                  boss={active}
                  side={side}
                  zone="active"
                  highlight={isHighlighted(side, 'active', active)}
                  onClick={canClick ? () => handleUnitClick(side, 'active', active) : undefined}
                  attacks={aiAttacks}
                  hit={game.lastHit}
                  fx={unitFxFor(unitFx, side, active.uid)}
                />
              ) : (
                <div className="active-empty">No active boss</div>
              )}
            </div>
          </>
        )}
      </section>
    );
  };

  return (
    <div className="game guided-battle">
      <BattleFxLayer callouts={callouts} turnBanner={turnBanner} />
      <header className="topbar">
        <div className="topbar__brand">
          <span className="topbar__logo">Raidbound</span>
          <span className="topbar__tag">{tag}</span>
        </div>
        <div className="topbar__status">
          <span className="turn-pill">Turn {game.turn}</span>
          <span className={`turn-pill ${isMyTurn ? 'turn-pill--you' : ''}`}>
            {game.winner ? 'Battle Over' : isMyTurn ? 'Your Turn' : 'Waiting'}
          </span>
          <span className="turn-pill turn-pill--mode">{title}</span>
        </div>
        <div className="topbar__actions">
          <SoundToggle />
          <button type="button" className="btn btn--ghost" onClick={reset}>
            Reset
          </button>
          <button type="button" className="btn btn--ghost" onClick={onExit}>
            {exitLabel}
          </button>
        </div>
      </header>

      <div className="game-body">
        <main className="table">
          <div className="guided-banner">
            <div className="guided-banner__head">
              <div>
                <div className="section-label">{tag}</div>
                <h1 className="guided-banner__title">{title}</h1>
                {subtitle && <p className="guided-banner__sub">{subtitle}</p>}
              </div>
              {guide && guide.step && guide.total && (
                <div className="guided-steps" aria-label={`Step ${guide.step} of ${guide.total}`}>
                  {Array.from({ length: guide.total }, (_, i) => (
                    <span key={i} className={i < guide.step - 1 ? 'is-done' : i === guide.step - 1 ? 'is-active' : ''} />
                  ))}
                </div>
              )}
            </div>
            {guide?.text && (
              <p className="guided-banner__guide" aria-live="polite">
                {guide.text}
              </p>
            )}
          </div>

          {(game.terrain?.player || game.terrain?.ai) && (
            <div className="arena-banners">
              {game.terrain?.player && (
                <ArenaBanner arena={game.terrain.player} owner="Your Terrain" />
              )}
              {game.terrain?.ai && (
                <ArenaBanner arena={game.terrain.ai} owner="Enemy Terrain" />
              )}
            </div>
          )}
          {renderSide(AI)}
          <div className="table-divider">
            <span>{game.winner ? 'Battle Over' : `Turn ${game.turn}`}</span>
          </div>
          {renderSide(PLAYER)}
        </main>

        <aside className="log" role="log" aria-live="polite" aria-label="Battle log">
          <div className="log__title">Battle Log</div>
          <div className="log__entries" ref={logRef}>
            {game.log.map((entry) => (
              <div className={`log-entry log-entry--${entry.kind}`} key={entry.id}>
                {entry.text}
              </div>
            ))}
          </div>
        </aside>
      </div>

      <footer className="bottom">
        <div className="bottom__inner">
          <div className="action-bar">
            {playerLeader && (
              <button
                type="button"
                className={`btn action-btn leader-btn ${player.leaderUsed ? 'is-used' : ''}`}
                disabled={!isMyTurn || player.leaderUsed}
                onClick={() => {
                  if (tryRun({ type: 'leaderPower', side: PLAYER })) setMode(null);
                }}
                title={`${playerLeader.name} — ${playerLeader.power.name}: ${playerLeader.power.text} (once per game)`}
              >
                ✦ {playerLeader.power.name}
                {player.leaderUsed ? ' ✓' : ''}
              </button>
            )}
            <button
              type="button"
              className={`btn action-btn ${mode?.kind === 'attach' ? 'btn--active' : ''}`}
              disabled={!isMyTurn || player.mightAttached || (guide?.allowed && !guide.allowed({ type: 'attach', side: PLAYER }))}
              onClick={() => {
                if (mode?.kind === 'attach') setMode(null);
                else if (isMyTurn) setMode({ kind: 'attach' });
              }}
            >
              <MightIcon size={12} /> Channel Might
              {player.mightAttached ? ' ✓' : ''}
            </button>
            <button
              type="button"
              className={`btn action-btn ${mode?.kind === 'retreat' ? 'btn--active' : ''}`}
              disabled={!canRetreat && mode?.kind !== 'retreat'}
              onClick={() => {
                if (mode?.kind === 'retreat') setMode(null);
                else if (isMyTurn) setMode({ kind: 'retreat' });
              }}
            >
              Retreat <small>(1 Might)</small>
            </button>
            {mode && (
              <button type="button" className="btn btn--ghost" onClick={() => setMode(null)}>
                Cancel
              </button>
            )}
            <span className="action-bar__hint" aria-live="polite">
              {game.winner
                ? 'Battle over.'
                : pendingForPlayer
                  ? 'Choose a benched boss to send in.'
                  : mode?.kind === 'attach'
                    ? 'Choose one of your bosses to gain 1 Might.'
                    : mode?.kind === 'retreat'
                      ? 'Choose a bench boss to switch in.'
                      : mode?.kind === 'spell'
                        ? 'Choose a target for your spell.'
                        : guide?.text || 'Solve the board this turn.'}
            </span>
          </div>

          <div className="hand" aria-label="Your hand">
            {player.hand.map((cardInst) => {
              const card = getCard(cardInst.cardId);
              const playable =
                isMyTurn &&
                (card.kind === 'boss' ? player.bench.length < 3 : !player.spellPlayed);
              return (
                <HandCard
                  key={cardInst.uid}
                  card={card}
                  playable={playable}
                  selected={mode?.kind === 'spell' && mode.uid === cardInst.uid}
                  matchupCard={ai.active ? getCard(ai.active.cardId) : null}
                  onClick={() => handleHandClick(cardInst)}
                />
              );
            })}
            {player.hand.length === 0 && (
              <div className="hand-empty">No cards in hand — use your board and abilities.</div>
            )}
          </div>
        </div>
      </footer>

      {!game.winner && !game.pending && game.phase === 'battle' && game.activePlayer !== PLAYER && (
        <div className="overlay">
          <div className="overlay__panel">
            <h2 className="overlay__title">Not Quite — Out of Actions</h2>
            <p className="overlay__sub">
              That line ended your turn without clearing the board. Reset and try another order!
            </p>
            <div className="overlay__actions">
              <button type="button" className="btn btn--primary" onClick={reset}>
                Reset
              </button>
              <button type="button" className="btn btn--ghost" onClick={onExit}>
                {exitLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingForPlayer && !game.winner && (
        <div className="overlay overlay--deferred">
          <div className="overlay__panel">
            <h2 className="overlay__title">Your Boss Has Fallen</h2>
            <p className="overlay__sub">Send in a benched boss to take the field.</p>
            <div className="overlay__cards">
              {player.bench.map((b) => (
                <div className="promote-option" key={b.uid}>
                  <HandCard
                    card={getCard(b.cardId)}
                    playable
                    matchupCard={ai.active ? getCard(ai.active.cardId) : null}
                    onClick={() => tryRun({ type: 'promote', side: PLAYER, uid: b.uid })}
                  />
                  <div className="promote-option__meta">
                    <span>{effectiveHp(b)} HP</span>
                    <span>
                      <MightIcon size={10} /> {b.might} Might
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {pendingForEnemy && !game.winner && (
        <div className="overlay">
          <div className="overlay__panel">
            <h2 className="overlay__title">The Enemy Still Has Reserves</h2>
            <p className="overlay__sub">
              Another enemy boss is waiting on the bench. Reset and find a line that clears them all.
            </p>
            <div className="overlay__actions">
              <button type="button" className="btn btn--primary" onClick={reset}>
                Reset
              </button>
              <button type="button" className="btn btn--ghost" onClick={onExit}>
                {exitLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {game.winner && (
        <div className="overlay overlay--deferred">
          <div className="overlay__panel">
            <div className={`outcome outcome--${game.winner}`}>
              {game.winner === PLAYER ? winTitle : 'Not Quite'}
            </div>
            <p className="overlay__sub">
              {game.winner === PLAYER
                ? winText || 'Board solved!'
                : 'That line did not win this turn the way you hoped — reset and try another.'}
            </p>
            <div className="overlay__actions">
              {game.winner === PLAYER ? (
                <button type="button" className="btn btn--primary" onClick={onExit}>
                  {exitLabel}
                </button>
              ) : (
                <button type="button" className="btn btn--primary" onClick={reset}>
                  Reset
                </button>
              )}
              <button type="button" className="btn" onClick={reset}>
                Replay
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
