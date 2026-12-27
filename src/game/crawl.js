// ---------------------------------------------------------------------------
// Raidbound TCG — Raid Crawl (roguelike run)
// Start with a deck, fight 7 escalating encounters, and pick a boss, spell or
// permanent boon after every win. Final victory pays a champion bonus.
// ---------------------------------------------------------------------------

import {
  BOSS_LIST,
  BOSS_POOLS,
  SPELL_IDS,
  TERRAIN_IDS,
  getCard,
  getEliteBossId,
} from '../data/cards.js';
import { EXPANSIONS, EXPANSION_BOSS_POOLS } from '../data/expansions.js';
import { ARENAS } from '../data/arenas.js';
import { normalizeLeaderId } from '../data/leaders.js';

export const CRAWL_FIGHTS = 7;
export const CRAWL_MAX_BOSSES = 9;
export const CRAWL_MAX_SPELLS = 8;

export const CRAWL_BOONS = [
  {
    id: 'reinforced',
    name: 'Reinforced',
    desc: 'Your bosses gain +10 max HP (stacks).',
  },
  {
    id: 'empowered',
    name: 'Empowered',
    desc: 'Your attacks deal +5 damage (stacks).',
  },
  {
    id: 'quick-start',
    name: 'Quick Start',
    desc: 'Your starting boss begins with +1 Might (stacks).',
  },
];

const FIGHT_PATTERNS = [
  [['common', 4], ['rare', 2]],
  [['common', 3], ['rare', 3]],
  [['common', 2], ['rare', 3], ['epic', 1]],
  [['common', 1], ['rare', 3], ['epic', 2]],
  [['rare', 2], ['epic', 3], ['legendary', 1]],
  [['rare', 1], ['epic', 3], ['legendary', 2]],
  [['epic', 3], ['legendary', 3]],
];

function shuffle(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickBosses(pools, fight, rng) {
  const pattern = FIGHT_PATTERNS[Math.min(FIGHT_PATTERNS.length - 1, fight - 1)];
  const picked = [];
  const used = new Set();
  for (const [rarity, count] of pattern) {
    let got = 0;
    for (const id of shuffle(pools[rarity] || [], rng)) {
      if (got >= count || picked.length >= 6) break;
      if (used.has(id)) continue;
      used.add(id);
      picked.push(id);
      got += 1;
    }
  }
  const fill = [
    ...shuffle(Object.values(pools).flat(), rng),
    ...shuffle(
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

export function generateCrawlOpponent(fight = 1, rng = Math.random) {
  const w = Math.max(1, Math.min(CRAWL_FIGHTS, Math.floor(fight || 1)));
  const exp = EXPANSIONS[Math.floor(rng() * EXPANSIONS.length)] || EXPANSIONS[0];
  const pools = EXPANSION_BOSS_POOLS[exp.id];
  let bosses = pickBosses(pools, w, rng);
  // The final fight fields elite versions of its bosses.
  if (w >= CRAWL_FIGHTS) bosses = bosses.map((id) => getEliteBossId(id));
  const spells = shuffle(SPELL_IDS, rng).slice(0, 5);
  const expArenas = ARENAS.filter((a) => a.expansionId === exp.id);
  const terrain = expArenas.length
    ? expArenas[Math.floor(rng() * expArenas.length)].id
    : shuffle(TERRAIN_IDS, rng)[0];
  return {
    id: `crawl-fight-${w}-${exp.id}`,
    name: `Fight ${w} · ${exp.short}${w >= CRAWL_FIGHTS ? ' (Final Boss)' : ''}`,
    expansionId: exp.id,
    expansionName: exp.name,
    bosses,
    spells,
    terrain,
    rules: {
      aiHpBonus: (w - 1) * 4,
      aiAttackBonus: Math.floor((w - 1) / 2) * 3,
    },
  };
}

export function createCrawlRun(deck, rng = Math.random) {
  if (!deck || !deck.bosses?.length) throw new Error('Choose a battle-ready deck to start a Raid Crawl.');
  return {
    deck: {
      id: 'crawl-deck',
      name: `Raid Crawl (${deck.name || 'Deck'})`,
      leaderId: normalizeLeaderId(deck.leaderId),
      bosses: [...deck.bosses],
      spells: [...deck.spells],
      terrain: deck.terrain || null,
    },
    baseDeckId: deck.id || null,
    fight: 1,
    cleared: 0,
    finished: false,
    victory: false,
    payout: null,
    pendingReward: null,
    opponentDeck: generateCrawlOpponent(1, rng),
    rules: { playerHpBonus: 0, playerAttackBonus: 0, playerStartMight: 0 },
  };
}

export function combinedCrawlRules(run) {
  if (!run?.opponentDeck) return {};
  return { ...(run.opponentDeck.rules || {}), ...(run.rules || {}) };
}

export function crawlPayout(cleared, victory = false) {
  const c = Math.max(0, Math.floor(cleared || 0));
  return {
    coins: c * 25 + (victory ? 250 : 40),
    dust: c * 4 + (victory ? 40 : 0),
    xp: c * 15 + (victory ? 80 : 20),
  };
}

export function finishCrawlRun(run) {
  if (!run || run.finished) return run;
  const victory = !!run.victory || run.cleared >= CRAWL_FIGHTS;
  return {
    ...run,
    finished: true,
    victory,
    pendingReward: null,
    payout: crawlPayout(run.cleared, victory),
  };
}

export function getCrawlRewardOptions(run, rng = Math.random) {
  const fight = run.fight || 1;
  const options = [];
  const bossFull = (run.deck?.bosses?.length || 0) >= CRAWL_MAX_BOSSES;
  const spellFull = (run.deck?.spells?.length || 0) >= CRAWL_MAX_SPELLS;

  if (!bossFull) {
    const rarityRoll = rng();
    const rarity =
      rarityRoll < 0.1 && fight >= 4
        ? 'legendary'
        : rarityRoll < 0.35 && fight >= 3
          ? 'epic'
          : 'rare';
    const cardId = BOSS_POOLS[rarity][Math.floor(rng() * BOSS_POOLS[rarity].length)];
    const card = getCard(cardId);
    options.push({
      id: `boss-${cardId}`,
      kind: 'boss',
      cardId,
      name: card.name,
      desc: `Add ${card.name} (${card.rarity}, ${card.type}, ${card.hp} HP) to your Raid Crawl deck.`,
    });
  }
  if (!spellFull) {
    const cardId = SPELL_IDS[Math.floor(rng() * SPELL_IDS.length)];
    const card = getCard(cardId);
    options.push({
      id: `spell-${cardId}`,
      kind: 'spell',
      cardId,
      name: card.name,
      desc: `Add ${card.name} to your Raid Crawl deck. ${card.text}`,
    });
  }
  const boon = CRAWL_BOONS[Math.floor(rng() * CRAWL_BOONS.length)];
  options.push({
    id: `boon-${boon.id}`,
    kind: 'boon',
    boonId: boon.id,
    name: `Boon: ${boon.name}`,
    desc: boon.desc,
  });
  // Ensure 3 options if a cap removed one of the card types.
  while (options.length < 3) {
    const extra = CRAWL_BOONS[Math.floor(rng() * CRAWL_BOONS.length)];
    if (!options.some((o) => o.kind === 'boon' && o.boonId === extra.id)) {
      options.push({
        id: `boon-${extra.id}`,
        kind: 'boon',
        boonId: extra.id,
        name: `Boon: ${extra.name}`,
        desc: extra.desc,
      });
    } else {
      const cardId = SPELL_IDS[Math.floor(rng() * SPELL_IDS.length)];
      const card = getCard(cardId);
      options.push({
        id: `spell-${cardId}-${options.length}`,
        kind: 'spell',
        cardId,
        name: card.name,
        desc: `Add ${card.name} to your Raid Crawl deck. ${card.text}`,
      });
    }
  }
  return options.slice(0, 3);
}

export function advanceCrawlRun(run, won, rng = Math.random) {
  if (!run || run.finished) return run;
  if (!won) return finishCrawlRun(run);
  const cleared = run.cleared + 1;
  if (cleared >= CRAWL_FIGHTS) {
    return finishCrawlRun({ ...run, cleared, victory: true });
  }
  return {
    ...run,
    cleared,
    pendingReward: getCrawlRewardOptions(run, rng),
  };
}

export function chooseCrawlReward(run, optionId, rng = Math.random) {
  if (!run || run.finished) throw new Error('The Raid Crawl is already over.');
  if (!run.pendingReward?.length) throw new Error('No Raid Crawl reward is waiting.');
  const option = run.pendingReward.find((o) => o.id === optionId);
  if (!option) throw new Error('That reward is not available.');
  const deck = {
    ...run.deck,
    bosses: [...run.deck.bosses],
    spells: [...run.deck.spells],
  };
  const rules = { ...run.rules };
  if (option.kind === 'boss') {
    deck.bosses.push(option.cardId);
  } else if (option.kind === 'spell') {
    deck.spells.push(option.cardId);
  } else if (option.kind === 'boon') {
    if (option.boonId === 'reinforced') rules.playerHpBonus += 10;
    else if (option.boonId === 'empowered') rules.playerAttackBonus += 5;
    else if (option.boonId === 'quick-start') rules.playerStartMight += 1;
  }
  const fight = run.fight + 1;
  return {
    ...run,
    deck,
    rules,
    fight,
    pendingReward: null,
    opponentDeck: generateCrawlOpponent(fight, rng),
  };
}

export function settleCrawlRun(profile, run) {
  if (!run?.finished || !run.payout) throw new Error('Raid Crawl run is not finished.');
  const payout = run.payout;
  const stats = profile.stats || {};
  return {
    profile: {
      ...profile,
      coins: (profile.coins || 0) + payout.coins,
      dust: (profile.dust || 0) + payout.dust,
      xp: (profile.xp || 0) + payout.xp,
      stats: {
        ...stats,
        crawlRuns: (stats.crawlRuns || 0) + 1,
        crawlBest: Math.max(stats.crawlBest || 0, run.cleared),
        crawlWins: (stats.crawlWins || 0) + (run.victory ? 1 : 0),
      },
    },
    payout,
  };
}
