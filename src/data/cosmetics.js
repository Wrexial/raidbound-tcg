// ---------------------------------------------------------------------------
// Raidbound TCG — cosmetic unlocks (card backs + menu themes)
// Unlocked by account level; purely visual, no gameplay effect.
// ---------------------------------------------------------------------------

export const CARD_BACKS = [
  {
    id: 'default',
    name: 'Raidbound Classic',
    minLevel: 1,
    description: 'The original violet-and-gold Raidbound card back.',
  },
  {
    id: 'ember',
    name: 'Molten Ember',
    minLevel: 3,
    description: 'A smouldering orange card back for Fire-lovers.',
  },
  {
    id: 'frost',
    name: 'Frozen Throne',
    minLevel: 6,
    description: 'An icy blue card back etched with frost runes.',
  },
  {
    id: 'void',
    name: 'Voidforged',
    minLevel: 10,
    description: 'A shifting purple-black card back from beyond the Veil.',
  },
  {
    id: 'gold',
    name: 'Legend of Azeroth',
    minLevel: 15,
    description: 'A gilded card back reserved for veteran raiders.',
  },
  {
    id: 'collector',
    name: 'Set Collector',
    minLevel: 999,
    description: 'Reward for completing an entire expansion set.',
  },
  {
    id: 'raid-breaker',
    name: 'Raid Breaker',
    minLevel: 999,
    description: 'Reward for defeating all 8 Raid Bosses.',
  },
];

export const THEMES = [
  { id: 'default', name: 'Classic Raid Night', minLevel: 1 },
  { id: 'emerald', name: 'Emerald Dream', minLevel: 4 },
  { id: 'fel', name: 'Felstorm', minLevel: 8 },
  { id: 'frost', name: 'Frozen Wastes', minLevel: 12 },
];

export const DEFAULT_CARD_BACK = 'default';
export const DEFAULT_THEME = 'default';

export const CARD_BACK_BY_ID = Object.fromEntries(CARD_BACKS.map((c) => [c.id, c]));
export const THEME_BY_ID = Object.fromEntries(THEMES.map((t) => [t.id, t]));

export function normalizeCardBack(id) {
  return CARD_BACK_BY_ID[id] ? id : DEFAULT_CARD_BACK;
}

export function normalizeTheme(id) {
  return THEME_BY_ID[id] ? id : DEFAULT_THEME;
}

export function unlockedCardBacks(level = 1) {
  return CARD_BACKS.filter((c) => level >= c.minLevel);
}

export function unlockedThemes(level = 1) {
  return THEMES.filter((t) => level >= t.minLevel);
}
