// ---------------------------------------------------------------------------
// AI animation speed setting (persisted in localStorage)
// ---------------------------------------------------------------------------

export const SPEED_OPTIONS = [
  { id: 'normal', label: '1×', name: 'Normal' },
  { id: 'fast', label: '2×', name: 'Fast' },
  { id: 'instant', label: '⚡', name: 'Instant' },
];

const STORAGE_KEY = 'raidbound-speed-v1';

export function normalizeSpeed(value) {
  return SPEED_OPTIONS.some((s) => s.id === value) ? value : 'normal';
}

export function getStoredSpeed() {
  try {
    if (typeof localStorage === 'undefined') return 'normal';
    return normalizeSpeed(localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'normal';
  }
}

export function setStoredSpeed(speed) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, normalizeSpeed(speed));
    }
  } catch {
    // ignore storage failures
  }
}

export function nextSpeed(current) {
  const index = SPEED_OPTIONS.findIndex((s) => s.id === normalizeSpeed(current));
  return SPEED_OPTIONS[(index + 1) % SPEED_OPTIONS.length].id;
}

/** Delay before the AI's next action, based on the action type and speed setting. */
export function aiActionDelay(actionType, speed = 'normal') {
  const base = actionType === 'endTurn' ? 380 : actionType === 'attack' ? 780 : 580;
  if (speed === 'instant') return Math.min(base, 40);
  if (speed === 'fast') return Math.round(base / 2);
  return base;
}
