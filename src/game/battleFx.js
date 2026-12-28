// ---------------------------------------------------------------------------
// Raidbound TCG — battle visual-effect diffing helpers
// Turns two consecutive engine states into per-unit floating numbers,
// ability callouts, KO notices and turn banners for the UI.
// ---------------------------------------------------------------------------

import { getCard } from '../data/cards.js';

const SIDES = ['player', 'ai'];

function inPlayUnits(state) {
  const map = new Map();
  if (!state?.players) return map;
  for (const side of SIDES) {
    const p = state.players[side];
    if (!p) continue;
    if (p.active) map.set(p.active.uid, { side, zone: 'active', boss: p.active });
    for (const b of p.bench || []) {
      map.set(b.uid, { side, zone: 'bench', boss: b });
    }
  }
  return map;
}

function cardName(boss) {
  try {
    return getCard(boss.cardId).name;
  } catch {
    return 'Boss';
  }
}

function stateReset(prev, next) {
  return (
    (next.logSeq || 0) < (prev.logSeq || 0) ||
    (next.fxSeq || 0) < (prev.fxSeq || 0)
  );
}

/**
 * Compare two consecutive canonical (or match-view) states and return the
 * visual effects that should play for the newer state.
 */
export function diffBattleFx(prevState, nextState) {
  if (!prevState || !nextState || prevState === nextState) return [];
  if (stateReset(prevState, nextState)) return [];

  const events = [];
  const prevUnits = inPlayUnits(prevState);
  const nextUnits = inPlayUnits(nextState);
  const prevFxSeq = prevState.fxSeq || 0;
  const newFx = (Array.isArray(nextState.fx) ? nextState.fx : []).filter(
    (ev) => (ev.id || 0) > prevFxSeq,
  );
  const fxDamageUids = new Set();
  const koUids = new Set();
  const koDamage = new Map();

  for (const ev of newFx) {
    if (ev.type === 'damage') {
      fxDamageUids.add(ev.uid);
      koDamage.set(ev.uid, ev);
    } else if (ev.type === 'ko') {
      koUids.add(ev.uid);
    }
  }

  for (const ev of newFx) {
    if (ev.type === 'ko') {
      const dmg = koDamage.get(ev.uid);
      events.push({
        ...ev,
        damageAmount: dmg?.amount,
        strong: !!(dmg?.strong || ev.strong),
        key: `fx-${ev.id}`,
      });
    } else {
      events.push({ ...ev, key: `fx-${ev.id}` });
    }
  }

  for (const [uid, prev] of prevUnits) {
    const next = nextUnits.get(uid);
    if (!next) continue;
    const prevBoss = prev.boss;
    const nextBoss = next.boss;
    const stamp = nextState.fxSeq || 0;

    const damageDelta = (nextBoss.damage || 0) - (prevBoss.damage || 0);
    if (damageDelta > 0 && !fxDamageUids.has(uid)) {
      events.push({
        key: `diff-dmg-${stamp}-${uid}`,
        type: 'damage',
        side: prev.side,
        uid,
        amount: damageDelta,
        strong: false,
      });
    }
    if (damageDelta < 0) {
      events.push({
        key: `diff-heal-${stamp}-${uid}`,
        type: 'heal',
        side: prev.side,
        uid,
        amount: -damageDelta,
      });
    }

    const mightDelta = (nextBoss.might || 0) - (prevBoss.might || 0);
    if (mightDelta > 0) {
      events.push({
        key: `diff-buff-${stamp}-${uid}`,
        type: 'buff',
        side: prev.side,
        uid,
        amount: mightDelta,
      });
    } else if (mightDelta < 0) {
      events.push({
        key: `diff-debuff-${stamp}-${uid}`,
        type: 'debuff',
        side: prev.side,
        uid,
        amount: -mightDelta,
      });
    }

    if (!prevBoss.silenced && nextBoss.silenced) {
      events.push({
        key: `diff-silence-${stamp}-${uid}`,
        type: 'status',
        side: prev.side,
        uid,
        text: 'Silenced',
      });
    }
    if (!prevBoss.shieldBroken && nextBoss.shieldBroken) {
      events.push({
        key: `diff-shield-${stamp}-${uid}`,
        type: 'status',
        side: prev.side,
        uid,
        text: 'Shield broken',
      });
    }
    if (!prevBoss.phase2 && nextBoss.phase2) {
      events.push({
        key: `diff-phase-${stamp}-${uid}`,
        type: 'status',
        side: prev.side,
        uid,
        text: 'Phase 2',
      });
    }
    if (!prevBoss.enraged && nextBoss.enraged) {
      events.push({
        key: `diff-enrage-${stamp}-${uid}`,
        type: 'status',
        side: prev.side,
        uid,
        text: 'Enraged',
      });
    }
  }

  if (prevState.phase === 'battle') {
    for (const [uid, next] of nextUnits) {
      if (prevUnits.has(uid)) continue;
      events.push({
        key: `deploy-${nextState.fxSeq || 0}-${uid}`,
        type: 'deploy',
        side: next.side,
        uid,
        name: cardName(next.boss),
      });
    }
  }

  for (const [uid, prev] of prevUnits) {
    if (nextUnits.has(uid) || koUids.has(uid)) continue;
    events.push({
      key: `diff-ko-${nextState.fxSeq || 0}-${uid}`,
      type: 'ko',
      side: prev.side,
      uid,
      cardId: prev.boss.cardId,
      name: cardName(prev.boss),
      zone: prev.zone,
    });
  }

  if (
    prevState.phase === 'battle' &&
    nextState.phase === 'battle' &&
    nextState.turn > prevState.turn &&
    nextState.activePlayer
  ) {
    events.push({
      key: `turn-${nextState.turn}-${nextState.activePlayer}`,
      type: 'turn',
      side: nextState.activePlayer,
      turn: nextState.turn,
    });
  }

  return events;
}
