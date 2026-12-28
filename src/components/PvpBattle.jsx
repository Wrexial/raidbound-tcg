import { useEffect, useRef, useState } from 'react';
import { getCard, TYPES } from '../data/cards.js';
import {
  PLAYER,
  AI,
  applyAction,
  effectiveHp,
  canUseAttack,
  previewAttack,
  tauntBlocksSwitch,
} from '../game/engine.js';
import { ruleLines, hasAnyRules } from '../game/rules.js';
import { getLeader } from '../data/leaders.js';
import { HandCard } from './CardView.jsx';
import { BossUnit } from './BossUnit.jsx';
import { RulesModal } from './RulesModal.jsx';
import { MightIcon } from './icons.jsx';
import { viewStateForSide, toCanonicalAction } from '../game/pvp.js';
import { WIN_REWARD, LOSS_REWARD } from '../game/collection.js';
import SoundToggle from './SoundToggle.jsx';
import ArenaBanner from './ArenaBanner.jsx';
import BattleFxLayer from './BattleFxLayer.jsx';
import { useBattleFx, unitFxFor } from './useBattleFx.js';
import { Portrait } from './Portrait.jsx';
import { playSound } from '../audio.js';
import { buildBattleSummary } from '../game/share.js';

export default function PvpBattle({
  canonicalState,
  localSide = PLAYER,
  opponentName = 'Opponent',
  matchCode = '',
  cardBack = 'default',
  highContrast = false,
  largeText = false,
  onAction,
  onForfeit,
  onRematch = null,
  onExit,
}) {
  const game = viewStateForSide(canonicalState, localSide);
  const gameRef = useRef(game);
  gameRef.current = game;
  const vsShownRef = useRef(false);
  const [vs, setVs] = useState(null);
  const [mode, setMode] = useState(null);
  const [toast, setToast] = useState(null);
  const [raidBanner, setRaidBanner] = useState(null);
  const [showRules, setShowRules] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const logRef = useRef(null);
  const sndRef = useRef({ logSeq: game.logSeq || 0, hitSeq: game.hitSeq || 0 });
  const hadOpponentTurnRef = useRef(false);
  const { unitFx, callouts, turnBanner } = useBattleFx(game);

  const player = game.players[PLAYER];
  const ai = game.players[AI];
  const playerLeader = game.leaders?.player ? getLeader(game.leaders.player) : null;
  const aiLeader = game.leaders?.ai ? getLeader(game.leaders.ai) : null;
  const raidCard = ai.active ? getCard(ai.active.cardId) : null;
  const raidEnrageCfg = raidCard?.enrage || null;
  const raidEnrageLeft = raidEnrageCfg
    ? Math.max(0, raidEnrageCfg.turnLimit - game.turn)
    : null;
  const raidEnrageStatus = raidEnrageCfg
    ? ai.active.enraged
      ? '☠ Enraged'
      : raidEnrageLeft <= 0
        ? 'Enrage imminent'
        : `Enrage in ${raidEnrageLeft} turn${raidEnrageLeft === 1 ? '' : 's'}`
    : null;
  const raidEnrageTitle = raidEnrageCfg
    ? `Raid Enrage triggers at ${Math.round((raidEnrageCfg.hpThreshold || 0.2) * 100)}% HP or at the start of turn ${raidEnrageCfg.turnLimit} (${Math.ceil(raidEnrageCfg.turnLimit / 2)} full rounds).`
    : '';

  const choosingStarter = game.phase === 'setup' && !player.active;
  const isMyTurn =
    game.phase === 'battle' && !game.winner && !game.pending && game.activePlayer === PLAYER;
  const pendingForPlayer =
    game.pending && game.pending.type === 'promotion' && game.pending.player === PLAYER;

  // -------------------------------------------------------------------------
  // Effects
  // -------------------------------------------------------------------------

  // Auto-hide the error toast.
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  // Tab title reflects whose turn it is (visible even when the tab is in the background).
  useEffect(() => {
    const base = 'Raidbound TCG';
    if (game.winner) {
      document.title = game.winner === PLAYER ? '🏆 Victory — Raidbound TCG' : 'Defeat — Raidbound TCG';
    } else if (isMyTurn) {
      document.title = '⚔ Your turn — Raidbound TCG';
    } else {
      document.title = base;
    }
    return () => {
      document.title = base;
    };
  }, [isMyTurn, game.winner]);

  // Toast when the opponent finishes their turn and control returns to us.
  useEffect(() => {
    if (game.phase !== 'battle' || game.winner) return;
    if (game.activePlayer === AI) {
      hadOpponentTurnRef.current = true;
      return;
    }
    if (game.activePlayer === PLAYER && hadOpponentTurnRef.current) {
      hadOpponentTurnRef.current = false;
      setToast('Your turn — opponent has moved.');
      playSound('click');
    }
  }, [game.activePlayer, game.phase, game.winner]);

  useEffect(() => {
    if (!raidBanner) return undefined;
    const timer = setTimeout(() => setRaidBanner(null), 3800);
    return () => clearTimeout(timer);
  }, [raidBanner]);

  // Keyboard shortcuts: Esc cancels targeting, M Might, E End Turn, L Leader.
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        setMode(null);
        return;
      }
      if (showRules || !isMyTurn) return;
      const k = e.key.toLowerCase();
      if (k === 'm') {
        toggleAttach();
      } else if (k === 'e') {
        handleEndTurn();
      } else if (k === 'l' && playerLeader && !player.leaderUsed) {
        if (tryRun({ type: 'leaderPower', side: PLAYER })) setMode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyTurn, showRules, game, playerLeader, player.leaderUsed]);

  // Victory splash (VS) when the battle begins.
  useEffect(() => {
    if (game.phase !== 'battle' || !game.players[PLAYER].active || !game.players[AI].active) {
      return undefined;
    }
    if (vsShownRef.current) return undefined;
    vsShownRef.current = true;
    setVs({
      player: getCard(game.players[PLAYER].active.cardId),
      ai: getCard(game.players[AI].active.cardId),
    });
    const timer = setTimeout(() => setVs(null), 1550);
    return () => clearTimeout(timer);
  }, [game.phase, player.active, ai.active]);

  // Play sound effects for new battle events (works for both player and AI actions).
  useEffect(() => {
    const prev = sndRef.current;
    const prevLog = prev.logSeq;
    const newLogs = (game.logSeq || 0) > prevLog ? game.log.filter((l) => l.id > prevLog) : [];
    const kinds = new Set(newLogs.map((l) => l.kind));
    const phaseEntry = newLogs.find((l) => /enters Phase 2/.test(l.text));
    const enrageEntry = newLogs.find((l) => /is ENRAGED/.test(l.text));
    if (kinds.has('attack')) playSound('attack');
    if (kinds.has('spell')) playSound('spell');
    if (kinds.has('leader') && !phaseEntry && !enrageEntry) playSound('leader');
    if (phaseEntry) {
      setRaidBanner({ kind: 'phase', title: 'PHASE 2', text: phaseEntry.text });
      playSound('phase');
    }
    if (enrageEntry) {
      setRaidBanner({ kind: 'enrage', title: 'ENRAGED', text: enrageEntry.text });
      playSound('enrage');
    }
    if (kinds.has('heal')) setTimeout(() => playSound('heal'), kinds.has('spell') ? 120 : 0);
    if (game.hitSeq > prev.hitSeq && game.lastHit) {
      const delay = kinds.has('attack') ? 70 : 0;
      const strong = game.lastHit.strong;
      setTimeout(() => playSound(strong ? 'weakness' : 'hit'), delay);
    }
    if (kinds.has('ko')) setTimeout(() => playSound('ko'), 160);
    if (kinds.has('win')) {
      setTimeout(() => playSound(game.winner === PLAYER ? 'win' : 'lose'), 320);
    }
    sndRef.current = { logSeq: game.logSeq || 0, hitSeq: game.hitSeq || 0 };
  }, [game]);

  // Keep the battle log scrolled to the newest entry.
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [game.log.length, logOpen]);

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  function tryRun(action) {
    if (saving) {
      setToast('Syncing previous move…');
      return null;
    }
    try {
      const canonicalAction = toCanonicalAction(action, localSide);
      const nextCanonical = applyAction(canonicalState, canonicalAction);
      setToast(null);
      if (action.side === PLAYER) {
        if (['attach', 'retreat', 'endTurn', 'promote', 'playBoss', 'spell'].includes(action.type)) {
          playSound('click');
        }
      }
      setSaving(true);
      Promise.resolve(onAction(canonicalAction, nextCanonical))
        .catch((err) => setToast(err?.message || 'Could not sync that move.'))
        .finally(() => setSaving(false));
      return nextCanonical;
    } catch (err) {
      setToast(err.message);
      playSound('click');
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // Player interaction handlers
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
      if (card.effect === 'switch' && (!player.active || player.bench.length === 0)) {
        setToast('You need an active boss and a benched boss to switch.');
        return;
      }
      if (card.effect === 'switch' && tauntBlocksSwitch(game, PLAYER)) {
        setToast('A Taunt boss blocks switching.');
        return;
      }
      if (card.effect === 'disarm') {
        const enemy = game.players[AI];
        const hasMight =
          (enemy.active && enemy.active.might > 0) ||
          enemy.bench.some((b) => b.might > 0);
        if (!hasMight) {
          setToast('No opposing boss has Might to remove.');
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
      if (tryRun({ type: 'spell', side: PLAYER, uid: mode.uid, targetUid: boss.uid })) {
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

  function toggleAttach() {
    if (mode && mode.kind === 'attach') {
      setMode(null);
      return;
    }
    if (!isMyTurn) return;
    if (player.mightAttached) {
      setToast('You already channeled Might this turn.');
      return;
    }
    setMode({ kind: 'attach' });
  }

  function toggleRetreat() {
    if (mode && mode.kind === 'retreat') {
      setMode(null);
      return;
    }
    if (!isMyTurn) return;
    if (player.retreated) {
      setToast('You can only retreat once per turn.');
      return;
    }
    if (!player.bench.length) {
      setToast('You have no benched boss to switch in.');
      return;
    }
    if (tauntBlocksSwitch(game, PLAYER)) {
      setToast('A Taunt boss blocks retreating.');
      return;
    }
    if (!player.active || player.active.might < 1) {
      setToast('Your active boss needs at least 1 Might to retreat.');
      return;
    }
    setMode({ kind: 'retreat' });
  }

  function handleEndTurn() {
    setMode(null);
    tryRun({ type: 'endTurn', side: PLAYER });
  }

  function handleForfeit() {
    if (!onForfeit) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm('Forfeit this PvP match? Your opponent will be declared the winner.')
    ) {
      return;
    }
    onForfeit();
  }

  // -------------------------------------------------------------------------
  // Derived display values
  // -------------------------------------------------------------------------

  const canAttach = isMyTurn && !player.mightAttached;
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
        canUse: (i) => canUseAttack(game, PLAYER, i),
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

  let statusLabel = 'Setup';
  let statusClass = 'turn-pill--setup';
  if (game.winner) {
    statusLabel = 'Battle Over';
    statusClass = '';
  } else if (game.phase === 'battle') {
    if (isMyTurn) {
      statusLabel = 'Your Turn';
      statusClass = 'turn-pill--you';
    } else {
      statusLabel = 'Opponent Turn';
      statusClass = 'turn-pill--enemy';
    }
  } else if (!choosingStarter) {
    statusLabel = 'Opponent Choosing';
  }

  const isWin = game.winner === PLAYER;

  async function handleShareResult() {
    const text = buildBattleSummary({
      won: isWin,
      mode: 'PvP Duel',
      opponentName,
      turns: game.turn,
      code: matchCode,
    });
    if (!navigator.clipboard?.writeText) {
      setToast('Clipboard unavailable.');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setToast('Result copied — share your duel!');
      playSound('click');
    } catch {
      setToast('Could not copy the result summary.');
    }
  }

  let hint;
  if (choosingStarter) {
    hint = 'Choose your starting boss from your hand.';
  } else if (game.phase === 'setup') {
    hint = 'Opponent is choosing their starting boss…';
  } else if (game.winner) {
    hint = game.winner === PLAYER ? 'Victory! You won the duel.' : 'Defeat… your opponent won the duel.';
  } else if (pendingForPlayer) {
    hint = 'Choose a benched boss to send in.';
  } else if (!isMyTurn) {
    hint = 'Opponent is taking their turn…';
  } else if (mode && mode.kind === 'attach') {
    hint = 'Choose one of your bosses to channel Might.';
  } else if (mode && mode.kind === 'retreat') {
    hint = 'Choose a bench boss (active loses 1 Might).';
  } else if (mode && mode.kind === 'spell') {
    if (mode.targeting === 'enemy') {
      hint =
        mode.effect === 'disarm'
          ? 'Choose an opposing boss with Might to disarm.'
          : 'Choose an opposing boss.';
    } else if (mode.targeting === 'ownBench') hint = 'Choose a bench boss.';
    else if (mode.effect === 'charge') hint = 'Choose one of your bosses to gain Might.';
    else hint = 'Choose one of your bosses to heal.';
  } else if (game.turn === 1 && game.activePlayer === PLAYER) {
    hint = 'Turn 1: 1-Might attacks are locked — a 2+ Might attack works if you can afford it.';
  } else {
    hint = 'Your turn — channel Might, play cards, then attack (ends turn).';
  }

  const selectedSpellUid = mode && mode.kind === 'spell' ? mode.uid : null;
  const log = game.log;

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  const ambientA = game.terrain?.player ? TYPES[game.terrain.player.type].glow : 'transparent';
  const ambientB = game.terrain?.ai ? TYPES[game.terrain.ai.type].glow : 'transparent';
  return (
    <div
      className={`game game--v2 game--pvp ${highContrast ? 'high-contrast' : ''} ${largeText ? 'large-text' : ''}`.trim()}
      data-card-back={cardBack}
      data-layout="v2"
      style={{ '--amb-a': ambientA, '--amb-b': ambientB }}
    >
      {vs && (
        <div className="vs-splash" aria-hidden="true">
          <div className="vs-splash__side vs-splash__side--player">
            <span className="vs-splash__art">
              <Portrait id={vs.player.id} alt="" />
            </span>
            <b>{vs.player.name}</b>
          </div>
          <span className="vs-splash__vs">VS</span>
          <div className="vs-splash__side vs-splash__side--ai">
            <span className="vs-splash__art">
              <Portrait id={vs.ai.id} alt="" />
            </span>
            <b>{vs.ai.name}</b>
          </div>
        </div>
      )}
      {raidBanner && (
        <div className={`raid-banner raid-banner--${raidBanner.kind}`} role="status">
          <span className="raid-banner__icon" aria-hidden="true">
            {raidBanner.kind === 'phase' ? '◆' : '☠'}
          </span>
          <div className="raid-banner__text">
            <b>{raidBanner.title}</b>
            <span>{raidBanner.text}</span>
          </div>
        </div>
      )}
      <BattleFxLayer callouts={callouts} turnBanner={turnBanner} />
      <header className="topbar topbar--v2">
        <div className="topbar__brand">
          <span className="topbar__logo">Raidbound</span>
          <span className="topbar__tag">TCG</span>
          <span className="turn-pill turn-pill--mode topbar__mode">
            PvP {matchCode ? `· ${matchCode}` : ''} · You vs {opponentName}
          </span>
        </div>
        <div className="topbar__status">
          <span className="turn-pill">Turn {game.turn}</span>
          <span className={`turn-pill ${statusClass}`} aria-live="polite">{statusLabel}</span>
          {saving && <span className="turn-pill">Syncing…</span>}
          {raidEnrageStatus && (
            <span
              className={`turn-pill raid-enrage-pill ${ai.active?.enraged ? 'is-enraged' : ''}`}
              title={raidEnrageTitle}
            >
              {raidEnrageStatus}
            </span>
          )}
        </div>
        <div className="topbar__actions">
          <div className="topbar__group topbar__group--resources">
            <SoundToggle />
          </div>
          <div className="topbar__group topbar__group--battle">
            <button
              type="button"
              className="btn btn--ghost log-toggle"
              onClick={() => setLogOpen((v) => !v)}
              aria-expanded={logOpen}
              title="Show or hide the battle log"
            >
              {logOpen ? 'Hide Log' : 'Log'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setShowRules(true)}>
              How to Play
            </button>
          </div>
          <div className="topbar__group topbar__group--nav">
            {!game.winner && onForfeit && (
              <button type="button" className="btn btn--ghost pvp-forfeit-btn" onClick={handleForfeit}>
                Forfeit
              </button>
            )}
            <button type="button" className="btn btn--ghost topbar__menu-btn" onClick={onExit}>
              Lobby
            </button>
          </div>
        </div>
      </header>

      <div className="game-body">
        <main className="table">
          {(game.terrain?.player || game.terrain?.ai) && (
            <div className="arena-banners">
              {game.terrain?.player && (
                <ArenaBanner arena={game.terrain.player} owner="Your Terrain" />
              )}
              {game.terrain?.ai && (
                <ArenaBanner arena={game.terrain.ai} owner="Opponent Terrain" />
              )}
            </div>
          )}
          {hasAnyRules(game.rules) && (
            <div className="battle-rules" aria-label="Battle modifiers">
              {ruleLines(game.rules).map((line) => (
                <span className="rule-chip" key={line}>
                  {line}
                </span>
              ))}
            </div>
          )}
          {game.phase === 'battle' && !game.winner && (
            <div className={`pvp-turn-strip ${isMyTurn ? 'is-you' : 'is-opponent'}`} role="status">
              <span className="pvp-turn-strip__dot" aria-hidden="true" />
              {isMyTurn
                ? 'Your turn — make your move'
                : `Waiting for ${opponentName} to act…`}
            </div>
          )}
          {/* ------------------------------ Enemy side ------------------------------ */}
          <section className="side side--ai">
            <div className="side-meta">
              <span className="meta-chip" title={`${opponentName} holds ${ai.hand.length} cards`}>
                <span className="mini-backs" aria-hidden="true">
                  {Array.from({ length: Math.min(ai.hand.length, 6) }, (_, i) => (
                    <span className="mini-back" key={i} />
                  ))}
                </span>
                Hand {ai.hand.length}
              </span>
              <span className="meta-chip">Deck {ai.deck.length}</span>
              <span className="meta-chip">Discard {ai.discard.length}</span>
              {aiLeader && (
                <span
                  className="meta-chip meta-chip--leader"
                  title={`${opponentName}'s raid leader: ${aiLeader.name} — ${aiLeader.power.name}: ${aiLeader.power.text}`}
                >
                  Leader · {aiLeader.name}
                </span>
              )}
              <span className="meta-chip meta-chip--name">vs {opponentName}</span>
            </div>

            <div className="bench-row">
              {[0, 1, 2].map((i) => {
                const b = ai.bench[i];
                if (!b) {
                  return (
                    <div className="bench-slot-empty" key={`ai-bench-${i}`}>
                      Bench
                    </div>
                  );
                }
                return (
                  <BossUnit
                    key={b.uid}
                    boss={b}
                    side={AI}
                    zone="bench"
                    matchupCard={player.active ? getCard(player.active.cardId) : null}
                    highlight={isHighlighted(AI, 'bench', b)}
                    onClick={mode ? () => handleUnitClick(AI, 'bench', b) : undefined}
                    hit={game.lastHit}
                    fx={unitFxFor(unitFx, AI, b.uid)}
                  />
                );
              })}
            </div>
            <div className="active-row">
              {ai.active ? (
                <BossUnit
                  key={ai.active.uid}
                  boss={ai.active}
                  side={AI}
                  zone="active"
                  highlight={isHighlighted(AI, 'active', ai.active)}
                  onClick={mode ? () => handleUnitClick(AI, 'active', ai.active) : undefined}
                  attacks={aiAttacks}
                  hit={game.lastHit}
                  fx={unitFxFor(unitFx, AI, ai.active.uid)}
                />
              ) : (
                <div className="active-empty">No active boss</div>
              )}
            </div>
          </section>

          <div className="table-divider">
            <span>{game.winner ? 'Battle Over' : `Turn ${game.turn}`}</span>
          </div>

          {/* ------------------------------ Player side ----------------------------- */}
          <section className="side side--player">
            <div className="active-row">
              {player.active ? (
                <BossUnit
                  key={player.active.uid}
                  boss={player.active}
                  side={PLAYER}
                  zone="active"
                  highlight={isHighlighted(PLAYER, 'active', player.active)}
                  onClick={mode ? () => handleUnitClick(PLAYER, 'active', player.active) : undefined}
                  attacks={playerAttacks}
                  hit={game.lastHit}
                  fx={unitFxFor(unitFx, PLAYER, player.active.uid)}
                />
              ) : (
                <div className="active-empty">No active boss</div>
              )}
            </div>
            <div className="bench-row">
              {[0, 1, 2].map((i) => {
                const b = player.bench[i];
                if (!b) {
                  return (
                    <div className="bench-slot-empty" key={`player-bench-${i}`}>
                      Bench
                    </div>
                  );
                }
                return (
                  <BossUnit
                    key={b.uid}
                    boss={b}
                    side={PLAYER}
                    zone="bench"
                    matchupCard={ai.active ? getCard(ai.active.cardId) : null}
                    highlight={isHighlighted(PLAYER, 'bench', b)}
                    onClick={mode ? () => handleUnitClick(PLAYER, 'bench', b) : undefined}
                    hit={game.lastHit}
                    fx={unitFxFor(unitFx, PLAYER, b.uid)}
                  />
                );
              })}
            </div>
          </section>
        </main>

        {logOpen && (
          <button
            type="button"
            className="log-backdrop"
            aria-label="Close battle log"
            onClick={() => setLogOpen(false)}
          />
        )}
        <aside className={`log ${logOpen ? 'log--open' : ''}`} role="log" aria-live="polite" aria-label="Battle log">
          <div className="log__title">
            <span>Battle Log</span>
            <button
              type="button"
              className="log__close"
              onClick={() => setLogOpen(false)}
              aria-label="Close battle log"
            >
              ×
            </button>
          </div>
          <div className="log__entries" ref={logRef}>
            {log.map((entry) => (
              <div className={`log-entry log-entry--${entry.kind}`} key={entry.id}>
                {entry.text}
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* ------------------------------ Command dock ------------------------------ */}
      <footer className="bottom command-dock">
        <div className="command-dock__hint" aria-live="polite">{hint}</div>
        <div className="command-dock__grid">
          <div className="command-dock__controls">
            <div className="command-dock__action-group">
              {playerLeader && (
                <button
                  type="button"
                  className={`btn action-btn leader-btn ${player.leaderUsed ? 'is-used' : ''}`}
                  onClick={() => {
                    if (tryRun({ type: 'leaderPower', side: PLAYER })) setMode(null);
                  }}
                  disabled={!isMyTurn || player.leaderUsed}
                  title={`${playerLeader.name} — ${playerLeader.power.name}: ${playerLeader.power.text} (once per game) — shortcut L`}
                >
                  ✦ {playerLeader.power.name}
                  {player.leaderUsed ? ' ✓' : ''}
                </button>
              )}
              <button
                type="button"
                className={`btn action-btn ${mode?.kind === 'attach' ? 'btn--active' : ''}`}
                onClick={toggleAttach}
                disabled={!isMyTurn || (player.mightAttached && mode?.kind !== 'attach')}
                title="Once per turn, attach 1 Might to one of your bosses. (Shortcut: M)"
              >
                <MightIcon size={12} /> Channel Might
                {player.mightAttached ? ' ✓' : ''}
              </button>
              <button
                type="button"
                className={`btn action-btn ${mode?.kind === 'retreat' ? 'btn--active' : ''}`}
                onClick={toggleRetreat}
                disabled={!canRetreat && mode?.kind !== 'retreat'}
                title="Discard 1 Might from your active boss to swap it with a benched boss. (Shortcut: R)"
              >
                Retreat <small>(1 Might)</small>
              </button>
              {mode && (
                <button type="button" className="btn btn--ghost" onClick={() => setMode(null)}>
                  Cancel
                </button>
              )}
            </div>
            <div className="piles command-dock__piles">
              <span className="meta-chip">Deck {player.deck.length}</span>
              <span className="meta-chip">Discard {player.discard.length}</span>
            </div>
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
                  selected={selectedSpellUid === cardInst.uid}
                  matchupCard={ai.active ? getCard(ai.active.cardId) : null}
                  onClick={() => handleHandClick(cardInst)}
                />
              );
            })}
            {player.hand.length === 0 && (
              <div className="hand-empty">Your hand is empty — end your turn to draw.</div>
            )}
          </div>

          <div className="command-dock__end">
            <button
              type="button"
              className="btn btn--primary end-turn-btn"
              onClick={handleEndTurn}
              disabled={!isMyTurn}
              title="End your turn. (Shortcut: E)"
            >
              <span>End Turn</span>
              <kbd>E</kbd>
            </button>
            <span className="command-dock__end-hint">
              {isMyTurn ? 'Attacking also ends your turn' : `Waiting for ${opponentName}…`}
            </span>
          </div>
        </div>
      </footer>

      {/* ------------------------------ Overlays ------------------------------ */}

      {game.phase === 'setup' && (
        <div className="overlay">
          <div className="overlay__panel">
            {choosingStarter ? (
              <>
                <h2 className="overlay__title">Choose Your Starting Boss</h2>
                <p className="overlay__sub">
                  This boss leads your raid. Check its type — strong attacks deal double damage.
                </p>
                <div className="overlay__cards">
                  {player.hand
                    .filter((c) => getCard(c.cardId).kind === 'boss')
                    .map((c) => (
                      <HandCard
                        key={c.uid}
                        card={getCard(c.cardId)}
                        playable
                        onClick={() =>
                          tryRun({ type: 'chooseStarter', side: PLAYER, uid: c.uid })
                        }
                      />
                    ))}
                </div>
                <div className="overlay__actions">
                  <button
                    type="button"
                    className="btn"
                    disabled={player.mulliganUsed}
                    onClick={() => tryRun({ type: 'mulligan', side: PLAYER })}
                    title="Redraw your opening hand once before choosing a starting boss"
                  >
                    ↻ {player.mulliganUsed ? 'Mulligan Used' : 'Mulligan Hand (once)'}
                  </button>
                </div>
                <p className="overlay__hint">
                  Type wheel: Fire ▸ Frost ▸ Nature ▸ Shadow ▸ Arcane ▸ Fel ▸ Holy ▸ Physical ▸ Fire
                </p>
              </>
            ) : (
              <>
                <h2 className="overlay__title">Waiting for {opponentName}…</h2>
                <p className="overlay__sub">They are choosing their starting boss.</p>
              </>
            )}
          </div>
        </div>
      )}

      {pendingForPlayer && (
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
                    <span>
                      {effectiveHp(b)} HP
                    </span>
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

      {game.winner && (
        <div className="overlay overlay--deferred">
          <div className="overlay__panel">
            <div className={`outcome outcome--${game.winner}`}>
              {isWin ? 'Victory' : 'Defeat'}
            </div>
            <p className="overlay__sub">
              {isWin ? `You defeated ${opponentName}!` : `${opponentName} won this duel.`}
            </p>
            <p className="pack-note outcome-note pvp-outcome-stats">
              Match {matchCode || '—'} · {game.turn} turns · +{isWin ? WIN_REWARD : LOSS_REWARD}{' '}
              coins
            </p>
            <div className="overlay__actions">
              {onRematch && (
                <button type="button" className="btn btn--primary" onClick={onRematch}>
                  Rematch
                </button>
              )}
              <button type="button" className="btn btn--ghost" onClick={handleShareResult}>
                📋 Share Result
              </button>
              <button
                type="button"
                className={`btn ${onRematch ? 'btn--ghost' : 'btn--primary'}`}
                onClick={onExit}
              >
                Back to PvP Lobby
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

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
