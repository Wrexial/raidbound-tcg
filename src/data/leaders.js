// ---------------------------------------------------------------------------
// Raidbound TCG — Raid Leaders (commanders with a once-per-game power)
// One leader per type; each deck (and Arena draft deck) picks its own leader. Every leader power is
// usable once per game during your turn, costs nothing, and is optional.
// ---------------------------------------------------------------------------

export const LEADERS = [
  {
    id: 'ragnaros',
    name: 'Ragnaros',
    title: 'The Firelord',
    type: 'fire',
    power: {
      name: 'Molten Blast',
      effect: 'damage',
      amount: 10,
      text: 'Deal 10 damage to the enemy active boss.',
    },
  },
  {
    id: 'jaina',
    name: 'Jaina Proudmoore',
    title: 'Archmage of Dalaran',
    type: 'frost',
    power: {
      name: 'Frostbolt',
      effect: 'damage',
      amount: 8,
      text: 'Deal 8 damage to the enemy active boss.',
    },
  },
  {
    id: 'malfurion',
    name: 'Malfurion Stormrage',
    title: 'Archdruid',
    type: 'nature',
    power: {
      name: 'Rejuvenation',
      effect: 'heal',
      amount: 15,
      text: 'Heal your active boss 15 HP.',
    },
  },
  {
    id: 'sylvanas',
    name: 'Sylvanas Windrunner',
    title: 'Banshee Queen',
    type: 'shadow',
    power: {
      name: 'Life Drain',
      effect: 'drain',
      amount: 8,
      text: 'Deal 8 damage to the enemy active boss and heal your active boss 8 HP.',
    },
  },
  {
    id: 'medivh',
    name: 'Medivh',
    title: 'The Last Guardian',
    type: 'arcane',
    power: {
      name: 'Arcane Insight',
      effect: 'draw',
      amount: 1,
      text: 'Draw 1 card.',
    },
  },
  {
    id: 'illidan',
    name: 'Illidan Stormrage',
    title: 'The Betrayer',
    type: 'fel',
    power: {
      name: 'Fel Barrage',
      effect: 'sweep',
      amount: 4,
      text: "Deal 4 damage to all of the opponent's bosses.",
    },
  },
  {
    id: 'anduin',
    name: 'Anduin Wrynn',
    title: 'High King',
    type: 'holy',
    power: {
      name: 'Power Word: Fortitude',
      effect: 'might',
      amount: 1,
      text: 'Attach 1 Might to your active boss.',
    },
  },
  {
    id: 'garrosh',
    name: 'Garrosh Hellscream',
    title: 'Warchief',
    type: 'physical',
    power: {
      name: 'Intimidate',
      effect: 'intimidate',
      amount: 1,
      text: 'Remove up to 1 Might from the enemy active boss.',
    },
  },
];

export const DEFAULT_LEADER_ID = 'ragnaros';

export const LEADER_BY_ID = Object.fromEntries(LEADERS.map((l) => [l.id, l]));

export function normalizeLeaderId(id) {
  return LEADER_BY_ID[id] ? id : DEFAULT_LEADER_ID;
}

export function getLeader(id) {
  return LEADER_BY_ID[id] || LEADER_BY_ID[DEFAULT_LEADER_ID];
}
