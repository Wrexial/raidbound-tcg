// ---------------------------------------------------------------------------
// Raidbound TCG — Boss signature passives (beyond shared keywords)
// Hand-picked iconic bosses get one unique passive each.
// ---------------------------------------------------------------------------

export const PASSIVES = {
  ferocious: {
    id: 'ferocious',
    name: 'Ferocious',
    glyph: '✹',
    amount: 5,
    description: "This boss's attacks deal +5 damage.",
  },
  thorns: {
    id: 'thorns',
    name: 'Thorns',
    glyph: '✸',
    amount: 10,
    description: 'When attacked and it survives, deal 10 damage to the attacker.',
  },
  undying: {
    id: 'undying',
    name: 'Undying',
    glyph: '♾',
    amount: 10,
    description: 'The first time this boss would be defeated, it survives with 10 HP instead.',
  },
  spellPower: {
    id: 'spellPower',
    name: 'Spell Power',
    glyph: '✦',
    amount: 10,
    description: 'While this boss is active, your damaging spells deal +10 damage.',
  },
  giantSlayer: {
    id: 'giantSlayer',
    name: 'Giant Slayer',
    glyph: '⚔',
    amount: 10,
    description: 'This boss deals +10 damage when attacking a boss with more max HP.',
  },
};

export function passiveOf(card) {
  return card?.passive && PASSIVES[card.passive] ? PASSIVES[card.passive] : null;
}

export function hasPassive(card, id) {
  return card?.passive === id && !!PASSIVES[id];
}

export const PASSIVE_IDS = Object.keys(PASSIVES);
