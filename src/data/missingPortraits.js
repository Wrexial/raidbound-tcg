// Bosses without a local portrait image — Portrait.jsx skips the <img> so the SVG emblem shows without a 404.
// All 1,067 bosses currently have local art in public/portraits/; keep this mechanism for future cards.
export const MISSING_PORTRAITS = new Set([]);
