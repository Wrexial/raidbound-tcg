import { useEffect, useState } from 'react';
import { getCard } from '../data/cards.js';
import { deckList } from '../data/decks.js';
import {
  PLAYER,
  AI,
  otherSide,
  createGame,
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

function buildHotseatGame(playerDeck, aiDeck, playerLeaderId, aiLeaderId) {
  return createGame({
    playerDeck: deckList(playerDeck),
    aiDeck: deckList(aiDeck),
    terrainIds: {
      player: playerDeck.terrain || null,
      ai: aiDeck.terrain || null,
    },
    leaders: { player: playerLeaderId, ai: aiLeaderId },
  });
}

export default function PassPlayGame({
  playerDeck,
  aiDeck,
  playerLeaderId,
  aiLeaderId,
  playerLabel = 'Player 1',
  aiLabel = 'Player 2',
  cardBack = 'default',
  highContrast = false,
  largeText = false,
  onExit,
}) {
  const [game, setGame] = useState(() =>
    buildHotseatGame(playerDeck, aiDeck, playerLeaderId, aiLeaderId),
  );
  const [viewSide, setViewSide] = useState(PLAYER);
  const [passed, setPassed] = useState(true);
  const [mode, setMode] = useState(null);
  const [toast, setToast] = useState(null);
  const { unitFx, callouts, turnBanner } = useBattleFx(game);

  const viewPlayer = game.players[viewSide];
  const oppSide = otherSide(viewSide);
  const oppPlayer = game.players[oppSide];
  const viewLeader = game.leaders?.[viewSide] ? getLeader(game.leaders[viewSide]) : null;
  const oppLeader = game.leaders?.[oppSide] ? getLeader(game.leaders[oppSide]) : null;
  const labelOf = (side) => (side === PLAYER ? playerLabel : aiLabel);

  // Keep the perspective on whoever needs to act next.
  useEffect(() => {
    if (game.winner) return;
    let next = null;
    if (game.phase === 'setup') {
      next = !game.players[PLAYER].active ? PLAYER : AI;
    } else if (game.pending?.type === 'promotion') {
      next = game.pending.player;
    } else {
      next = game.activePlayer;
    }
    if (next && next !== viewSide) {
      setViewSide(next);
      setPassed(false);
      setMode(null);
    }
  }, [game, viewSide]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  function tryRun(action) {
    try {
      const next = applyAction(game, action);
      setGame(next);
      setToast(null);
      return next;
    } catch (err) {
      setToast(err.message);
      return null;
    }
  }

  function resetGame() {
    setGame(buildHotseatGame(playerDeck, aiDeck, playerLeaderId, aiLeaderId));
    setViewSide(PLAYER);
    setPassed(true);
    setMode(null);
    setToast(null);
  }

  const choosingStarter = game.phase === 'setup';
  const pendingForView =
    game.pending?.type === 'promotion' && game.pending.player === viewSide;
  const isMyTurn =
    game.phase === 'battle' &&
    !game.winner &&
    !game.pending &&
    game.activePlayer === viewSide &&
    passed;

  // -------------------------------------------------------------------------
  // Interaction handlers (same action model as the single-player battle)
  // -------------------------------------------------------------------------

  function handleHandClick(cardInst) {
    if (!isMyTurn) {
      setToast(game.phase === 'setup' ? 'Choose your starting boss first.' : "It's not your turn.");
      return;
    }
    const card = getCard(cardInst.cardId);
    if (mode && mode.kind === 'spell' && mode.uid === cardInst.uid) {
      setMode(null);
      return;
    }
    if (card.kind === 'boss') {
      setMode(null);
      tryRun({ type: 'playBoss', side: viewSide, uid: cardInst.uid });
      return;
    }
    if (viewPlayer.spellPlayed) {
      setToast('You can only cast one spell per turn.');
      return;
    }
    if (card.effect === 'revive') {
      const hasBoss = viewPlayer.discard.some((c) => getCard(c.cardId).kind === 'boss');
      if (!hasBoss) {
        setToast('No boss in your discard pile to revive.');
        return;
      }
    }
    if (card.targeting) {
      if (card.effect === 'heal') {
        const anyDamaged =
          (viewPlayer.active && viewPlayer.active.damage > 0) ||
          viewPlayer.bench.some((b) => b.damage > 0);
        if (!anyDamaged) {
          setToast('No damaged boss to heal.');
          return;
        }
      }
      if (card.effect === 'switch') {
        if (!viewPlayer.active || viewPlayer.bench.length === 0) {
          setToast('You need an active boss and a benched boss to switch.');
          return;
        }
        if (tauntBlocksSwitch(game, viewSide)) {
          setToast('A Taunt boss blocks switching.');
          return;
        }
      }
      if (card.effect === 'disarm') {
        const enemy = game.players[oppSide];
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
    tryRun({ type: 'spell', side: viewSide, uid: cardInst.uid });
  }

  function handleUnitClick(side, zone, boss) {
    if (!mode) return;
    if (mode.kind === 'attach') {
      if (side !== viewSide) {
        setToast('Choose one of your bosses.');
        return;
      }
      if (tryRun({ type: 'attach', side: viewSide, bossUid: boss.uid })) setMode(null);
      return;
    }
    if (mode.kind === 'retreat') {
      if (side !== viewSide) return;
      if (zone !== 'bench') {
        setToast('Choose a benched boss to switch in.');
        return;
      }
      if (tryRun({ type: 'retreat', side: viewSide, benchUid: boss.uid })) setMode(null);
      return;
    }
    if (mode.kind === 'spell') {
      const { targeting } = mode;
      if (targeting === 'enemy' && side !== oppSide) return;
      if ((targeting === 'own' || targeting === 'ownBench') && side !== viewSide) return;
      if (targeting === 'ownBench' && zone !== 'bench') return;
      if (
        tryRun({
          type: 'spell',
          side: viewSide,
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
    if (mode.kind === 'attach') return side === viewSide;
    if (mode.kind === 'retreat') return side === viewSide && zone === 'bench';
    if (mode.kind === 'spell') {
      if (mode.targeting === 'enemy') {
        return side === oppSide && (mode.effect === 'disarm' ? boss.might > 0 : true);
      }
      if (mode.targeting === 'own') {
        return side === viewSide && (mode.effect === 'heal' ? boss.damage > 0 : true);
      }
      if (mode.targeting === 'ownBench') return side === viewSide && zone === 'bench';
    }
    return false;
  }

  function renderSide(isBottom) {
    const side = isBottom ? viewSide : oppSide;
    const ps = game.players[side];
    const active = ps.active;
    const leader = side === viewSide ? viewLeader : oppLeader;
    const canClick = mode && passed && !game.winner;
    const attacks =
      side === viewSide
        ? active
          ? {
              enabled: passed && !mode,
              canUse: (i) => canUseAttack(game, viewSide, i),
              showEffective: !!oppPlayer.active,
              preview: (i) => previewAttack(game, viewSide, i),
              onAttack: (i) => {
                if (tryRun({ type: 'attack', side: viewSide, attackIndex: i })) setMode(null);
              },
            }
          : null
        : active
          ? {
              enabled: false,
              showEffective: !!viewPlayer.active,
              preview: (i) => previewAttack(game, oppSide, i),
              onAttack: () => {},
            }
          : null;
    return (
      <section className={`side ${isBottom ? 'side--player' : 'side--ai'}`}>
        <div className="side-meta">
          <span className="meta-chip meta-chip--name">
            {labelOf(side)} · {isBottom ? 'Your turn' : 'Opponent'}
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
                  attacks={attacks}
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
                    matchupCard={oppPlayer.active ? getCard(oppPlayer.active.cardId) : null}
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
                    matchupCard={viewPlayer.active ? getCard(viewPlayer.active.cardId) : null}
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
                  attacks={attacks}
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
  }

  const chooser = !game.players[PLAYER].active ? PLAYER : AI;

  return (
    <div
      className={`game pass-play-game ${highContrast ? 'high-contrast' : ''} ${largeText ? 'large-text' : ''}`.trim()}
      data-card-back={cardBack}
    >
      <BattleFxLayer callouts={callouts} turnBanner={turnBanner} />
      <header className="topbar">
        <div className="topbar__brand">
          <span className="topbar__logo">Raidbound</span>
          <span className="topbar__tag">PASS &amp; PLAY</span>
        </div>
        <div className="topbar__status">
          <span className="turn-pill">Turn {game.turn}</span>
          <span className={`turn-pill ${isMyTurn ? 'turn-pill--you' : 'turn-pill--enemy'}`} aria-live="polite">
            {game.winner
              ? 'Battle Over'
              : choosingStarter
                ? `${labelOf(chooser)} choosing`
                : `${labelOf(game.pending ? game.pending.player : game.activePlayer)}'s turn`}
          </span>
          <span className="turn-pill turn-pill--mode">
            {labelOf(PLAYER)} vs {labelOf(AI)}
          </span>
        </div>
        <div className="topbar__actions">
          <SoundToggle />
          <button type="button" className="btn btn--ghost" onClick={resetGame}>
            Restart
          </button>
          <button type="button" className="btn btn--ghost" onClick={onExit}>
            Exit
          </button>
        </div>
      </header>

      <div className="game-body">
        <main className="table">
          {(game.terrain?.player || game.terrain?.ai) && (
            <div className="arena-banners">
              {game.terrain?.player && (
                <ArenaBanner arena={game.terrain.player} owner={`${playerLabel} Terrain`} />
              )}
              {game.terrain?.ai && (
                <ArenaBanner arena={game.terrain.ai} owner={`${aiLabel} Terrain`} />
              )}
            </div>
          )}
          {renderSide(false)}
          <div className="table-divider">
            <span>{game.winner ? 'Battle Over' : `Turn ${game.turn}`}</span>
          </div>
          {renderSide(true)}
        </main>

        <aside className="log" role="log" aria-live="polite" aria-label="Battle log">
          <div className="log__title">Battle Log</div>
          <div className="log__entries">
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
            {viewLeader && (
              <button
                type="button"
                className={`btn action-btn leader-btn ${viewPlayer.leaderUsed ? 'is-used' : ''}`}
                disabled={!isMyTurn || viewPlayer.leaderUsed}
                onClick={() => {
                  if (tryRun({ type: 'leaderPower', side: viewSide })) setMode(null);
                }}
                title={`${viewLeader.name} — ${viewLeader.power.name}: ${viewLeader.power.text} (once per game)`}
              >
                ✦ {viewLeader.power.name}
                {viewPlayer.leaderUsed ? ' ✓' : ''}
              </button>
            )}
            <button
              type="button"
              className={`btn action-btn ${mode?.kind === 'attach' ? 'btn--active' : ''}`}
              disabled={!isMyTurn || viewPlayer.mightAttached}
              onClick={() => {
                if (mode?.kind === 'attach') setMode(null);
                else if (isMyTurn) setMode({ kind: 'attach' });
              }}
            >
              <MightIcon size={12} /> Channel Might
              {viewPlayer.mightAttached ? ' ✓' : ''}
            </button>
            <button
              type="button"
              className={`btn action-btn ${mode?.kind === 'retreat' ? 'btn--active' : ''}`}
              disabled={
                !isMyTurn ||
                viewPlayer.retreated ||
                !viewPlayer.active ||
                viewPlayer.active.might < 1 ||
                viewPlayer.bench.length === 0 ||
                tauntBlocksSwitch(game, viewSide)
              }
              onClick={() => {
                if (mode?.kind === 'retreat') setMode(null);
                else if (isMyTurn) setMode({ kind: 'retreat' });
              }}
            >
              Retreat <small>(1 Might)</small>
            </button>
            <button
              type="button"
              className="btn action-btn"
              disabled={!isMyTurn}
              onClick={() => {
                setMode(null);
                tryRun({ type: 'endTurn', side: viewSide });
              }}
            >
              End Turn
            </button>
            {mode && (
              <button type="button" className="btn btn--ghost" onClick={() => setMode(null)}>
                Cancel
              </button>
            )}
            <span className="action-bar__hint" aria-live="polite">
              {choosingStarter
                ? 'Choose a starting boss.'
                : game.winner
                  ? 'Battle over.'
                  : !passed
                    ? `Pass the device to ${labelOf(viewSide)}.`
                    : pendingForView
                      ? 'Your active boss fell — choose a promotion from your bench.'
                      : isMyTurn
                        ? mode?.kind === 'attach'
                          ? 'Choose one of your bosses to gain 1 Might.'
                          : mode?.kind === 'retreat'
                            ? 'Choose a bench boss to switch in.'
                            : mode?.kind === 'spell'
                              ? 'Choose a target for your spell.'
                              : 'Play cards, use your leader power, then attack or end your turn.'
                        : 'Waiting for the active player.'}
            </span>
            <span className="piles">
              <span className="meta-chip">Deck {viewPlayer.deck.length}</span>
              <span className="meta-chip">Discard {viewPlayer.discard.length}</span>
            </span>
          </div>

          <div className="hand" aria-label="Current player's hand">
            {!passed ? (
              <div className="hand-empty">
                Hand hidden — pass the device to {labelOf(viewSide)}.
              </div>
            ) : viewPlayer.hand.length === 0 ? (
              <div className="hand-empty">No cards in hand.</div>
            ) : (
              viewPlayer.hand.map((cardInst) => {
                const card = getCard(cardInst.cardId);
                const playable =
                  isMyTurn &&
                  (card.kind === 'boss' ? viewPlayer.bench.length < 3 : !viewPlayer.spellPlayed);
                return (
                  <HandCard
                    key={cardInst.uid}
                    card={card}
                    playable={playable}
                    selected={mode?.kind === 'spell' && mode.uid === cardInst.uid}
                    matchupCard={oppPlayer.active ? getCard(oppPlayer.active.cardId) : null}
                    onClick={() => handleHandClick(cardInst)}
                  />
                );
              })
            )}
          </div>
        </div>
      </footer>

      {/* Pass screen */}
      {!game.winner && !passed && (
        <div className="overlay pass-overlay">
          <div className="overlay__panel">
            <div className="section-label">Pass &amp; Play</div>
            <h2 className="overlay__title">Pass to {labelOf(viewSide)}</h2>
            <p className="overlay__sub">
              {choosingStarter
                ? 'Choose your starting boss once you are ready.'
                : 'Make sure the other player is not looking at your hand.'}
            </p>
            <div className="overlay__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  setPassed(true);
                  playSound('click');
                }}
              >
                I&apos;m {labelOf(viewSide)} — Ready
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Setup: choose starter */}
      {passed && choosingStarter && !game.winner && (
        <div className="overlay">
          <div className="overlay__panel">
            <div className="section-label">Pass &amp; Play</div>
            <h2 className="overlay__title">{labelOf(chooser)} — Choose Your Starting Boss</h2>
            <p className="overlay__sub">
              This boss leads your raid. Check its type and keywords before committing.
            </p>
            <div className="overlay__cards">
              {game.players[chooser].hand
                .filter((c) => getCard(c.cardId).kind === 'boss')
                .map((c) => (
                  <HandCard
                    key={c.uid}
                    card={getCard(c.cardId)}
                    playable
                    onClick={() =>
                      tryRun({ type: 'chooseStarter', side: chooser, uid: c.uid })
                    }
                  />
                ))}
            </div>
            <div className="overlay__actions">
              <button
                type="button"
                className="btn"
                disabled={game.players[chooser].mulliganUsed}
                onClick={() => tryRun({ type: 'mulligan', side: chooser })}
              >
                ↻ {game.players[chooser].mulliganUsed ? 'Mulligan Used' : 'Mulligan Hand (once)'}
              </button>
            </div>
            <p className="overlay__hint">
              Weakness wheel: Fire ▸ Frost ▸ Nature ▸ Shadow ▸ Arcane ▸ Fel ▸ Holy ▸ Physical ▸ Fire
            </p>
          </div>
        </div>
      )}

      {/* Promotion */}
      {passed && pendingForView && !game.winner && (
        <div className="overlay overlay--deferred">
          <div className="overlay__panel">
            <div className="section-label">{labelOf(viewSide)}</div>
            <h2 className="overlay__title">Your Boss Has Fallen</h2>
            <p className="overlay__sub">Send in a benched boss to take the field.</p>
            <div className="overlay__cards">
              {viewPlayer.bench.map((b) => (
                <div className="promote-option" key={b.uid}>
                  <HandCard
                    card={getCard(b.cardId)}
                    playable
                    matchupCard={oppPlayer.active ? getCard(oppPlayer.active.cardId) : null}
                    onClick={() => tryRun({ type: 'promote', side: viewSide, uid: b.uid })}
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

      {/* Winner */}
      {game.winner && (
        <div className="overlay overlay--deferred">
          <div className="overlay__panel">
            <div className="section-label">Pass &amp; Play</div>
            <div className={`outcome outcome--${game.winner}`}>
              {labelOf(game.winner)} Wins!
            </div>
            <p className="overlay__sub">
              {labelOf(game.winner)} crushed the opposing raid. Pass the device back for a rematch
              or exit to change decks.
            </p>
            <div className="overlay__actions">
              <button type="button" className="btn btn--primary" onClick={resetGame}>
                Play Again
              </button>
              <button type="button" className="btn btn--ghost" onClick={onExit}>
                Change Decks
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
