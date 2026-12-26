// ---------------------------------------------------------------------------
// Raidbound TCG — Campaign chapters
// One chapter per WoW expansion, four escalating preset encounters each.
// Enemy decks are generated deterministically from that expansion's bosses so
// every chapter has its own flavour without hand-authoring 48 decks.
// ---------------------------------------------------------------------------

import { BOSS_LIST, SPELL_IDS, getCard } from './cards.js';
import { EXPANSIONS, EXPANSION_BOSS_POOLS } from './expansions.js';
import { ARENAS } from './arenas.js';

export const CAMPAIGN_MISSIONS_PER_CHAPTER = 4;

const TIER_TEMPLATES = [
  {
    key: 'scout',
    name: 'Scouting Party',
    blurb: 'A standard patrol from this expansion. No tricks — just a fair fight.',
    rules: {},
    rewardCoins: 80,
    rewardDust: 10,
  },
  {
    key: 'vanguard',
    name: 'Reinforced Vanguard',
    blurb: 'The vanguard has drilled in the field. Their bosses are tougher than they look.',
    rules: { aiHpBonus: 15 },
    rewardCoins: 120,
    rewardDust: 15,
  },
  {
    key: 'elite',
    name: 'Elite Guard',
    blurb: 'Champions of the expansion hit noticeably harder than the rank and file.',
    rules: { aiAttackBonus: 10 },
    rewardCoins: 160,
    rewardDust: 20,
  },
  {
    key: 'boss',
    name: 'Raid Boss',
    blurb: 'The chapter final: a fully prepared boss deck with every advantage.',
    rules: { aiHpBonus: 25, aiAttackBonus: 5, aiStartMight: 1 },
    rewardCoins: 220,
    rewardDust: 30,
  },
];

const TIER_PATTERNS = [
  [
    ['common', 4],
    ['rare', 2],
  ],
  [
    ['common', 2],
    ['rare', 3],
    ['epic', 1],
  ],
  [
    ['common', 1],
    ['rare', 2],
    ['epic', 2],
    ['legendary', 1],
  ],
  [
    ['rare', 1],
    ['epic', 3],
    ['legendary', 2],
  ],
];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickBossesForTier(expId, tierIndex) {
  const pools = EXPANSION_BOSS_POOLS[expId];
  const rng = seededRng(hashString(`${expId}-bosses-${tierIndex}`) || 1);
  const picked = [];
  const used = new Set();

  for (const [rarity, count] of TIER_PATTERNS[tierIndex]) {
    let got = 0;
    for (const id of shuffled(pools[rarity] || [], rng)) {
      if (got >= count || picked.length >= 6) break;
      if (used.has(id)) continue;
      used.add(id);
      picked.push(id);
      got += 1;
    }
  }

  // Fill shortfalls from the expansion, then the global roster.
  const fill = [
    ...shuffled(Object.values(pools).flat(), rng),
    ...shuffled(
      BOSS_LIST.map((b) => b.id),
      rng,
    ),
  ];
  for (const id of fill) {
    if (picked.length >= 6) break;
    if (!used.has(id)) {
      used.add(id);
      picked.push(id);
    }
  }
  return picked;
}

function pickSpellsForTier(expId, tierIndex) {
  const rng = seededRng(hashString(`${expId}-spells-${tierIndex}`) || 1);
  return shuffled(SPELL_IDS, rng).slice(0, 5);
}

function chapterTerrain(expId, chapterIndex) {
  const expArenas = ARENAS.filter((a) => a.expansionId === expId);
  return (expArenas[0] || ARENAS[chapterIndex % ARENAS.length]).id;
}

function buildChapter(exp, chapterIndex) {
  const pools = EXPANSION_BOSS_POOLS[exp.id];
  const rewardCardId = pools.legendary?.[0] || pools.epic?.[0] || BOSS_LIST[0].id;
  const terrainId = chapterTerrain(exp.id, chapterIndex);

  const missions = TIER_TEMPLATES.map((tier, tierIndex) => {
    const bosses = pickBossesForTier(exp.id, tierIndex);
    const spells = pickSpellsForTier(exp.id, tierIndex);
    return {
      id: `${exp.id}-${tierIndex + 1}`,
      chapterId: exp.id,
      index: tierIndex + 1,
      tier: tier.key,
      name: tier.name,
      blurb: tier.blurb,
      enemyDeck: {
        id: `campaign-${exp.id}-${tierIndex + 1}`,
        name: `${exp.name} · ${tier.name}`,
        bosses,
        spells,
        terrain: terrainId,
      },
      rules: { ...tier.rules },
      rewardCoins: tier.rewardCoins + chapterIndex * 10,
      rewardDust: tier.rewardDust + chapterIndex * 2,
    };
  });

  return {
    id: exp.id,
    expansionId: exp.id,
    name: exp.name,
    short: exp.short,
    blurb: `Four escalating encounters from ${exp.name}, ending in a fully buffed Raid Boss. Clear all four to earn a Legendary card and unlock the next chapter.`,
    terrainId,
    terrainName: getCard(terrainId).name,
    rewardCardId,
    rewardCardName: getCard(rewardCardId).name,
    completionCoins: 200 + chapterIndex * 25,
    completionDust: 25 + chapterIndex * 3,
    missions,
  };
}

export const CAMPAIGN_CHAPTERS = EXPANSIONS.map(buildChapter);

export const CAMPAIGN_CHAPTER_BY_ID = Object.fromEntries(
  CAMPAIGN_CHAPTERS.map((c) => [c.id, c]),
);

export const CAMPAIGN_MISSIONS = CAMPAIGN_CHAPTERS.flatMap((c) => c.missions);

export const CAMPAIGN_MISSION_BY_ID = Object.fromEntries(
  CAMPAIGN_MISSIONS.map((m) => [m.id, m]),
);

export const CAMPAIGN_MISSION_IDS = CAMPAIGN_MISSIONS.map((m) => m.id);

export const CAMPAIGN_TOTAL_MISSIONS = CAMPAIGN_MISSIONS.length;
