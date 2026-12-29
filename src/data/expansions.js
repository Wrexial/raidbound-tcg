// ---------------------------------------------------------------------------
// Raidbound TCG — WoW expansion metadata & expansion pack pools
// ---------------------------------------------------------------------------

import { BOSS_LIST, RARITY_ORDER } from './cards.js';

export const EXPANSIONS = [
  {
    id: 'classic',
    name: 'Classic',
    short: 'Classic',
    packEmblem: 'flame',
    packFrom: '#3a2868',
    packTo: '#1c1238',
    packAccent: '#e9c877',
    packGlow: 'rgba(233, 200, 119, 0.38)',
  },
  {
    id: 'tbc',
    name: 'The Burning Crusade',
    short: 'TBC',
    packEmblem: 'eye',
    packFrom: '#4a1d5e',
    packTo: '#220b2e',
    packAccent: '#ff9cf0',
    packGlow: 'rgba(255, 156, 240, 0.35)',
  },
  {
    id: 'wotlk',
    name: 'Wrath of the Lich King',
    short: 'Wrath',
    packEmblem: 'snowflake',
    packFrom: '#1d4d6e',
    packTo: '#0a1a28',
    packAccent: '#9fe6ff',
    packGlow: 'rgba(159, 230, 255, 0.35)',
  },
  {
    id: 'cata',
    name: 'Cataclysm',
    short: 'Cata',
    packEmblem: 'dragon',
    packFrom: '#6b2a12',
    packTo: '#2a0e06',
    packAccent: '#ffb066',
    packGlow: 'rgba(255, 176, 102, 0.38)',
  },
  {
    id: 'mop',
    name: 'Mists of Pandaria',
    short: 'MoP',
    packEmblem: 'leaf',
    packFrom: '#1f5a4a',
    packTo: '#0a221d',
    packAccent: '#9ff0cf',
    packGlow: 'rgba(159, 240, 207, 0.35)',
  },
  {
    id: 'wod',
    name: 'Warlords of Draenor',
    short: 'WoD',
    packEmblem: 'axe',
    packFrom: '#4a2f1a',
    packTo: '#1d1008',
    packAccent: '#e0b07a',
    packGlow: 'rgba(224, 176, 122, 0.35)',
  },
  {
    id: 'legion',
    name: 'Legion',
    short: 'Legion',
    packEmblem: 'demon',
    packFrom: '#24501f',
    packTo: '#0d220a',
    packAccent: '#8cf07c',
    packGlow: 'rgba(140, 240, 124, 0.35)',
  },
  {
    id: 'bfa',
    name: 'Battle for Azeroth',
    short: 'BFA',
    packEmblem: 'tentacle',
    packFrom: '#1a3a5a',
    packTo: '#081626',
    packAccent: '#7fc6ff',
    packGlow: 'rgba(127, 198, 255, 0.35)',
  },
  {
    id: 'sl',
    name: 'Shadowlands',
    short: 'SL',
    packEmblem: 'rune',
    packFrom: '#2a2a3a',
    packTo: '#111118',
    packAccent: '#c9b6ff',
    packGlow: 'rgba(201, 182, 255, 0.35)',
  },
  {
    id: 'df',
    name: 'Dragonflight',
    short: 'DF',
    packEmblem: 'star',
    packFrom: '#6a4a12',
    packTo: '#2a1c05',
    packAccent: '#ffd67a',
    packGlow: 'rgba(255, 214, 122, 0.38)',
  },
  {
    id: 'tww',
    name: 'The War Within',
    short: 'TWW',
    packEmblem: 'spider',
    packFrom: '#283a52',
    packTo: '#0f1824',
    packAccent: '#a5d6e8',
    packGlow: 'rgba(165, 214, 232, 0.35)',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    short: 'Midnight',
    packEmblem: 'void',
    packFrom: '#3a1450',
    packTo: '#15061f',
    packAccent: '#d08cff',
    packGlow: 'rgba(208, 140, 255, 0.35)',
  },
];

export const EXPANSION_BY_ID = Object.fromEntries(EXPANSIONS.map((e) => [e.id, e]));
export const EXPANSION_IDS = EXPANSIONS.map((e) => e.id);

/** Every raid instance in WoW history mapped to its expansion id. */
export const RAID_EXPANSION = {
  // Classic
  'Molten Core': 'classic',
  "Onyxia's Lair": 'classic',
  'Blackwing Lair': 'classic',
  "Zul'Gurub": 'classic',
  "Ruins of Ahn'Qiraj": 'classic',
  "Temple of Ahn'Qiraj": 'classic',
  Naxxramas: 'classic',
  // The Burning Crusade
  Karazhan: 'tbc',
  "Gruul's Lair": 'tbc',
  "Magtheridon's Lair": 'tbc',
  'Serpentshrine Cavern': 'tbc',
  'Tempest Keep': 'tbc',
  'Battle for Mount Hyjal': 'tbc',
  'Black Temple': 'tbc',
  'Sunwell Plateau': 'tbc',
  "Zul'Aman": 'tbc',
  // Wrath of the Lich King
  'Eye of Eternity': 'wotlk',
  'Obsidian Sanctum': 'wotlk',
  Ulduar: 'wotlk',
  'Trial of the Crusader': 'wotlk',
  'Icecrown Citadel': 'wotlk',
  'Vault of Archavon': 'wotlk',
  'Ruby Sanctum': 'wotlk',
  // Cataclysm
  'Blackwing Descent': 'cata',
  'Bastion of Twilight': 'cata',
  'Throne of the Four Winds': 'cata',
  Firelands: 'cata',
  'Dragon Soul': 'cata',
  'Baradin Hold': 'cata',
  // Mists of Pandaria
  "Mogu'shan Vaults": 'mop',
  'Heart of Fear': 'mop',
  'Terrace of Endless Spring': 'mop',
  'Throne of Thunder': 'mop',
  'Siege of Orgrimmar': 'mop',
  // Warlords of Draenor
  Highmaul: 'wod',
  'Blackrock Foundry': 'wod',
  'Hellfire Citadel': 'wod',
  // Legion
  'Emerald Nightmare': 'legion',
  'Trial of Valor': 'legion',
  'The Nighthold': 'legion',
  'Tomb of Sargeras': 'legion',
  Antorus: 'legion',
  // Battle for Azeroth
  Uldir: 'bfa',
  "Battle of Dazar'alor": 'bfa',
  'Crucible of Storms': 'bfa',
  'The Eternal Palace': 'bfa',
  "Ny'alotha": 'bfa',
  // Shadowlands
  'Castle Nathria': 'sl',
  'Sanctum of Domination': 'sl',
  'Sepulcher of the First Ones': 'sl',
  // Dragonflight
  'Vault of the Incarnates': 'df',
  Aberrus: 'df',
  Amirdrassil: 'df',
  // The War Within
  "Nerub-ar Palace": 'tww',
  'Liberation of Undermine': 'tww',
  'Manaforge Omega': 'tww',
};

/** Dungeon instances mapped to their expansion id. */
export const DUNGEON_EXPANSION = {
  // Classic
  Deadmines: 'classic',
  Stratholme: 'classic',
  'Stormwind Stockade': 'classic',
  // The Burning Crusade
  'Old Hillsbrad Foothills': 'tbc',
  'The Blood Furnace': 'tbc',
  // Wrath of the Lich King
  'Utgarde Pinnacle': 'wotlk',
  'Halls of Lightning': 'wotlk',
  "Ahn'kahet": 'wotlk',
  // Cataclysm
  'End Time': 'cata',
  'Throne of the Tides': 'cata',
  'The Stonecore': 'cata',
  // Mists of Pandaria
  'Temple of the Jade Serpent': 'mop',
  'Stormstout Brewery': 'mop',
  // Warlords of Draenor
  'Grimrail Depot': 'wod',
  Skyreach: 'wod',
  Auchindoun: 'wod',
  // Legion
  'Vault of the Wardens': 'legion',
  'Return to Karazhan': 'legion',
  'Cathedral of Eternal Night': 'legion',
  // Battle for Azeroth
  'Waycrest Manor': 'bfa',
  'Shrine of the Storm': 'bfa',
  'Operation: Mechagon': 'bfa',
  // Shadowlands
  'The Necrotic Wake': 'sl',
  'Spires of Ascension': 'sl',
  'De Other Side': 'sl',
  // Dragonflight
  'Brackenhide Hollow': 'df',
  "Algeth'ar Academy": 'df',
  // The War Within
  'Ara-Kara, City of Echoes': 'tww',
  'Priory of the Sacred Flame': 'tww',
};

export function expansionForRaid(raid) {
  return RAID_EXPANSION[raid] || 'classic';
}

export function expansionForDungeon(dungeon) {
  return DUNGEON_EXPANSION[dungeon] || 'classic';
}

export function locationForBoss(boss) {
  return boss.dungeon || boss.raid || '';
}

export function expansionForBoss(boss) {
  if (boss.expansion && EXPANSION_BY_ID[boss.expansion]) return boss.expansion;
  if (boss.dungeon) return expansionForDungeon(boss.dungeon);
  return expansionForRaid(boss.raid);
}

/** Boss id pools by expansion and rarity, e.g. EXPANSION_BOSS_POOLS.classic.rare. */
export const EXPANSION_BOSS_POOLS = Object.fromEntries(
  EXPANSIONS.map((exp) => [
    exp.id,
    Object.fromEntries(
      RARITY_ORDER.map((rarity) => [
        rarity,
        BOSS_LIST.filter(
          (boss) => expansionForBoss(boss) === exp.id && boss.rarity === rarity,
        ).map((boss) => boss.id),
      ]),
    ),
  ]),
);

/** Total number of bosses in each expansion. */
export const EXPANSION_BOSS_COUNTS = Object.fromEntries(
  EXPANSIONS.map((exp) => [
    exp.id,
    RARITY_ORDER.reduce((sum, rarity) => sum + EXPANSION_BOSS_POOLS[exp.id][rarity].length, 0),
  ]),
);
