// ---------------------------------------------------------------------------
// Raidbound TCG — tiny Web Audio sound effects + optional ambient music
// No external audio files; all sound is synthesized in the browser.
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'raidbound-sound-v1';
const SETTINGS_KEY = 'raidbound-audio-settings-v1';
let ctx = null;
let musicTimer = null;
let musicStep = 0;
let musicGain = null;

const DEFAULT_SETTINGS = { sfxVolume: 0.8, musicVolume: 0.35, musicEnabled: false };

function readSettings() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
    return {
      sfxVolume: Number.isFinite(raw.sfxVolume)
        ? Math.max(0, Math.min(1, raw.sfxVolume))
        : DEFAULT_SETTINGS.sfxVolume,
      musicVolume: Number.isFinite(raw.musicVolume)
        ? Math.max(0, Math.min(1, raw.musicVolume))
        : DEFAULT_SETTINGS.musicVolume,
      musicEnabled: !!raw.musicEnabled,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

let audioSettings = readSettings();

function saveSettings() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(audioSettings));
    }
  } catch {
    // ignore storage failures
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('raidbound:audio-settings'));
  }
}

export function getAudioSettings() {
  return { ...audioSettings };
}

export function setSfxVolume(value) {
  audioSettings = {
    ...audioSettings,
    sfxVolume: Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)),
  };
  saveSettings();
}

export function setMusicVolume(value) {
  audioSettings = {
    ...audioSettings,
    musicVolume: Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)),
  };
  if (musicGain && ctx) {
    try {
      musicGain.gain.setTargetAtTime(audioSettings.musicVolume * 0.18, ctx.currentTime, 0.2);
    } catch {
      // ignore
    }
  }
  saveSettings();
}

export function setMusicEnabled(enabled) {
  audioSettings = { ...audioSettings, musicEnabled: !!enabled };
  saveSettings();
  if (audioSettings.musicEnabled) startMusic();
  else stopMusic();
}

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
  if (!enabled) stopMusic(false);
  else if (audioSettings.musicEnabled) startMusic();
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

function note(ac, freq, start, dur, type = 'triangle', vol = 0.06, endFreq = null, dest = null) {
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.02, dur / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(dest || ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

/** Ambient music: a slow, quiet minor-key pad loop. */
function tickMusic() {
  const ac = getCtx();
  if (!ac || !isSoundEnabled() || !audioSettings.musicEnabled) return;
  try {
    if (!musicGain) {
      musicGain = ac.createGain();
      musicGain.gain.value = audioSettings.musicVolume * 0.18;
      musicGain.connect(ac.destination);
    }
    const chords = [
      [146.83, 220.0, 293.66, 349.23], // Dm
      [130.81, 196.0, 261.63, 329.63], // C
      [116.54, 174.61, 233.08, 293.66], // Bb
      [110.0, 164.81, 220.0, 329.63], // Am
    ];
    const chord = chords[musicStep % chords.length];
    musicStep += 1;
    chord.forEach((freq, i) => {
      note(ac, freq, i * 0.18, 3.4, i === 0 ? 'sine' : 'triangle', 0.08, null, musicGain);
    });
    note(ac, chord[chord.length - 1] * 2, 1.2, 1.4, 'sine', 0.025, null, musicGain);
  } catch {
    // ignore music errors
  }
}

export function startMusic() {
  if (!audioSettings.musicEnabled || !isSoundEnabled()) return;
  if (musicTimer) return;
  const ac = getCtx();
  if (!ac) return;
  try {
    if (!musicGain) {
      musicGain = ac.createGain();
      musicGain.gain.value = audioSettings.musicVolume * 0.18;
      musicGain.connect(ac.destination);
    }
    tickMusic();
    musicTimer = setInterval(tickMusic, 3400);
  } catch {
    // ignore
  }
}

export function stopMusic(clearEnabled = true) {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
  if (clearEnabled) {
    audioSettings = { ...audioSettings, musicEnabled: false };
    saveSettings();
  }
  if (musicGain) {
    try {
      musicGain.disconnect();
    } catch {
      // ignore
    }
    musicGain = null;
  }
}

/** Start music on the first user gesture when the saved setting is on. */
export function ensureMusicStarted() {
  if (!audioSettings.musicEnabled || !isSoundEnabled() || musicTimer) return;
  const kick = () => {
    startMusic();
    if (musicTimer) {
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', kick);
    window.addEventListener('keydown', kick);
  }
}

const RARITY_FLIP_SOUNDS = {
  common: 'flip-common',
  rare: 'flip-rare',
  epic: 'flip-epic',
  legendary: 'flip-legendary',
};

/** Pick the pack-reveal sound for a card rarity. */
export function flipSoundForRarity(rarity) {
  return RARITY_FLIP_SOUNDS[rarity] || 'flip';
}

/** Play a short synthesized sound effect. Silently no-ops when muted or unsupported. */
export function playSound(name) {
  if (!isSoundEnabled() || audioSettings.sfxVolume <= 0) return;
  const ac = getCtx();
  if (!ac) return;
  const master = audioSettings.sfxVolume;
  const n = (freq, start, dur, type = 'triangle', vol = 0.06, endFreq = null) =>
    note(ac, freq, start, dur, type, vol * master, endFreq);
  try {
    switch (name) {
      case 'click':
        n(640, 0, 0.045, 'triangle', 0.03);
        break;
      case 'pack':
        n(392, 0, 0.1, 'triangle', 0.055);
        n(523, 0.07, 0.1, 'triangle', 0.055);
        n(659, 0.14, 0.14, 'triangle', 0.06);
        break;
      case 'flip':
        n(880, 0, 0.05, 'square', 0.02);
        break;
      case 'flip-common':
        n(740, 0, 0.045, 'triangle', 0.022);
        break;
      case 'flip-rare':
        n(784, 0, 0.055, 'triangle', 0.032);
        n(1046, 0.045, 0.09, 'sine', 0.03);
        break;
      case 'flip-epic':
        [659, 880, 1109].forEach((f, i) => n(f, i * 0.055, 0.14, 'triangle', 0.038));
        n(1318, 0.14, 0.16, 'sine', 0.028);
        break;
      case 'flip-legendary':
        [523, 659, 784, 1046, 1318].forEach((f, i) =>
          n(f, i * 0.07, 0.28, 'triangle', 0.05),
        );
        n(1568, 0.28, 0.34, 'sine', 0.045);
        n(261.63, 0, 0.42, 'sawtooth', 0.018);
        break;
      case 'daily':
        [523, 659, 784].forEach((f, i) => n(f, i * 0.08, 0.16, 'sine', 0.05));
        break;
      case 'attack':
        n(300, 0, 0.12, 'sawtooth', 0.045, 110);
        break;
      case 'hit':
        n(140, 0, 0.16, 'sine', 0.1, 55);
        break;
      case 'weakness':
        n(150, 0, 0.16, 'sine', 0.1, 55);
        n(990, 0.02, 0.16, 'triangle', 0.055, 660);
        break;
      case 'ko':
        n(420, 0, 0.3, 'sawtooth', 0.05, 90);
        break;
      case 'spell':
        n(520, 0, 0.1, 'sine', 0.05, 780);
        n(660, 0.08, 0.16, 'triangle', 0.045, 1040);
        break;
      case 'leader':
        n(392, 0, 0.12, 'triangle', 0.05);
        n(587, 0.08, 0.18, 'sine', 0.055);
        break;
      case 'phase':
        [392, 523, 659, 784].forEach((f, i) => n(f, i * 0.08, 0.22, 'sine', 0.055));
        break;
      case 'enrage':
        n(180, 0, 0.35, 'sawtooth', 0.07, 60);
        n(240, 0.05, 0.3, 'square', 0.04, 80);
        break;
      case 'heal':
        n(523, 0, 0.16, 'sine', 0.045);
        n(659, 0.1, 0.2, 'sine', 0.045);
        break;
      case 'coin':
        n(1320, 0, 0.06, 'triangle', 0.045);
        n(1760, 0.06, 0.12, 'triangle', 0.045);
        break;
      case 'craft':
        [523, 659, 784, 1046].forEach((f, i) => n(f, i * 0.06, 0.12, 'triangle', 0.05));
        break;
      case 'dust':
        [700, 420].forEach((f, i) => n(f, i * 0.07, 0.1, 'sine', 0.045));
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => n(f, i * 0.12, 0.25, 'triangle', 0.055));
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => n(f, i * 0.14, 0.25, 'sine', 0.05));
        break;
      default:
        break;
    }
  } catch {
    // Audio must never break the game.
  }
}
