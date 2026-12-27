// ---------------------------------------------------------------------------
// Raidbound TCG — Summon tokens (created by the Summon keyword)
// Tokens are not collectible cards; getCard() resolves them for battle use.
// ---------------------------------------------------------------------------

export const TOKEN_BY_TYPE = {
  fire: 'token-fire',
  frost: 'token-frost',
  nature: 'token-nature',
  shadow: 'token-shadow',
  arcane: 'token-arcane',
  fel: 'token-fel',
  holy: 'token-holy',
  physical: 'token-physical',
};

const TOKEN_DEFS = [
  ['fire', 'Cinder Elemental', 'flame'],
  ['frost', 'Frost Revenant', 'snowflake'],
  ['nature', 'Treant Sapling', 'leaf'],
  ['shadow', 'Void Shade', 'void'],
  ['arcane', 'Arcane Wisp', 'star'],
  ['fel', 'Fel Imp', 'demon'],
  ['holy', 'Lightspawn', 'sun'],
  ['physical', 'Iron Grunt', 'axe'],
];

export const TOKEN_CARDS = Object.fromEntries(
  TOKEN_DEFS.map(([type, name, emblem]) => [
    TOKEN_BY_TYPE[type],
    {
      id: TOKEN_BY_TYPE[type],
      kind: 'boss',
      token: true,
      rarity: 'common',
      name,
      title: 'Summoned Token',
      raid: 'Summoned',
      type,
      hp: 50,
      emblem,
      attacks: [{ name: 'Strike', cost: 1, damage: 20 }],
      flavor: 'Called to the battlefield.',
    },
  ]),
);

export function getTokenIdForType(type) {
  return TOKEN_BY_TYPE[type] || TOKEN_BY_TYPE.physical;
}
