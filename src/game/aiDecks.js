// ---------------------------------------------------------------------------
// Raidbound TCG — AI opponent decks by difficulty
// Easy: common-only bosses + basic spells. Normal: five preset raid decks +
// twelve expansion theme decks. Hard: epic/legendary bosses + premium spells + rare terrain.
// ---------------------------------------------------------------------------

import { BOSS_POOLS, SPELL_IDS, getCard, getEliteBossId } from '../data/cards.js';
import { DECKS } from '../data/decks.js';
import { THEME_DECKS } from '../data/themeDecks.js';
import { LEADERS } from '../data/leaders.js';

function shuffle(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function leaderForBoss(bossId, excludeId = null) {
  try {
    const type = getCard(bossId).type;
    return (
      LEADERS.find((l) => l.type === type && l.id !== excludeId)?.id ||
      LEADERS.find((l) => l.type === type)?.id ||
      'ragnaros'
    );
  } catch {
    return 'ragnaros';
  }
}

/** Build a battle-ready AI deck scaled to the chosen difficulty. */
export function buildAiOpponentDeck(difficulty = 'normal', rng = Math.random) {
  const diff = difficulty === 'easy' || difficulty === 'hard' ? difficulty : 'normal';
  if (diff === 'normal') {
    const normalPool = [
      ...DECKS.map((d) => ({
        id: d.id,
        name: d.name,
        leaderId: d.leaderId || null,
        bosses: d.bosses,
        spells: d.spells,
        terrain: d.terrain || null,
      })),
      ...THEME_DECKS.map((d) => ({
        id: d.id,
        name: d.name,
        leaderId: d.leaderId || null,
        bosses: d.bosses,
        spells: d.spells,
        terrain: d.terrain || null,
      })),
    ];
    const preset = normalPool[Math.floor(rng() * normalPool.length)] || normalPool[0];
    return {
      id: preset.id,
      name: preset.name,
      leaderId: preset.leaderId || null,
      bosses: [...preset.bosses],
      spells: [...preset.spells],
      terrain: preset.terrain || null,
    };
  }
  if (diff === 'easy') {
    const bosses = shuffle(BOSS_POOLS.common, rng).slice(0, 6);
    return {
      id: 'easy-patrol',
      name: 'Easy Raid Patrol',
      leaderId: leaderForBoss(bosses[0]),
      bosses,
      spells: ['potion', 'potion', 'intellect', 'shadowbolt', 'bloodlust'],
      terrain: 'molten-core',
    };
  }
  // Hard: high-rarity bosses + stronger spells + rare terrain
  const epic = shuffle(BOSS_POOLS.epic, rng).slice(0, 4);
  const legendary = shuffle(BOSS_POOLS.legendary, rng).slice(0, 2);
  const bosses = [...epic, ...legendary].slice(0, 6);
  const premiumSpells = ['pyroblast', 'execute', 'shieldbreak', 'mend', 'overload', 'potion'];
  const spells = shuffle(premiumSpells, rng).slice(0, 5);
  return {
    id: 'hard-elite',
    name: 'Hard Elite Raid',
    leaderId: leaderForBoss(bosses[0]),
    bosses,
    spells,
    terrain: 'blackwing-descent',
  };
}

/** Sometimes used by Endless Rush: promote an entire deck to elite bosses. */
export function eliteDeck(deck) {
  return { ...deck, bosses: deck.bosses.map((id) => getEliteBossId(id)) };
}
