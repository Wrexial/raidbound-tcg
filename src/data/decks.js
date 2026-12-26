// ---------------------------------------------------------------------------
// Preset decks — each is 6 bosses + 5 spells (11 draw cards) + 1 terrain card.
// A 5-card opening hand is guaranteed to contain a boss because a deck only
// holds 5 spells (and the opening hand mulligans if needed anyway).
//
// All 30 bosses in the base set appear in exactly one deck.
// ---------------------------------------------------------------------------

export const DECKS = [
  {
    id: 'eclipse',
    leaderId: 'sylvanas',
    name: 'Ashen Eclipse',
    tagline: 'Worldbreakers, void sovereigns and cosmic heralds.',
    accent: 'shadow',
    bosses: ['deathwing', 'sapphiron', 'ansurek', 'denathrius', 'algalon', 'kiljaeden'],
    spells: ['potion', 'potion', 'shadowbolt', 'intellect', 'bloodlust'],
    terrain: 'nyalotha',
  },
  {
    id: 'tempest',
    leaderId: 'ragnaros',
    name: 'Elemental Tempest',
    tagline: 'A firelord, a frost queen and things from beyond.',
    accent: 'fire',
    bosses: ['ragnaros', 'sindragosa', 'raszageth', 'nzoth', 'malygos', 'illidan'],
    spells: ['potion', 'potion', 'bloodlust', 'shadowbolt', 'shadowstep'],
    terrain: 'molten-core',
  },
  {
    id: 'whispers',
    leaderId: 'illidan',
    name: 'Whispers Below',
    tagline: 'Black dragons, old gods and burning ambition.',
    accent: 'fel',
    bosses: ['onyxia', 'kelthuzad', 'ghuun', 'cthun', 'kaelthas', 'archimonde'],
    spells: ['potion', 'potion', 'shadowbolt', 'shadowbolt', 'intellect'],
    terrain: 'black-temple',
  },
  {
    id: 'nightmare',
    leaderId: 'malfurion',
    name: 'Endless Nightmare',
    tagline: 'Blood gods, mad titans and the chains of the Maw.',
    accent: 'nature',
    bosses: ['fyrakk', 'helya', 'hakkar', 'yogg-saron', 'jailer', 'guldan'],
    spells: ['potion', 'potion', 'bloodlust', 'shadowbolt', 'intellect'],
    terrain: 'emerald-nightmare',
  },
  {
    id: 'titans',
    leaderId: 'medivh',
    name: "Titans' Fall",
    tagline: 'Frozen kings, wild gods and the unmaking of worlds.',
    accent: 'arcane',
    bosses: ['nefarian', 'lich-king', 'cenarius', 'garrosh', 'argus', 'mannoroth'],
    spells: ['potion', 'potion', 'intellect', 'bloodlust', 'shadowstep'],
    terrain: 'ulduar',
  },
];

export function getDeck(id) {
  const deck = DECKS.find((d) => d.id === id);
  if (!deck) throw new Error(`Unknown deck: ${id}`);
  return deck;
}

/** Expand a preset deck into a flat list of card ids. */
export function deckList(deck) {
  return [...deck.bosses, ...deck.spells];
}
