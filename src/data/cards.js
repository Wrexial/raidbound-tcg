// ---------------------------------------------------------------------------
// Raidbound TCG — card database
// ---------------------------------------------------------------------------

/**
 * Elemental cycle (each type is strong against the next, weak to the previous):
 *   fire > frost > nature > shadow > arcane > fel > fire
 * Strong attacks deal double damage.
 */
export const TYPES = {
  fire: {
    name: 'Fire',
    strong: 'frost',
    weak: 'fel',
    color: '#ff7b45',
    color2: '#b52a12',
    glow: 'rgba(255, 123, 69, 0.55)',
  },
  frost: {
    name: 'Frost',
    strong: 'nature',
    weak: 'fire',
    color: '#7cd9ff',
    color2: '#1f5f9e',
    glow: 'rgba(124, 217, 255, 0.55)',
  },
  nature: {
    name: 'Nature',
    strong: 'shadow',
    weak: 'frost',
    color: '#86e06a',
    color2: '#1f6b3a',
    glow: 'rgba(134, 224, 106, 0.5)',
  },
  shadow: {
    name: 'Shadow',
    strong: 'arcane',
    weak: 'nature',
    color: '#b48aff',
    color2: '#3d2277',
    glow: 'rgba(180, 138, 255, 0.55)',
  },
  arcane: {
    name: 'Arcane',
    strong: 'fel',
    weak: 'shadow',
    color: '#ff8fe1',
    color2: '#7a2072',
    glow: 'rgba(255, 143, 225, 0.55)',
  },
  fel: {
    name: 'Fel',
    strong: 'fire',
    weak: 'arcane',
    color: '#b8f542',
    color2: '#3f6b0a',
    glow: 'rgba(184, 245, 66, 0.5)',
  },
};

export const TYPE_ORDER = ['fire', 'frost', 'nature', 'shadow', 'arcane', 'fel'];

// ---------------------------------------------------------------------------
// Card rarities (used for packs and collection display)
// ---------------------------------------------------------------------------

export const RARITIES = {
  common: {
    name: 'Common',
    color: '#9fb0c9',
    glow: 'rgba(159, 176, 201, 0.55)',
    rank: 0,
  },
  rare: {
    name: 'Rare',
    color: '#5aa9ff',
    glow: 'rgba(90, 169, 255, 0.6)',
    rank: 1,
  },
  epic: {
    name: 'Epic',
    color: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.65)',
    rank: 2,
  },
  legendary: {
    name: 'Legendary',
    color: '#ffb84d',
    glow: 'rgba(255, 184, 77, 0.7)',
    rank: 3,
  },
};

export const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];

// ---------------------------------------------------------------------------
// Bosses (30)
// ---------------------------------------------------------------------------

const BOSSES = [
  // ------------------------------- FIRE ------------------------------------
  {
    id: 'ragnaros',
    kind: 'boss',
    rarity: 'epic',
    name: 'Ragnaros',
    title: 'The Firelord',
    raid: 'Molten Core',
    type: 'fire',
    hp: 120,
    emblem: 'flame',
    attacks: [
      { name: 'Sulfuras Smash', cost: 1, damage: 30 },
      { name: 'Wrath of Ragnaros', cost: 2, damage: 60 },
    ],
    flavor: 'By fire be purged!',
  },
  {
    id: 'deathwing',
    kind: 'boss',
    rarity: 'legendary',
    name: 'Deathwing',
    title: 'The Worldbreaker',
    raid: 'Dragon Soul',
    type: 'fire',
    hp: 140,
    emblem: 'dragon',
    attacks: [
      { name: 'Elementium Claw', cost: 1, damage: 25 },
      { name: 'Cataclysm', cost: 3, damage: 85 },
    ],
    flavor: 'The end of all things.',
  },
  {
    id: 'fyrakk',
    kind: 'boss',
    rarity: 'common',
    name: 'Fyrakk',
    title: 'The Blazing',
    raid: 'Amirdrassil',
    type: 'fire',
    hp: 110,
    emblem: 'flame',
    attacks: [
      { name: 'Shadowflame Rend', cost: 1, damage: 30 },
      { name: 'Incinerate', cost: 2, damage: 55 },
    ],
    flavor: 'The flame burns eternal.',
  },
  {
    id: 'nefarian',
    kind: 'boss',
    rarity: 'rare',
    name: 'Nefarian',
    title: 'Lord of Blackrock',
    raid: 'Blackwing Lair',
    type: 'fire',
    hp: 110,
    emblem: 'dragon',
    attacks: [
      { name: 'Shadowflame Breath', cost: 1, damage: 25 },
      { name: 'Dragonflight', cost: 2, damage: 55 },
    ],
    flavor: 'Let the games begin!',
  },
  {
    id: 'onyxia',
    kind: 'boss',
    rarity: 'common',
    name: 'Onyxia',
    title: 'The Broodmother',
    raid: "Onyxia's Lair",
    type: 'fire',
    hp: 110,
    emblem: 'dragon',
    attacks: [
      { name: 'Tail Swipe', cost: 1, damage: 25 },
      { name: 'Deep Breath', cost: 3, damage: 70 },
    ],
    flavor: 'You dare challenge the brood?',
  },

  // ------------------------------- FROST -----------------------------------
  {
    id: 'lich-king',
    kind: 'boss',
    rarity: 'legendary',
    name: 'The Lich King',
    title: 'Lord of the Scourge',
    raid: 'Icecrown Citadel',
    type: 'frost',
    hp: 140,
    emblem: 'crown',
    attacks: [
      { name: 'Frostmourne', cost: 1, damage: 30 },
      { name: 'Remorseless Winter', cost: 3, damage: 80 },
    ],
    flavor: 'Frostmourne hungers.',
  },
  {
    id: 'kelthuzad',
    kind: 'boss',
    rarity: 'epic',
    name: "Kel'Thuzad",
    title: 'Archlich of Naxxramas',
    raid: 'Naxxramas',
    type: 'frost',
    hp: 110,
    emblem: 'skull',
    attacks: [
      { name: 'Frostbolt', cost: 1, damage: 25 },
      { name: 'Frost Blast', cost: 2, damage: 50 },
    ],
    flavor: 'The cold embraces all.',
  },
  {
    id: 'sindragosa',
    kind: 'boss',
    rarity: 'common',
    name: 'Sindragosa',
    title: 'The Frost Queen',
    raid: 'Icecrown Citadel',
    type: 'frost',
    hp: 110,
    emblem: 'dragon',
    attacks: [
      { name: 'Icy Grip', cost: 1, damage: 20 },
      { name: 'Frost Breath', cost: 2, damage: 55 },
    ],
    flavor: 'Suffer, mortals.',
  },
  {
    id: 'helya',
    kind: 'boss',
    rarity: 'rare',
    name: 'Helya',
    title: 'Ruler of Helheim',
    raid: 'Trial of Valor',
    type: 'frost',
    hp: 120,
    emblem: 'trident',
    attacks: [
      { name: 'Tentacle Slam', cost: 1, damage: 25 },
      { name: "Helheim's Grasp", cost: 2, damage: 55 },
    ],
    flavor: 'None escape the depths.',
  },
  {
    id: 'sapphiron',
    kind: 'boss',
    rarity: 'common',
    name: 'Sapphiron',
    title: 'The Frost Wyrm',
    raid: 'Naxxramas',
    type: 'frost',
    hp: 100,
    emblem: 'dragon',
    attacks: [
      { name: 'Frost Aura', cost: 1, damage: 25 },
      { name: 'Frost Breath', cost: 2, damage: 50 },
    ],
    flavor: 'The cold claims all.',
  },

  // ------------------------------- NATURE ----------------------------------
  {
    id: 'ghuun',
    kind: 'boss',
    rarity: 'epic',
    name: "G'huun",
    title: 'The Blood God',
    raid: 'Uldir',
    type: 'nature',
    hp: 130,
    emblem: 'blood',
    attacks: [
      { name: 'Rotting Spores', cost: 1, damage: 25 },
      { name: 'Blood Plague', cost: 2, damage: 60 },
    ],
    flavor: "G'huun hungers.",
  },
  {
    id: 'raszageth',
    kind: 'boss',
    rarity: 'rare',
    name: 'Raszageth',
    title: 'The Storm-Eater',
    raid: 'Vault of the Incarnates',
    type: 'nature',
    hp: 110,
    emblem: 'storm',
    attacks: [
      { name: 'Static Storm', cost: 1, damage: 25 },
      { name: 'Lightning Breath', cost: 3, damage: 75 },
    ],
    flavor: 'The skies bow before me!',
  },
  {
    id: 'ansurek',
    kind: 'boss',
    rarity: 'rare',
    name: 'Queen Ansurek',
    title: 'The Nerubian Sovereign',
    raid: 'Nerub-ar Palace',
    type: 'nature',
    hp: 120,
    emblem: 'spider',
    attacks: [
      { name: 'Venomous Strike', cost: 1, damage: 25 },
      { name: 'Web of Shadows', cost: 2, damage: 55 },
    ],
    flavor: 'The web tightens.',
  },
  {
    id: 'cenarius',
    kind: 'boss',
    rarity: 'common',
    name: 'Cenarius',
    title: 'Lord of the Forest',
    raid: 'Emerald Nightmare',
    type: 'nature',
    hp: 100,
    emblem: 'leaf',
    attacks: [
      { name: 'Thorns', cost: 1, damage: 20 },
      { name: "Nature's Wrath", cost: 2, damage: 55 },
    ],
    flavor: 'The forest remembers.',
  },
  {
    id: 'hakkar',
    kind: 'boss',
    rarity: 'common',
    name: 'Hakkar',
    title: 'The Soulflayer',
    raid: "Zul'Gurub",
    type: 'nature',
    hp: 120,
    emblem: 'blood',
    attacks: [
      { name: 'Blood Siphon', cost: 1, damage: 30 },
      { name: 'Corrupted Blood', cost: 3, damage: 70 },
    ],
    flavor: 'Your blood is mine.',
  },

  // ------------------------------- SHADOW ----------------------------------
  {
    id: 'cthun',
    kind: 'boss',
    rarity: 'legendary',
    name: "C'Thun",
    title: 'The Old God',
    raid: "Ahn'Qiraj",
    type: 'shadow',
    hp: 120,
    emblem: 'eye',
    attacks: [
      { name: 'Eye Beam', cost: 1, damage: 30 },
      { name: 'Devouring Tendrils', cost: 3, damage: 80 },
    ],
    flavor: 'Your heart will explode.',
  },
  {
    id: 'yogg-saron',
    kind: 'boss',
    rarity: 'rare',
    name: 'Yogg-Saron',
    title: 'Beast with a Thousand Maws',
    raid: 'Ulduar',
    type: 'shadow',
    hp: 120,
    emblem: 'tentacle',
    attacks: [
      { name: 'Psychosis', cost: 1, damage: 25 },
      { name: 'Lunatic Gaze', cost: 2, damage: 60 },
    ],
    flavor: 'The end is coming.',
  },
  {
    id: 'nzoth',
    kind: 'boss',
    rarity: 'epic',
    name: "N'Zoth",
    title: 'The Corruptor',
    raid: "Ny'alotha",
    type: 'shadow',
    hp: 130,
    emblem: 'void',
    attacks: [
      { name: 'Whisper of the Void', cost: 1, damage: 25 },
      { name: 'Oblivion', cost: 3, damage: 85 },
    ],
    flavor: 'All paths lead to the Black Empire.',
  },
  {
    id: 'garrosh',
    kind: 'boss',
    rarity: 'rare',
    name: 'Garrosh Hellscream',
    title: 'Warchief of the True Horde',
    raid: 'Siege of Orgrimmar',
    type: 'shadow',
    hp: 110,
    emblem: 'axe',
    attacks: [
      { name: 'Gorehowl', cost: 1, damage: 30 },
      { name: "Y'Shaarj's Rage", cost: 2, damage: 60 },
    ],
    flavor: 'The Horde is mine!',
  },
  {
    id: 'denathrius',
    kind: 'boss',
    rarity: 'common',
    name: 'Sire Denathrius',
    title: 'Lord of Revendreth',
    raid: 'Castle Nathria',
    type: 'shadow',
    hp: 110,
    emblem: 'chalice',
    attacks: [
      { name: "Remornia's Lash", cost: 1, damage: 30 },
      { name: 'Crimson Chorus', cost: 2, damage: 55 },
    ],
    flavor: 'Drink deeply, my children.',
  },

  // ------------------------------- ARCANE ----------------------------------
  {
    id: 'argus',
    kind: 'boss',
    rarity: 'legendary',
    name: 'Argus the Unmaker',
    title: 'The World-Soul Titan',
    raid: 'Antorus',
    type: 'arcane',
    hp: 130,
    emblem: 'star',
    attacks: [
      { name: 'Cosmic Cleave', cost: 1, damage: 25 },
      { name: 'The Unmaking', cost: 3, damage: 85 },
    ],
    flavor: 'All worlds end.',
  },
  {
    id: 'algalon',
    kind: 'boss',
    rarity: 'common',
    name: 'Algalon the Observer',
    title: "The Titan's Herald",
    raid: 'Ulduar',
    type: 'arcane',
    hp: 110,
    emblem: 'star',
    attacks: [
      { name: 'Starfall', cost: 1, damage: 25 },
      { name: 'Big Bang', cost: 2, damage: 60 },
    ],
    flavor: 'I have seen worlds burn.',
  },
  {
    id: 'jailer',
    kind: 'boss',
    rarity: 'epic',
    name: 'The Jailer',
    title: 'Zovaal, the Banished One',
    raid: 'Sepulcher of the First Ones',
    type: 'arcane',
    hp: 130,
    emblem: 'rune',
    attacks: [
      { name: 'Domination', cost: 1, damage: 25 },
      { name: 'Unmake Reality', cost: 3, damage: 80 },
    ],
    flavor: 'All shall serve.',
  },
  {
    id: 'malygos',
    kind: 'boss',
    rarity: 'rare',
    name: 'Malygos',
    title: 'The Spellweaver',
    raid: 'Eye of Eternity',
    type: 'arcane',
    hp: 100,
    emblem: 'dragon',
    attacks: [
      { name: 'Arcane Breath', cost: 1, damage: 25 },
      { name: 'Surge of Power', cost: 2, damage: 55 },
    ],
    flavor: 'Magic is mine to command.',
  },
  {
    id: 'kaelthas',
    kind: 'boss',
    rarity: 'rare',
    name: "Kael'thas Sunstrider",
    title: 'The Sun King',
    raid: 'Tempest Keep',
    type: 'arcane',
    hp: 110,
    emblem: 'sun',
    attacks: [
      { name: 'Arcane Barrage', cost: 1, damage: 25 },
      { name: 'Pyroblast', cost: 2, damage: 60 },
    ],
    flavor: 'The sun has set on you.',
  },

  // --------------------------------- FEL -----------------------------------
  {
    id: 'illidan',
    kind: 'boss',
    rarity: 'legendary',
    name: 'Illidan Stormrage',
    title: 'The Betrayer',
    raid: 'Black Temple',
    type: 'fel',
    hp: 120,
    emblem: 'glaive',
    attacks: [
      { name: 'Warglaive Slash', cost: 1, damage: 30 },
      { name: 'Metamorphosis', cost: 2, damage: 60 },
    ],
    flavor: 'You are not prepared!',
  },
  {
    id: 'kiljaeden',
    kind: 'boss',
    rarity: 'epic',
    name: "Kil'jaeden",
    title: 'The Deceiver',
    raid: 'Sunwell Plateau',
    type: 'fel',
    hp: 130,
    emblem: 'demon',
    attacks: [
      { name: 'Fel Fireball', cost: 1, damage: 30 },
      { name: 'Darkness of a Thousand Souls', cost: 3, damage: 85 },
    ],
    flavor: 'All will serve the Legion.',
  },
  {
    id: 'archimonde',
    kind: 'boss',
    rarity: 'rare',
    name: 'Archimonde',
    title: 'The Defiler',
    raid: 'Hellfire Citadel',
    type: 'fel',
    hp: 120,
    emblem: 'demon',
    attacks: [
      { name: 'Rain of Chaos', cost: 1, damage: 25 },
      { name: 'Doomfire', cost: 2, damage: 60 },
    ],
    flavor: 'Let the skies burn.',
  },
  {
    id: 'guldan',
    kind: 'boss',
    rarity: 'rare',
    name: "Gul'dan",
    title: 'Betrayer of the Horde',
    raid: 'The Nighthold',
    type: 'fel',
    hp: 110,
    emblem: 'skull',
    attacks: [
      { name: 'Fel Bomb', cost: 1, damage: 30 },
      { name: 'Chaos Bolt', cost: 2, damage: 55 },
    ],
    flavor: 'Power is the only truth.',
  },
  {
    id: 'mannoroth',
    kind: 'boss',
    rarity: 'common',
    name: 'Mannoroth',
    title: 'The Flayer',
    raid: 'Hellfire Citadel',
    type: 'fel',
    hp: 110,
    emblem: 'demon',
    attacks: [
      { name: 'Fel Cleave', cost: 1, damage: 30 },
      { name: 'Howl of the Legion', cost: 2, damage: 55 },
    ],
    flavor: 'My blood burns with rage.',
  },

  // ---------------------------- MORE FIRE ----------------------------------
  {
    id: 'baron-geddon',
    kind: 'boss',
    name: 'Baron Geddon',
    title: 'The Living Bomb',
    raid: 'Molten Core',
    type: 'fire',
    rarity: 'epic',
    hp: 120,
    emblem: 'flame',
    attacks: [
      { name: 'Sunder', cost: 1, damage: 30 },
      { name: 'Living Bomb', cost: 2, damage: 60 },
    ],
    flavor: 'Your mana betrays you.',
  },
  {
    id: 'alysrazor',
    kind: 'boss',
    name: 'Alysrazor',
    title: 'The Firebird',
    raid: 'Firelands',
    type: 'fire',
    rarity: 'rare',
    hp: 110,
    emblem: 'flame',
    attacks: [
      { name: 'Blazing Claw', cost: 1, damage: 25 },
      { name: 'Firestorm', cost: 2, damage: 55 },
    ],
    flavor: 'The sky burns at her wings.',
  },

  // ---------------------------- MORE FROST ---------------------------------
  {
    id: 'hodir',
    kind: 'boss',
    name: 'Hodir',
    title: 'Keeper of Winter',
    raid: 'Ulduar',
    type: 'frost',
    rarity: 'common',
    hp: 100,
    emblem: 'rune',
    attacks: [
      { name: 'Frozen Blows', cost: 1, damage: 25 },
      { name: 'Flash Freeze', cost: 2, damage: 50 },
    ],
    flavor: "Winter's grip is absolute.",
  },
  {
    id: 'anubarak',
    kind: 'boss',
    name: "Anub'arak",
    title: 'The Traitor King',
    raid: 'Trial of the Crusader',
    type: 'frost',
    rarity: 'rare',
    hp: 110,
    emblem: 'spider',
    attacks: [
      { name: 'Leeching Swarm', cost: 1, damage: 25 },
      { name: 'Freezing Slash', cost: 2, damage: 55 },
    ],
    flavor: 'The nerubian king rises again.',
  },

  // --------------------------- MORE NATURE ---------------------------------
  {
    id: 'alakir',
    kind: 'boss',
    name: "Al'Akir",
    title: 'The Windlord',
    raid: 'Throne of the Four Winds',
    type: 'nature',
    rarity: 'legendary',
    hp: 130,
    emblem: 'storm',
    attacks: [
      { name: 'Wind Shear', cost: 1, damage: 30 },
      { name: 'Thunderstorm', cost: 3, damage: 80 },
    ],
    flavor: 'The winds obey my command.',
  },
  {
    id: 'freya',
    kind: 'boss',
    name: 'Freya',
    title: 'Keeper of Life',
    raid: 'Ulduar',
    type: 'nature',
    rarity: 'common',
    hp: 100,
    emblem: 'leaf',
    attacks: [
      { name: 'Thorn Lash', cost: 1, damage: 25 },
      { name: 'Iron Roots', cost: 2, damage: 50 },
    ],
    flavor: 'Life finds a way.',
  },

  // --------------------------- MORE SHADOW ---------------------------------
  {
    id: 'sylvanas',
    kind: 'boss',
    name: 'Sylvanas Windrunner',
    title: 'The Banshee Queen',
    raid: 'Sanctum of Domination',
    type: 'shadow',
    rarity: 'legendary',
    hp: 130,
    emblem: 'arrow',
    attacks: [
      { name: 'Wailing Arrow', cost: 1, damage: 30 },
      { name: 'Domination Arrow', cost: 2, damage: 60 },
    ],
    flavor: 'The Dark Lady watches.',
  },
  {
    id: 'xavius',
    kind: 'boss',
    name: 'Xavius',
    title: 'The Nightmare Lord',
    raid: 'Emerald Nightmare',
    type: 'shadow',
    rarity: 'epic',
    hp: 120,
    emblem: 'void',
    attacks: [
      { name: 'Nightmare Slash', cost: 1, damage: 25 },
      { name: 'Corruption', cost: 2, damage: 60 },
    ],
    flavor: 'The Nightmare never ends.',
  },

  // --------------------------- MORE ARCANE ---------------------------------
  {
    id: 'kalecgos',
    kind: 'boss',
    name: 'Kalecgos',
    title: 'The Azure Aspect',
    raid: 'Sunwell Plateau',
    type: 'arcane',
    rarity: 'epic',
    hp: 120,
    emblem: 'dragon',
    attacks: [
      { name: 'Arcane Pulse', cost: 1, damage: 25 },
      { name: 'Spellfrost Breath', cost: 2, damage: 60 },
    ],
    flavor: "The Sunwell's power is mine to guard.",
  },
  {
    id: 'malchezaar',
    kind: 'boss',
    name: 'Prince Malchezaar',
    title: 'Lord of Karazhan',
    raid: 'Karazhan',
    type: 'arcane',
    rarity: 'rare',
    hp: 110,
    emblem: 'star',
    attacks: [
      { name: 'Axe Toss', cost: 1, damage: 30 },
      { name: 'Infernal Strike', cost: 2, damage: 55 },
    ],
    flavor: 'All realities, all dimensions — mine.',
  },

  // ----------------------------- MORE FEL ----------------------------------
  {
    id: 'magtheridon',
    kind: 'boss',
    name: 'Magtheridon',
    title: 'The Pit Lord',
    raid: "Magtheridon's Lair",
    type: 'fel',
    rarity: 'rare',
    hp: 120,
    emblem: 'demon',
    attacks: [
      { name: 'Tainted Claw', cost: 1, damage: 30 },
      { name: 'Blast Nova', cost: 2, damage: 55 },
    ],
    flavor: 'The pit lord breaks free.',
  },
  {
    id: 'tichondrius',
    kind: 'boss',
    name: 'Tichondrius',
    title: 'The Darkener',
    raid: 'Battle for Mount Hyjal',
    type: 'fel',
    rarity: 'common',
    hp: 100,
    emblem: 'demon',
    attacks: [
      { name: 'Dread Blade', cost: 1, damage: 25 },
      { name: 'Vampiric Aura', cost: 2, damage: 50 },
    ],
    flavor: 'Your blood belongs to the Legion.',
  },
];

// ---------------------------------------------------------------------------
// Spells (8)
// ---------------------------------------------------------------------------

const SPELLS = [
  {
    id: 'potion',
    kind: 'spell',
    rarity: 'common',
    name: 'Healing Potion',
    type: 'spell',
    effect: 'heal',
    amount: 40,
    targeting: 'own',
    text: 'Restore 40 HP to one of your bosses.',
    flavor: 'A swig of liquid life.',
  },
  {
    id: 'intellect',
    kind: 'spell',
    rarity: 'common',
    name: 'Arcane Intellect',
    type: 'spell',
    effect: 'draw',
    amount: 2,
    targeting: null,
    text: 'Draw 2 cards.',
    flavor: 'Knowledge is power.',
  },
  {
    id: 'shadowbolt',
    kind: 'spell',
    rarity: 'rare',
    name: 'Shadow Bolt',
    type: 'spell',
    effect: 'damage',
    amount: 20,
    targeting: 'enemy',
    text: "Deal 20 damage to one of your opponent's bosses. (Ignores type.)",
    flavor: 'A lance of pure void.',
  },
  {
    id: 'bloodlust',
    kind: 'spell',
    rarity: 'common',
    name: 'Bloodlust',
    type: 'spell',
    effect: 'buff',
    amount: 20,
    targeting: null,
    text: 'Your next attack this turn deals +20 damage.',
    flavor: 'For the Horde!',
  },
  {
    id: 'shadowstep',
    kind: 'spell',
    rarity: 'rare',
    name: 'Shadowstep',
    type: 'spell',
    effect: 'switch',
    targeting: 'ownBench',
    text: 'Switch your active boss with a benched boss. (No retreat cost.)',
    flavor: 'Now you see me.',
  },
  {
    id: 'innervate',
    kind: 'spell',
    name: 'Innervate',
    rarity: 'rare',
    type: 'spell',
    effect: 'charge',
    amount: 2,
    targeting: 'own',
    text: 'Attach 2 Might to one of your bosses.',
    flavor: 'The druids answer the call.',
  },
  {
    id: 'frostnova',
    kind: 'spell',
    name: 'Frost Nova',
    rarity: 'rare',
    type: 'spell',
    effect: 'sweep',
    amount: 10,
    targeting: null,
    text: "Deal 10 damage to all of your opponent's bosses.",
    flavor: 'A shard of ice for every foe.',
  },
  {
    id: 'prayer',
    kind: 'spell',
    name: 'Prayer of Healing',
    rarity: 'common',
    type: 'spell',
    effect: 'healAll',
    amount: 25,
    targeting: null,
    text: 'Restore 25 HP to all of your bosses.',
    flavor: 'The Light mends every wound.',
  },
];

// ---------------------------------------------------------------------------
// Lookup
// ---------------------------------------------------------------------------

const ALL = [...BOSSES, ...SPELLS];
export const CARDS = Object.fromEntries(ALL.map((c) => [c.id, c]));
export const BOSS_LIST = BOSSES;
export const SPELL_LIST = SPELLS;
export const BOSS_IDS = BOSSES.map((c) => c.id);
export const SPELL_IDS = SPELLS.map((c) => c.id);

/** Card ids grouped by kind and rarity, e.g. BOSS_POOLS.epic -> ['ragnaros', ...]. */
export const BOSS_POOLS = Object.fromEntries(
  RARITY_ORDER.map((r) => [r, BOSSES.filter((b) => b.rarity === r).map((b) => b.id)]),
);

export const SPELL_POOLS = Object.fromEntries(
  RARITY_ORDER.map((r) => [r, SPELLS.filter((sp) => sp.rarity === r).map((sp) => sp.id)]),
);

export function getCard(id) {
  const card = CARDS[id];
  if (!card) throw new Error(`Unknown card: ${id}`);
  return card;
}

export function isBoss(cardOrId) {
  const card = typeof cardOrId === 'string' ? getCard(cardOrId) : cardOrId;
  return card.kind === 'boss';
}

/** Type that is strong against the given type. */
export function weakTo(type) {
  return TYPES[type].weak;
}

/** Type the given type is strong against. */
export function strongAgainst(type) {
  return TYPES[type].strong;
}
