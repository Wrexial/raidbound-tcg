// Bosses without a local portrait image — Portrait.jsx skips the <img> so the SVG emblem shows without a 404.
// All base-roster bosses have art; these five world bosses currently lack a usable wiki page image.
export const MISSING_PORTRAITS = new Set([
  'rukhmar-world',
  'aggregation-of-horrors-world',
  'cragpine-world',
  'luashal-world',
  'predaxas-world',
  'token-fire',
  'token-frost',
  'token-nature',
  'token-shadow',
  'token-arcane',
  'token-fel',
  'token-holy',
  'token-physical',
]);
