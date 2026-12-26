// ---------------------------------------------------------------------------
// Raidbound TCG — tiny Web Audio sound effects (no external audio files)
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'raidbound-sound-v1';
let ctx = null;

export function isSoundEnabled() {
  try {
    if (typeof localStorage === 'undefined') return true;
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
    }
  } catch {
    // ignore storage failures
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('raidbound:sound'));
  }
}

function getCtx() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function note(ac, freq, start, dur, type = 'triangle', vol = 0.06, endFreq = null) {
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

/** Play a short synthesized sound effect. Silently no-ops when muted or unsupported. */
export function playSound(name) {
  if (!isSoundEnabled()) return;
  const ac = getCtx();
  if (!ac) return;
  try {
    switch (name) {
      case 'click':
        note(ac, 640, 0, 0.045, 'triangle', 0.03);
        break;
      case 'pack':
        note(ac, 392, 0, 0.1, 'triangle', 0.055);
        note(ac, 523, 0.07, 0.1, 'triangle', 0.055);
        note(ac, 659, 0.14, 0.14, 'triangle', 0.06);
        break;
      case 'flip':
        note(ac, 880, 0, 0.05, 'square', 0.02);
        break;
      case 'daily':
        [523, 659, 784].forEach((f, i) => note(ac, f, i * 0.08, 0.16, 'sine', 0.05));
        break;
      case 'attack':
        note(ac, 300, 0, 0.12, 'sawtooth', 0.045, 110);
        break;
      case 'hit':
        note(ac, 140, 0, 0.16, 'sine', 0.1, 55);
        break;
      case 'weakness':
        note(ac, 150, 0, 0.16, 'sine', 0.1, 55);
        note(ac, 990, 0.02, 0.16, 'triangle', 0.055, 660);
        break;
      case 'ko':
        note(ac, 420, 0, 0.3, 'sawtooth', 0.05, 90);
        break;
      case 'spell':
        note(ac, 520, 0, 0.1, 'sine', 0.05, 780);
        note(ac, 660, 0.08, 0.16, 'triangle', 0.045, 1040);
        break;
      case 'heal':
        note(ac, 523, 0, 0.16, 'sine', 0.045);
        note(ac, 659, 0.1, 0.2, 'sine', 0.045);
        break;
      case 'coin':
        note(ac, 1320, 0, 0.06, 'triangle', 0.045);
        note(ac, 1760, 0.06, 0.12, 'triangle', 0.045);
        break;
      case 'craft':
        [523, 659, 784, 1046].forEach((f, i) => note(ac, f, i * 0.06, 0.12, 'triangle', 0.05));
        break;
      case 'dust':
        [700, 420].forEach((f, i) => note(ac, f, i * 0.07, 0.1, 'sine', 0.045));
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => note(ac, f, i * 0.12, 0.25, 'triangle', 0.055));
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => note(ac, f, i * 0.14, 0.25, 'sine', 0.05));
        break;
      default:
        break;
    }
  } catch {
    // Audio must never break the game.
  }
}
