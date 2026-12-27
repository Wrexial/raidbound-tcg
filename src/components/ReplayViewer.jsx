import { useEffect, useMemo, useState } from 'react';
import { applyAction, effectiveHp } from '../game/engine.js';
import { getCard } from '../data/cards.js';
import { playSound } from '../audio.js';

function BossLine({ boss }) {
  if (!boss) return <span className="replay-boss replay-boss--empty">—</span>;
  const card = getCard(boss.cardId);
  return (
    <span className="replay-boss">
      <b>{card.name}</b>
      <small>
        {effectiveHp(boss)} HP · {boss.might || 0} Might
        {boss.silenced ? ' · Silenced' : ''}
      </small>
    </span>
  );
}

function SideSummary({ players, side, label }) {
  const p = players?.[side];
  if (!p) return null;
  return (
    <div className="replay-side">
      <div className="replay-side__label">{label}</div>
      <div className="replay-side__row">
        <span className="replay-side__tag">Active</span>
        <BossLine boss={p.active} />
      </div>
      <div className="replay-side__row">
        <span className="replay-side__tag">Bench</span>
        <div className="replay-side__bench">
          {p.bench.length === 0 ? (
            <span className="replay-boss replay-boss--empty">—</span>
          ) : (
            p.bench.map((b) => <BossLine key={b.uid} boss={b} />)
          )}
        </div>
      </div>
      <div className="replay-side__meta">
        Hand {p.hand?.length || 0} · Deck {p.deck?.length || 0} · Discard {p.discard?.length || 0}
      </div>
    </div>
  );
}

export default function ReplayViewer({ replay, onClose }) {
  const states = useMemo(() => {
    if (!replay?.initial) return [];
    const arr = [replay.initial];
    let cur = replay.initial;
    for (const action of replay.actions || []) {
      try {
        cur = applyAction(cur, action);
        arr.push(cur);
      } catch {
        break;
      }
    }
    return arr;
  }, [replay]);

  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const maxStep = Math.max(0, states.length - 1);

  useEffect(() => {
    if (!playing) return undefined;
    if (step >= maxStep) {
      setPlaying(false);
      return undefined;
    }
    const timer = setTimeout(() => setStep((s) => Math.min(maxStep, s + 1)), Math.round(700 / speed));
    return () => clearTimeout(timer);
  }, [playing, step, maxStep, speed]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      } else if (e.key === 'ArrowLeft') {
        setPlaying(false);
        setStep((s) => Math.max(0, s - 1));
      } else if (e.key === 'ArrowRight') {
        setPlaying(false);
        setStep((s) => Math.min(maxStep, s + 1));
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maxStep, onClose]);

  function cycleSpeed() {
    setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1));
    playSound('click');
  }

  const state = states[Math.min(step, maxStep)];

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Last battle replay" onClick={onClose}>
      <div className="modal__panel replay-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal__head">
          <div>
            <div className="section-label">Replay</div>
            <h2 className="modal__title">Last Battle</h2>
          </div>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
        </div>
        {!state ? (
          <p className="pack-note">No replay is available yet — play a battle first.</p>
        ) : (
          <>
            <div className="replay-controls">
              <button
                type="button"
                className="btn"
                disabled={step <= 0}
                onClick={() => {
                  setPlaying(false);
                  setStep(0);
                }}
              >
                ⏮ Start
              </button>
              <button
                type="button"
                className="btn"
                disabled={step <= 0}
                onClick={() => {
                  setPlaying(false);
                  setStep((s) => Math.max(0, s - 1));
                }}
              >
                ← Prev
              </button>
              <span className="replay-step-label">
                Step {step} / {maxStep}
              </span>
              <button
                type="button"
                className="btn btn--primary"
                disabled={step >= maxStep}
                onClick={() => setStep((s) => Math.min(maxStep, s + 1))}
              >
                Next →
              </button>
              <button
                type="button"
                className={`btn ${playing ? 'btn--active' : ''}`}
                disabled={step >= maxStep}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? '⏸ Pause' : '▶ Play'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={cycleSpeed}
                title="Playback speed"
              >
                ⏩ {speed}×
              </button>
            </div>
            <p className="replay-shortcuts">
              Space: play/pause · ← / →: step · Esc: close
            </p>
            <div className="replay-board">
              <SideSummary players={state.players} side="ai" label="Enemy" />
              <div className="replay-vs">
                Turn {state.turn}
                {state.winner ? ` · ${state.winner === 'player' ? 'Player wins' : 'Enemy wins'}` : ''}
              </div>
              <SideSummary players={state.players} side="player" label="You" />
            </div>
            <div className="replay-log">
              <div className="detail-label">Battle Log</div>
              <div className="replay-log__entries">
                {(state.log || []).slice(-18).map((entry) => (
                  <div key={entry.id} className={`log-entry log-entry--${entry.kind}`}>
                    {entry.text}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
