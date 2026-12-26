// ---------------------------------------------------------------------------
// Raidbound TCG — WoW expansion metadata & expansion pack pools
// ---------------------------------------------------------------------------

import { BOSS_LIST, RARITY_ORDER } from './cards.js';

export const EXPANSIONS = [
  { id: 'classic', name: 'Classic', short: 'Classic' },
  { id: 'tbc', name: 'The Burning Crusade', short: 'TBC' },
  { id: 'wotlk', name: 'Wrath of the Lich King', short: 'Wrath' },
  { id: 'cata', name: 'Cataclysm', short: 'Cata' },
  { id: 'mop', name: 'Mists of Pandaria', short: 'MoP' },
  { id: 'wod', name: 'Warlords of Draenor', short: 'WoD' },
  { id: 'legion', name: 'Legion', short: 'Legion' },
  { id: 'bfa', name: 'Battle for Azeroth', short: 'BFA' },
  { id: 'sl', name: 'Shadowlands', short: 'SL' },
  { id: 'df', name: 'Dragonflight', short: 'DF' },
  { id: 'tww', name: 'The War Within', short: 'TWW' },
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

export function expansionForRaid(raid) {
  return RAID_EXPANSION[raid] || 'classic';
}

export function expansionForBoss(boss) {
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
          (boss) => expansionForRaid(boss.raid) === exp.id && boss.rarity === rarity,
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
