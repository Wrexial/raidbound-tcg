// ---------------------------------------------------------------------------
// Raidbound TCG — Boss keywords
// Kept deliberately small and easy to understand: each keyword is a one-line
// rule that changes how a boss plays without slowing the battle down.
// ---------------------------------------------------------------------------

export const KEYWORDS = {
  taunt: {
    name: 'Taunt',
    short: 'Taunt',
    glyph: '⛨',
    description: 'While this boss is active, the opposing boss cannot retreat or switch out.',
  },
  spellshield: {
    name: 'Spell Shield',
    short: 'Shield',
    glyph: '✦',
    description: 'Negates the first enemy spell that targets this boss, then breaks.',
  },
  battlecry: {
    name: 'Battlecry',
    short: 'Cry',
    glyph: '✹',
    description: 'Triggers a bonus effect when this boss is played from your hand.',
  },
  enrage: {
    name: 'Enrage',
    short: 'Enrage',
    glyph: '✸',
    description: 'While damaged, this boss deals +10 damage with its attacks.',
  },
  regenerate: {
    name: 'Regenerate',
    short: 'Regen',
    glyph: '✚',
    description: 'At the start of your turn, heal 10 HP.',
  },
  summon: {
    name: 'Summon',
    short: 'Summon',
    glyph: '✥',
    description: 'When played, summons a 50 HP type-aligned token minion onto your bench if there is room.',
  },
  lifesteal: {
    name: 'Lifesteal',
    short: 'Lifesteal',
    glyph: '♥',
    description: 'When this boss attacks and damages an enemy boss, it heals its owner 10 HP.',
  },
  momentum: {
    name: 'Momentum',
    short: 'Momentum',
    glyph: '➤',
    description: 'At the start of its owner\'s turn, this boss gains +1 Might.',
  },
};

export const KEYWORD_IDS = [
  'taunt',
  'spellshield',
  'battlecry',
  'enrage',
  'regenerate',
  'summon',
  'lifesteal',
  'momentum',
];

export function hasKeyword(card, keyword) {
  return !!card && Array.isArray(card.keywords) && card.keywords.includes(keyword);
}

export function bossKeywords(card) {
  if (!card || !Array.isArray(card.keywords)) return [];
  return card.keywords.filter((id) => KEYWORDS[id]);
}

export function battlecryText(card) {
  if (!card?.battlecry) return '';
  const { effect, amount = 0 } = card.battlecry;
  switch (effect) {
    case 'might':
      return `Battlecry: Gain ${amount} Might.`;
    case 'damage':
      return `Battlecry: Deal ${amount} damage to the enemy active boss.`;
    case 'heal':
      return `Battlecry: Heal your active boss ${amount} HP.`;
    case 'draw':
      return `Battlecry: Draw ${amount} card${amount === 1 ? '' : 's'}.`;
    default:
      return '';
  }
}

export function keywordTextList(card) {
  if (!card || !Array.isArray(card.keywords)) return [];
  const lines = [];
  for (const id of card.keywords) {
    if (id === 'battlecry') {
      const text = battlecryText(card);
      if (text) lines.push(text);
    } else if (KEYWORDS[id]) {
      lines.push(`${KEYWORDS[id].name}: ${KEYWORDS[id].description}`);
    }
  }
  return lines;
}
