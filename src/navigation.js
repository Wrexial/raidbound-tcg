// Raidbound TCG — top-level navigation sections.
// Every destination lives directly in the nav bar, grouped into five logical sections.

export const NAV_SECTIONS = [
  {
    id: 'battle',
    label: 'Battle',
    items: [
      { id: 'play', label: 'Quick Battle', blurb: 'Casual one-off battle', icon: '⚔️' },
      { id: 'campaign', label: 'Campaign', blurb: '12 chapters · 48 missions', icon: '🗺️' },
      { id: 'rush', label: 'Boss Rush', blurb: '8-wave escalating gauntlet', icon: '🔥' },
      { id: 'raidboss', label: 'Raid Boss', blurb: 'One giant boss vs your deck', icon: '👹' },
      { id: 'crawl', label: 'Raid Crawl', blurb: '7-fight roguelike run', icon: '🏰' },
    ],
  },
  {
    id: 'collection',
    label: 'Collection',
    items: [
      { id: 'decks', label: 'Decks', blurb: 'Build and edit your decks', icon: '📚' },
      { id: 'collection', label: 'Cards', blurb: 'Browse, dust and craft cards', icon: '🗂️' },
      { id: 'trade', label: 'Trade Post', blurb: 'Trade with other players', icon: '🔁' },
      { id: 'achievements', label: 'Awards', blurb: 'Achievements, stats & save', icon: '🏆' },
    ],
  },
  {
    id: 'packs',
    label: 'Packs',
    items: [
      { id: 'packs', label: 'Packs', blurb: 'Booster packs, quests & shop', icon: '🎁' },
    ],
  },
  {
    id: 'challenges',
    label: 'Challenges',
    items: [
      { id: 'daily', label: 'Daily Challenge', blurb: 'One seeded fight per day', icon: '📅' },
      { id: 'brawl', label: 'Tavern Brawl', blurb: 'Weekly rotating ruleset', icon: '🍺' },
      { id: 'puzzles', label: 'Puzzles', blurb: 'Win this turn challenges', icon: '🧩' },
    ],
  },
  {
    id: 'multiplayer',
    label: 'Multiplayer',
    items: [
      { id: 'arena', label: 'Arena Draft', blurb: 'Draft a deck · 3 wins', icon: '🃏' },
      { id: 'pvp', label: 'PvP Duel', blurb: 'Online friend-code battles', icon: '🌐' },
      { id: 'pass', label: 'Pass & Play', blurb: 'Local 2-player hotseat', icon: '👥' },
      { id: 'sandbox', label: 'Sandbox', blurb: 'Custom game lab', icon: '🧪' },
    ],
  },
];

export const NAV_ITEMS = NAV_SECTIONS.flatMap((section) =>
  section.items.map((item) => ({ ...item, sectionId: section.id })),
);

export const NAV_ITEM_IDS = NAV_ITEMS.map((item) => item.id);

export const SECTION_BY_ITEM = Object.fromEntries(
  NAV_ITEMS.map((item) => [item.id, item.sectionId]),
);

// Legacy deep links from earlier tab layouts.
export const LEGACY_TAB_ALIASES = {
  modes: 'campaign',
  raids: 'campaign',
  challenges: 'daily',
  more: 'arena',
  battle: 'play',
};
