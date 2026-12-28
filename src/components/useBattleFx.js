// ---------------------------------------------------------------------------
// Raidbound TCG — React hook that turns engine state diffs into timed FX
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from 'react';
import { diffBattleFx } from '../game/battleFx.js';

const FX_TTL = {
  damage: 1100,
  heal: 1100,
  buff: 1000,
  debuff: 1000,
  status: 1300,
  deploy: 600,
  ability: 1200,
  ko: 1700,
  turn: 1400,
};

const UNIT_FX_TYPES = new Set([
  'damage',
  'heal',
  'buff',
  'debuff',
  'status',
  'deploy',
]);

export function useBattleFx(game) {
  const prevRef = useRef(game);
  const seqRef = useRef(0);
  const timersRef = useRef(new Map());
  const [events, setEvents] = useState([]);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = game;
    if (!prev || !game) return;

    // A restarted battle resets logSeq/fxSeq; drop any leftover effects.
    if (
      (game.logSeq || 0) < (prev.logSeq || 0) ||
      (game.fxSeq || 0) < (prev.fxSeq || 0)
    ) {
      for (const timer of timersRef.current.values()) clearTimeout(timer);
      timersRef.current.clear();
      setEvents([]);
      return;
    }

    const fresh = diffBattleFx(prev, game);
    if (!fresh.length) return;
    const stamped = fresh.map((ev) => ({ ...ev, fxId: ++seqRef.current }));
    setEvents((current) => [...current.slice(-28), ...stamped]);

    for (const ev of stamped) {
      const ttl = FX_TTL[ev.type] || 1000;
      const timer = setTimeout(() => {
        timersRef.current.delete(ev.fxId);
        setEvents((current) => current.filter((item) => item.fxId !== ev.fxId));
      }, ttl);
      timersRef.current.set(ev.fxId, timer);
    }
  }, [game]);

  useEffect(
    () => () => {
      for (const timer of timersRef.current.values()) clearTimeout(timer);
      timersRef.current.clear();
    },
    [],
  );

  const unitFx = useMemo(() => {
    const map = {};
    for (const ev of events) {
      if (ev.uid == null || !ev.side || !UNIT_FX_TYPES.has(ev.type)) continue;
      const key = `${ev.side}:${ev.uid}`;
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    }
    return map;
  }, [events]);

  const callouts = useMemo(
    () => events.filter((ev) => ev.type === 'ability' || ev.type === 'ko'),
    [events],
  );

  const turnBanner = useMemo(() => {
    for (let i = events.length - 1; i >= 0; i -= 1) {
      if (events[i].type === 'turn') return events[i];
    }
    return null;
  }, [events]);

  return { unitFx, callouts, turnBanner };
}

export function unitFxFor(unitFx, side, uid) {
  return unitFx[`${side}:${uid}`] || [];
}
