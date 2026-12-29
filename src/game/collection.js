// ---------------------------------------------------------------------------
// Raidbound TCG — collection, packs, decks and save data
// Pure helpers plus localStorage persistence for the single-player meta game.
// ---------------------------------------------------------------------------

import {
  CARDS,
  BOSS_POOLS,
  BOSS_LIST,
  RARITIES,
  RARITY_ORDER,
  getCard,
} from '../data/cards.js';
import { EXPANSION_BOSS_POOLS } from '../data/expansions.js';
import { CAMPAIGN_MISSION_IDS, CAMPAIGN_CHAPTER_BY_ID } from '../data/campaign.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { normalizeLeaderId, DEFAULT_LEADER_ID, LEADER_BY_ID } from '../data/leaders.js';
import {
  normalizeCardBack,
  normalizeTheme,
  unlockedCardBacks,
  unlockedThemes,
  COSMETIC_SHOP,
  DEFAULT_CARD_BACK,
  DEFAULT_THEME,
} from '../data/cosmetics.js';
import { normalizeAiDifficulty } from './ai.js';
import { PUZZLES } from '../data/puzzles.js';
import { RAID_BOSSES, RAID_BOSS_BY_ID } from '../data/raidBosses.js';
import { normalizeTrades } from './trading.js';
import { THEME_DECKS } from '../data/themeDecks.js';
import { levelInfo } from './level.js';

export const DECK_BOSSES = 6;
export const DECK_SPELLS = 5;
export const DECK_TERRAINS = 1;
export const MAX_COPIES = 2;
export const MAX_DECKS = 24;
export const HISTORY_LIMIT = 25;

export const PACK_SIZE = 6;
export const PACK_BOSS_SLOTS = 6;
export const PACK_EXPANSION_SLOTS = 5;
export const RANDOM_PACK_ID = 'random';
export const RANDOM_PACK_SIZE = 7;
export const RANDOM_PACK_SLOTS = 6;
export const PACK_COST = 50;

/** Card count for a pack selection (an expansion id or RANDOM_PACK_ID). */
export function packSizeFor(expansionId = 'classic') {
  return expansionId === RANDOM_PACK_ID ? RANDOM_PACK_SIZE : PACK_SIZE;
}
export const LEGENDARY_PITY = 20;

export const WIN_REWARD = 200;
export const LOSS_REWARD = 100;
export const STARTING_COINS = 1500;

export const SAVE_VERSION = 5;
export const STORAGE_KEY = 'raidbound-save-v1';

/** Arcane Dust gained per extra copy dusted, by rarity. */
export const DUST_VALUES = { common: 5, rare: 15, epic: 60, legendary: 150 };
/** Arcane Dust needed to craft one copy of a card, by rarity. */
export const CRAFT_COST = { common: 25, rare: 75, epic: 250, legendary: 600 };

/** Daily quests — progress resets each local calendar day. */
export const DAILY_QUESTS = [
  { id: 'win', metric: 'wins', target: 1, reward: 100, label: 'Win a battle' },
  { id: 'spells', metric: 'spells', target: 3, reward: 75, label: 'Cast 3 spells' },
  { id: 'bosses', metric: 'bosses', target: 5, reward: 50, label: 'Play 5 boss cards' },
  { id: 'packs', metric: 'packs', target: 2, reward: 50, label: 'Open 2 packs' },
];

/** Alternative quests that can appear via the once-per-day quest reroll. */
export const DAILY_QUEST_POOL = [
  ...DAILY_QUESTS,
  { id: 'win2', metric: 'wins', target: 2, reward: 125, label: 'Win 2 battles' },
  { id: 'win3', metric: 'wins', target: 3, reward: 150, label: 'Win 3 battles' },
  { id: 'spells2', metric: 'spells', target: 2, reward: 60, label: 'Cast 2 spells' },
  { id: 'spells5', metric: 'spells', target: 5, reward: 100, label: 'Cast 5 spells' },
  { id: 'bosses8', metric: 'bosses', target: 8, reward: 75, label: 'Play 8 boss cards' },
  { id: 'packs3', metric: 'packs', target: 3, reward: 75, label: 'Open 3 packs' },
];

export const DAILY_QUEST_BY_ID = Object.fromEntries(DAILY_QUEST_POOL.map((q) => [q.id, q]));

export const WEEKLY_QUESTS = [
  { id: 'weekly-wins', metric: 'wins', target: 5, coins: 300, dust: 20, label: 'Win 5 battles' },
  { id: 'weekly-spells', metric: 'spells', target: 15, coins: 200, label: 'Cast 15 spells' },
  { id: 'weekly-bosses', metric: 'bosses', target: 25, coins: 150, label: 'Play 25 boss cards' },
  { id: 'weekly-packs', metric: 'packs', target: 10, coins: 200, label: 'Open 10 packs' },
];
export const WEEKLY_QUEST_BY_ID = Object.fromEntries(WEEKLY_QUESTS.map((q) => [q.id, q]));

export function weekKeyForDate(date = new Date()) {
  const src = date instanceof Date ? date : new Date(date);
  const d = new Date(src.getFullYear(), src.getMonth(), src.getDate());
  const day = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - day);
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

function starterWeekly(key = '') {
  return {
    weekKey: key,
    progress: { wins: 0, spells: 0, bosses: 0, packs: 0 },
    claimed: [],
  };
}

// ---------------------------------------------------------------------------
// Starter set
// ---------------------------------------------------------------------------

/** 12 bosses (2 per type) the player begins with — one copy of each. */
export const STARTER_BOSSES = [
  'fyrakk',
  'onyxia',
  'helya',
  'sindragosa',
  'cenarius',
  'raszageth',
  'denathrius',
  'garrosh',
  'algalon',
  'malygos',
  'mannoroth',
  'guldan',
];

/** Every spell, 2 copies each. */
export const STARTER_SPELLS = ['potion', 'intellect', 'shadowbolt', 'bloodlust', 'shadowstep'];

/** The pre-built starter deck (one boss of each type + 5 spells). */
export const STARTER_DECK_BOSSES = [
  'fyrakk',
  'helya',
  'cenarius',
  'denathrius',
  'algalon',
  'mannoroth',
];
export const STARTER_DECK_SPELLS = ['potion', 'potion', 'intellect', 'shadowbolt', 'bloodlust'];

/** The 8 common terrain cards (one damage-focused arena per type) every player starts with. */
export const STARTER_TERRAINS = [
  'molten-core',
  'icecrown-citadel',
  'emerald-nightmare',
  'nyalotha',
  'manaforge-omega',
  'black-temple',
  'march-on-queldanas',
  'blackrock-foundry',
];
export const STARTER_DECK_TERRAINS = ['molten-core'];

export function starterCollection() {
  const collection = {};
  for (const id of STARTER_BOSSES) collection[id] = 1;
  for (const id of STARTER_SPELLS) collection[id] = 2;
  for (const id of STARTER_TERRAINS) collection[id] = 2;
  // Include every card needed to play the expansion theme decks.
  for (const theme of THEME_DECKS) {
    for (const id of theme.cards) {
      const card = CARDS[id];
      if (!card) continue;
      const grant = card.kind === 'boss' ? 1 : 2;
      collection[id] = Math.max(collection[id] || 0, grant);
    }
  }
  return collection;
}

/** Clone the 12 expansion theme decks for a starter profile. */
function starterThemeDecks() {
  return THEME_DECKS.map((d) => ({
    id: d.id,
    name: d.name,
    leaderId: d.leaderId,
    cards: [...d.cards],
  }));
}

/**
 * One-time welcome grant for existing saves created before expansion theme decks:
 * merges missing theme-deck cards into the collection and adds missing decks.
 */
export function grantThemeStarterContent(profile) {
  if (!profile || profile.starterThemeGranted) return profile;
  const baseCol = starterCollection();
  const collection = { ...(profile.collection || {}) };
  for (const [id, count] of Object.entries(baseCol)) {
    collection[id] = Math.max(collection[id] || 0, count);
  }
  const existing = new Set((profile.decks || []).map((d) => d.id));
  const missing = starterThemeDecks().filter((d) => !existing.has(d.id));
  const decks = [...(profile.decks || []), ...missing].slice(0, MAX_DECKS);
  return {
    ...profile,
    collection,
    decks,
    activeDeckId: profile.activeDeckId || decks[0]?.id || null,
    starterThemeGranted: true,
  };
}

function starterDaily() {
  return {
    lastPackDate: '',
    questDate: '',
    questIds: DAILY_QUESTS.map((q) => q.id),
    rerollUsed: false,
    progress: { wins: 0, spells: 0, bosses: 0, packs: 0 },
    claimed: [],
  };
}

export function createStarterProfile() {
  const deck = {
    id: 'starter-deck',
    name: 'Starter Deck',
    leaderId: DEFAULT_LEADER_ID,
    cards: [...STARTER_DECK_BOSSES, ...STARTER_DECK_SPELLS, ...STARTER_DECK_TERRAINS],
  };
  return {
    version: SAVE_VERSION,
    coins: STARTING_COINS,
    dust: 0,
    stats: {
      wins: 0,
      losses: 0,
      packsOpened: 0,
      packsSinceLegendary: 0,
      arenaRuns: 0,
      arenaChampions: 0,
      rushRuns: 0,
      rushBest: 0,
      rushChampions: 0,
      cardsCrafted: 0,
      cardsDusted: 0,
      bestHit: 0,
      dailyClears: 0,
      dailyStreakBest: 0,
      brawlClears: 0,
      crawlRuns: 0,
      crawlBest: 0,
      crawlWins: 0,
      raidBossClears: 0,
      tradesCompleted: 0,
      pvpWins: 0,
      pvpLosses: 0,
      pvpStreak: 0,
      pvpBestStreak: 0,
    },
    collection: starterCollection(),
    decks: [deck, ...starterThemeDecks()],
    activeDeckId: deck.id,
    starterThemeGranted: true,
    daily: starterDaily(),
    weekly: starterWeekly(),
    favoriteDecks: [],
    campaign: { cleared: {}, chapterRewarded: {}, difficulty: {}, stars: {} },
    achievements: { claimed: [] },
    activeTitle: '',
    settings: {
      aiDifficulty: 'normal',
      duplicateProtection: true,
      highContrast: false,
      largeText: false,
      reducedMotion: false,
      foilEffects: true,
    },
    leaderId: DEFAULT_LEADER_ID,
    xp: 0,
    cardBack: DEFAULT_CARD_BACK,
    theme: DEFAULT_THEME,
    bonusCardBacks: [],
    bonusThemes: [],
    history: [],
    dailyChallenge: { clearedDate: '' },
    weeklyBrawl: { clearedWeek: '', history: {} },
    raidBosses: { cleared: {}, bestTurns: {} },
    trades: { created: [], history: [], caravan: null },
    pvp: { recorded: [] },
    puzzles: { solved: {} },
    login: { lastDate: '', streak: 0, best: 0 },
    mastery: {},
    wishlist: [],
    expansionRewards: {},
    shop: { date: '', cardId: '' },
    lastReplay: null,
    onlineName: '',
  };
}

// ---------------------------------------------------------------------------
// Boss mastery, wishlist, expansion rewards, daily shop & replay helpers
// ---------------------------------------------------------------------------

export const MASTERY_GOLD_WINS = 10;
export const MASTERY_DIAMOND_WINS = 25;
export const MASTERY_LEGEND_WINS = 50;
export const COIN_EXCHANGE_COST = 100;
export const COIN_EXCHANGE_DUST = 20;
export const EXPANSION_REWARD_COINS = 300;
export const EXPANSION_REWARD_DUST = 50;

export function recordBossMastery(profile, bossIds = []) {
  const mastery = { ...(profile.mastery || {}) };
  let changed = false;
  for (const id of new Set(bossIds)) {
    const card = CARDS[id];
    if (!card || card.kind !== 'boss') continue;
    mastery[id] = (mastery[id] || 0) + 1;
    changed = true;
  }
  return changed ? { ...profile, mastery } : profile;
}

export function masteredBossIds(profile) {
  const mastery = profile?.mastery || {};
  return Object.keys(mastery).filter((id) => (mastery[id] || 0) >= MASTERY_GOLD_WINS);
}

export function masteryTier(wins = 0) {
  if (wins >= MASTERY_LEGEND_WINS) return { tier: 3, key: 'legend', label: 'Legend', glyph: '✦' };
  if (wins >= MASTERY_DIAMOND_WINS) return { tier: 2, key: 'diamond', label: 'Diamond', glyph: '◆' };
  if (wins >= MASTERY_GOLD_WINS) return { tier: 1, key: 'gold', label: 'Gold', glyph: '★' };
  return { tier: 0, key: 'none', label: 'Unranked', glyph: '' };
}

export function masteryProgress(profile, bossId) {
  const wins = profile?.mastery?.[bossId] || 0;
  const tier = masteryTier(wins);
  const nextAt =
    wins < MASTERY_GOLD_WINS
      ? MASTERY_GOLD_WINS
      : wins < MASTERY_DIAMOND_WINS
        ? MASTERY_DIAMOND_WINS
        : wins < MASTERY_LEGEND_WINS
          ? MASTERY_LEGEND_WINS
          : null;
  return { wins, ...tier, nextAt };
}

export function toggleWishlist(profile, cardId) {
  if (!CARDS[cardId]) return profile;
  const list = Array.isArray(profile.wishlist) ? profile.wishlist : [];
  const next = list.includes(cardId)
    ? list.filter((id) => id !== cardId)
    : [...list, cardId];
  return { ...profile, wishlist: next };
}

export function exchangeCoinsForDust(profile, batches = 1) {
  const n = Math.max(1, Math.floor(batches || 1));
  const cost = n * COIN_EXCHANGE_COST;
  if ((profile.coins || 0) < cost) {
    throw new Error(`You need ${cost} coins to exchange for ${n * COIN_EXCHANGE_DUST} dust.`);
  }
  return {
    profile: {
      ...profile,
      coins: profile.coins - cost,
      dust: (profile.dust || 0) + n * COIN_EXCHANGE_DUST,
    },
    spent: cost,
    gained: n * COIN_EXCHANGE_DUST,
  };
}

export function getExpansionCompletion(profile, expansionId) {
  const pools = EXPANSION_BOSS_POOLS[expansionId];
  if (!pools) return { total: 0, owned: 0, complete: false, claimed: false };
  const ids = Object.values(pools).flat();
  const collection = profile?.collection || {};
  const owned = ids.filter((id) => (collection[id] || 0) > 0).length;
  return {
    total: ids.length,
    owned,
    complete: ids.length > 0 && owned === ids.length,
    claimed: !!profile?.expansionRewards?.[expansionId],
  };
}

export function claimExpansionReward(profile, expansionId) {
  const pools = EXPANSION_BOSS_POOLS[expansionId];
  if (!pools) throw new Error('Unknown expansion.');
  const completion = getExpansionCompletion(profile, expansionId);
  if (!completion.complete) {
    throw new Error(`Discover all ${completion.total} bosses in this expansion first.`);
  }
  if (completion.claimed) throw new Error('Expansion completion reward already claimed.');
  const ids = Object.values(pools).flat();
  const cardId = pools.legendary?.[0] || pools.epic?.[0] || ids[0];
  const collection = {
    ...profile.collection,
    [cardId]: (profile.collection?.[cardId] || 0) + 1,
  };
  const bonus = new Set(profile.bonusCardBacks || []);
  bonus.add('collector');
  return {
    profile: {
      ...profile,
      coins: (profile.coins || 0) + EXPANSION_REWARD_COINS,
      dust: (profile.dust || 0) + EXPANSION_REWARD_DUST,
      collection,
      bonusCardBacks: [...bonus],
      expansionRewards: { ...(profile.expansionRewards || {}), [expansionId]: true },
    },
    reward: { coins: EXPANSION_REWARD_COINS, dust: EXPANSION_REWARD_DUST, cardId },
  };
}

const SHOP_BASE_PRICE = { common: 100, rare: 200, epic: 350, legendary: 600 };

export function getDailyShopOffer(date = new Date()) {
  const key = resolveDateKey(date);
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const pool = BOSS_LIST.filter((b) => b.rarity === 'rare' || b.rarity === 'epic');
  const card = pool[(h >>> 0) % pool.length];
  const price = Math.round(((SHOP_BASE_PRICE[card.rarity] || 200) * 0.75) / 5) * 5;
  const basePrice = SHOP_BASE_PRICE[card.rarity] || 200;
  return { dateKey: key, cardId: card.id, price, basePrice, discountPct: 25 };
}

export function buyDailyShopOffer(profile, date = new Date()) {
  const offer = getDailyShopOffer(date);
  if (profile.shop?.date === offer.dateKey && profile.shop?.cardId === offer.cardId) {
    throw new Error("You already bought today's shop card.");
  }
  const owned = profile.collection?.[offer.cardId] || 0;
  if (owned >= MAX_COPIES) {
    throw new Error(`You already own the maximum ${MAX_COPIES} copies of ${getCard(offer.cardId).name}.`);
  }
  if ((profile.coins || 0) < offer.price) {
    throw new Error(`You need ${offer.price} coins for today's shop card.`);
  }
  return {
    profile: {
      ...profile,
      coins: profile.coins - offer.price,
      xp: (profile.xp || 0) + 10,
      collection: { ...profile.collection, [offer.cardId]: owned + 1 },
      shop: { date: offer.dateKey, cardId: offer.cardId },
    },
    offer,
  };
}

/** Preview today's login gift and streak without mutating the profile. */
export function getDailyLoginReward(profile, date = new Date()) {
  const key = resolveDateKey(date);
  const login = profile?.login || { lastDate: '', streak: 0, best: 0 };
  if (login.lastDate === key) {
    return {
      alreadyClaimed: true,
      reward: 0,
      streak: login.streak || 0,
      nextStreak: login.streak || 0,
    };
  }
  let streak = 1;
  if (login.lastDate) {
    const prev = new Date(`${login.lastDate}T00:00:00`);
    const cur = new Date(`${key}T00:00:00`);
    const days = Math.round((cur.getTime() - prev.getTime()) / 86400000);
    if (days === 1) streak = (login.streak || 0) + 1;
  }
  return {
    alreadyClaimed: false,
    reward: 20 + Math.min(streak, 7) * 5,
    streak,
    nextStreak: streak,
  };
}

/** Record a new day's login and bump the streak; grants a small daily coin gift. */
export function recordDailyLogin(profile, date = new Date()) {
  const key = resolveDateKey(date);
  const login = profile.login || { lastDate: '', streak: 0, best: 0 };
  if (login.lastDate === key) return profile;
  const info = getDailyLoginReward(profile, date);
  return {
    ...profile,
    coins: (profile.coins || 0) + info.reward,
    xp: (profile.xp || 0) + 10,
    login: {
      lastDate: key,
      streak: info.streak,
      best: Math.max(login.best || 0, info.streak),
    },
  };
}

// ---------------------------------------------------------------------------
// Weekly quests
// ---------------------------------------------------------------------------

export function ensureWeekly(profile, date = new Date()) {
  const key = weekKeyForDate(date);
  const current = profile.weekly || starterWeekly();
  if (current.weekKey === key) return profile;
  return { ...profile, weekly: starterWeekly(key) };
}

export function getWeeklyState(profile, date = new Date()) {
  const key = weekKeyForDate(date);
  const weekly = profile.weekly || starterWeekly();
  const fresh = weekly.weekKey !== key;
  const progress = fresh
    ? { wins: 0, spells: 0, bosses: 0, packs: 0 }
    : { ...weekly.progress };
  const claimed = fresh ? [] : [...(weekly.claimed || [])];
  return {
    weekKey: key,
    progress,
    claimed,
    quests: WEEKLY_QUESTS.map((quest) => {
      const value = progress[quest.metric] || 0;
      return {
        ...quest,
        reward: quest.coins,
        progress: Math.min(value, quest.target),
        complete: value >= quest.target,
        claimed: claimed.includes(quest.id),
      };
    }),
  };
}

export function claimWeeklyQuestReward(profile, questId, date = new Date()) {
  const quest = WEEKLY_QUEST_BY_ID[questId];
  if (!quest) throw new Error('Unknown weekly quest.');
  const withWeekly = ensureWeekly(profile, date);
  const value = withWeekly.weekly.progress[quest.metric] || 0;
  if (value < quest.target) throw new Error('Weekly quest is not complete yet.');
  if ((withWeekly.weekly.claimed || []).includes(quest.id)) {
    throw new Error('Weekly quest reward already claimed.');
  }
  return {
    ...withWeekly,
    coins: (withWeekly.coins || 0) + (quest.coins || 0),
    dust: (withWeekly.dust || 0) + (quest.dust || 0),
    xp: (withWeekly.xp || 0) + 50,
    weekly: {
      ...withWeekly.weekly,
      claimed: [...(withWeekly.weekly.claimed || []), quest.id],
    },
  };
}

// ---------------------------------------------------------------------------
// Wishlist, collection progress & favorite decks
// ---------------------------------------------------------------------------

export function getWishlistCraftSummary(profile) {
  const wishlist = (profile?.wishlist || []).filter((id) => CARDS[id]);
  const collection = profile?.collection || {};
  const items = [];
  let missing = 0;
  let cost = 0;
  for (const id of wishlist) {
    const card = CARDS[id];
    const owned = collection[id] || 0;
    const need = Math.max(0, MAX_COPIES - owned);
    if (need <= 0) continue;
    const unit = CRAFT_COST[card.rarity] || 0;
    const total = unit * need;
    items.push({ id, need, cost: total });
    missing += need;
    cost += total;
  }
  return {
    missing,
    cost,
    items,
    affordable: (profile?.dust || 0) >= cost,
  };
}

export function craftWishlistMissing(profile) {
  const summary = getWishlistCraftSummary(profile);
  if (summary.missing === 0) throw new Error('Your wishlist has no missing copies to craft.');
  if ((profile.dust || 0) < summary.cost) {
    throw new Error(`You need ${summary.cost - (profile.dust || 0)} more dust to craft your wishlist.`);
  }
  let next = profile;
  const crafted = [];
  let spent = 0;
  for (const item of summary.items) {
    for (let i = 0; i < item.need; i += 1) {
      const res = craftCard(next, item.id);
      next = res.profile;
      spent += res.spent;
      crafted.push(item.id);
    }
  }
  return { profile: next, crafted, spent };
}

export function getCollectionRarityProgress(profile) {
  const collection = profile?.collection || {};
  const out = {};
  for (const rarity of RARITY_ORDER) {
    out[rarity] = { total: 0, owned: 0 };
  }
  for (const card of Object.values(CARDS)) {
    const bucket = out[card.rarity];
    if (!bucket) continue;
    bucket.total += 1;
    if ((collection[card.id] || 0) > 0) bucket.owned += 1;
  }
  return out;
}

export function toggleFavoriteDeck(profile, deckId) {
  if (!profile.decks?.some((d) => d.id === deckId)) return profile;
  const current = Array.isArray(profile.favoriteDecks) ? profile.favoriteDecks : [];
  const next = current.includes(deckId)
    ? current.filter((id) => id !== deckId)
    : [...current, deckId].slice(-50);
  return { ...profile, favoriteDecks: next };
}

// ---------------------------------------------------------------------------
// Profile helpers (XP, history, settings, cosmetics)
// ---------------------------------------------------------------------------

export function addXp(profile, amount) {
  const gain = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
  if (gain <= 0) return profile;
  return { ...profile, xp: (profile.xp || 0) + gain };
}

export function recordMatch(profile, entry) {
  const raw = entry && typeof entry === 'object' ? entry : {};
  const item = {
    mode: typeof raw.mode === 'string' ? raw.mode : 'casual',
    won: !!raw.won,
    turns: Number.isFinite(raw.turns) ? Math.max(0, Math.floor(raw.turns)) : 0,
    deckName: typeof raw.deckName === 'string' ? raw.deckName.slice(0, 40) : '',
    opponentName: typeof raw.opponentName === 'string' ? raw.opponentName.slice(0, 40) : '',
    maxHit: Number.isFinite(raw.maxHit) ? Math.max(0, Math.floor(raw.maxHit)) : 0,
    deckId: typeof raw.deckId === 'string' ? raw.deckId.slice(0, 40) : '',
    playerType: typeof raw.playerType === 'string' ? raw.playerType : '',
    opponentType: typeof raw.opponentType === 'string' ? raw.opponentType : '',
    log: Array.isArray(raw.log)
      ? raw.log.slice(-20).map((line) => String(line).slice(0, 220))
      : [],
    timestamp: typeof raw.timestamp === 'string' ? raw.timestamp : new Date().toISOString(),
  };
  return {
    ...profile,
    history: [...(profile.history || []), item].slice(-HISTORY_LIMIT),
    stats: {
      ...(profile.stats || {}),
      bestHit: Math.max(profile.stats?.bestHit || 0, item.maxHit),
    },
  };
}

export function setLeader(profile, leaderId) {
  return { ...profile, leaderId: normalizeLeaderId(leaderId) };
}

export function setDeckLeader(profile, deckId, leaderId) {
  const clean = normalizeLeaderId(leaderId);
  if (!profile.decks.some((d) => d.id === deckId)) return profile;
  return {
    ...profile,
    decks: profile.decks.map((d) => (d.id === deckId ? { ...d, leaderId: clean } : d)),
  };
}

export function setAiDifficulty(profile, difficulty) {
  return {
    ...profile,
    settings: { ...(profile.settings || {}), aiDifficulty: normalizeAiDifficulty(difficulty) },
  };
}

export function setCardBack(profile, cardBack) {
  const level = levelInfo(profile.xp || 0).level;
  const allowed = new Set(unlockedCardBacks(level).map((c) => c.id));
  for (const id of profile.bonusCardBacks || []) allowed.add(id);
  if (!allowed.has(cardBack)) return profile;
  return { ...profile, cardBack };
}

export function setTheme(profile, theme) {
  const level = levelInfo(profile.xp || 0).level;
  const allowed = new Set(unlockedThemes(level).map((t) => t.id));
  for (const id of profile.bonusThemes || []) allowed.add(id);
  if (!allowed.has(theme)) return profile;
  return { ...profile, theme };
}

/** Buy a coin-only cosmetic (card back or theme) from the shop. */
export function buyCosmetic(profile, itemId) {
  const item = COSMETIC_SHOP.find((i) => i.id === itemId);
  if (!item) throw new Error('Unknown cosmetic.');
  const level = levelInfo(profile.xp || 0).level;
  const owned =
    item.kind === 'cardBack'
      ? unlockedCardBacks(level).some((c) => c.id === item.id) ||
        (profile.bonusCardBacks || []).includes(item.id)
      : unlockedThemes(level).some((t) => t.id === item.id) ||
        (profile.bonusThemes || []).includes(item.id);
  if (owned) throw new Error('You already own that cosmetic.');
  if ((profile.coins || 0) < item.cost) {
    throw new Error(`You need ${item.cost} coins for ${item.name}.`);
  }
  const next = { ...profile, coins: (profile.coins || 0) - item.cost };
  if (item.kind === 'cardBack') {
    next.bonusCardBacks = [...new Set([...(profile.bonusCardBacks || []), item.id])];
  } else {
    next.bonusThemes = [...new Set([...(profile.bonusThemes || []), item.id])];
  }
  return { profile: next, item, spent: item.cost };
}

// ---------------------------------------------------------------------------
// Deck validation & editing
// ---------------------------------------------------------------------------

/**
 * Check whether a deck list is legal and affordable from the collection.
 * A legal deck has exactly 6 bosses + 5 spells + 1 terrain, at most 2 copies of
 * each card, and never more copies than the player owns.
 */
export function validateDeck(cards, collection = {}) {
  const counts = {};
  for (const id of cards) counts[id] = (counts[id] || 0) + 1;

  const errors = [];
  let bossCount = 0;
  let spellCount = 0;
  let terrainCount = 0;
  for (const [id, n] of Object.entries(counts)) {
    const card = CARDS[id];
    if (!card) {
      errors.push('This deck contains an unknown card.');
      continue;
    }
    if (card.kind === 'boss') bossCount += n;
    else if (card.kind === 'spell') spellCount += n;
    else if (card.kind === 'terrain') terrainCount += n;
  }

  if (bossCount !== DECK_BOSSES) {
    const diff = DECK_BOSSES - bossCount;
    errors.push(
      diff > 0
        ? `Add ${diff} more boss${diff === 1 ? '' : 'es'} (a deck needs ${DECK_BOSSES}).`
        : `Remove ${-diff} boss${diff === -1 ? '' : 'es'} (a deck needs ${DECK_BOSSES}).`,
    );
  }
  if (spellCount !== DECK_SPELLS) {
    const diff = DECK_SPELLS - spellCount;
    errors.push(
      diff > 0
        ? `Add ${diff} more spell${diff === 1 ? '' : 's'} (a deck needs ${DECK_SPELLS}).`
        : `Remove ${-diff} spell${diff === -1 ? '' : 's'} (a deck needs ${DECK_SPELLS}).`,
    );
  }
  if (terrainCount !== DECK_TERRAINS) {
    const diff = DECK_TERRAINS - terrainCount;
    errors.push(
      diff > 0
        ? `Add ${diff} more terrain (a deck needs ${DECK_TERRAINS}).`
        : `Remove ${-diff} terrain card${-diff === 1 ? '' : 's'} (a deck needs ${DECK_TERRAINS}).`,
    );
  }

  for (const [id, n] of Object.entries(counts)) {
    const card = CARDS[id];
    if (!card) continue;
    if (n > MAX_COPIES) {
      errors.push(`You can include at most ${MAX_COPIES} copies of ${card.name}.`);
    }
    const owned = collection[id] || 0;
    if (n > owned) {
      errors.push(
        owned === 0
          ? card.kind === 'boss'
            ? `You don't own ${card.name} — find it in expansion packs.`
            : `You don't own ${card.name} — craft it in the Collection tab.`
          : `You only own ${owned} cop${owned === 1 ? 'y' : 'ies'} of ${card.name}.`,
      );
    }
  }

  return { valid: errors.length === 0, errors, bossCount, spellCount, terrainCount };
}

/** Can one more copy of cardId be added to this deck list? */
export function canAddCard(cards, cardId, collection = {}) {
  const card = CARDS[cardId];
  if (!card) return { ok: false, reason: 'Unknown card.' };

  let bosses = 0;
  let spells = 0;
  let terrains = 0;
  let current = 0;
  for (const id of cards) {
    if (id === cardId) current += 1;
    const kind = CARDS[id]?.kind;
    if (kind === 'boss') bosses += 1;
    else if (kind === 'spell') spells += 1;
    else if (kind === 'terrain') terrains += 1;
  }

  const owned = collection[cardId] || 0;
  if (owned === 0) {
    return {
      ok: false,
      reason:
        card.kind === 'boss'
          ? `You don't own ${card.name} — find it in expansion packs.`
          : `You don't own ${card.name} — craft it in the Collection tab.`,
    };
  }
  if (current >= MAX_COPIES) {
    return { ok: false, reason: `You can include at most ${MAX_COPIES} copies of ${card.name}.` };
  }
  if (current >= owned) {
    return {
      ok: false,
      reason: `You only own ${owned} cop${owned === 1 ? 'y' : 'ies'} of ${card.name}.`,
    };
  }
  if (card.kind === 'boss' && bosses >= DECK_BOSSES) {
    return { ok: false, reason: `A deck can only hold ${DECK_BOSSES} bosses.` };
  }
  if (card.kind === 'spell' && spells >= DECK_SPELLS) {
    return { ok: false, reason: `A deck can only hold ${DECK_SPELLS} spells.` };
  }
  if (card.kind === 'terrain' && terrains >= DECK_TERRAINS) {
    return { ok: false, reason: `A deck can only hold ${DECK_TERRAINS} terrain card.` };
  }
  return { ok: true, reason: null };
}

function nextDeckId(profile) {
  let n = profile.decks.length + 1;
  let id = `deck-${n}`;
  while (profile.decks.some((d) => d.id === id)) {
    n += 1;
    id = `deck-${n}`;
  }
  return id;
}

export function createDeck(profile, name = null) {
  if (profile.decks.length >= MAX_DECKS) return profile;
  const deck = {
    id: nextDeckId(profile),
    name: name || `Deck ${profile.decks.length + 1}`,
    leaderId: normalizeLeaderId(profile.leaderId),
    cards: [],
  };
  return { ...profile, decks: [...profile.decks, deck] };
}

export function duplicateDeck(profile, deckId) {
  if (profile.decks.length >= MAX_DECKS) return profile;
  const source = profile.decks.find((d) => d.id === deckId);
  if (!source) return profile;
  const suffix = ' Copy';
  const copyName = `${String(source.name || 'Deck').slice(0, 24 - suffix.length)}${suffix}`;
  const copy = {
    id: nextDeckId(profile),
    name: copyName,
    leaderId: normalizeLeaderId(source.leaderId),
    cards: [...source.cards],
  };
  return { ...profile, decks: [...profile.decks, copy] };
}

export function renameDeck(profile, deckId, name) {
  const clean = String(name).slice(0, 24);
  return {
    ...profile,
    decks: profile.decks.map((d) => (d.id === deckId ? { ...d, name: clean } : d)),
  };
}

export function deleteDeck(profile, deckId) {
  if (profile.decks.length <= 1) return profile;
  const decks = profile.decks.filter((d) => d.id !== deckId);
  let activeDeckId = profile.activeDeckId;
  if (!decks.some((d) => d.id === activeDeckId)) {
    const valid = decks.find((d) => validateDeck(d.cards, profile.collection).valid);
    activeDeckId = (valid || decks[0]).id;
  }
  return { ...profile, decks, activeDeckId };
}

export function setActiveDeck(profile, deckId) {
  const deck = profile.decks.find((d) => d.id === deckId);
  if (!deck) return profile;
  if (!validateDeck(deck.cards, profile.collection).valid) return profile;
  return { ...profile, activeDeckId: deckId };
}

export function setDeckCards(profile, deckId, cards) {
  return {
    ...profile,
    decks: profile.decks.map((d) => (d.id === deckId ? { ...d, cards: [...cards] } : d)),
  };
}

export function getValidDecks(profile) {
  return profile.decks.filter((d) => validateDeck(d.cards, profile.collection).valid);
}

function validateShareCards(body) {
  if (!body) throw new Error('That deck code is empty.');
  const cards = body.split('.').map((id) => id.trim()).filter(Boolean);
  if (cards.length === 0) throw new Error('That deck code is empty.');
  for (const id of cards) {
    if (!CARDS[id]) throw new Error('That deck code contains an unknown card.');
  }
  const ownership = {};
  for (const id of cards) ownership[id] = MAX_COPIES;
  const check = validateDeck(cards, ownership);
  if (!check.valid) throw new Error(check.errors[0]);
  return cards;
}

/**
 * Encode a deck's card list into a shareable code. When a leaderId is supplied
 * the code is RB2:<leaderId>:<cards...> so imports keep the deck's Raid Leader;
 * without a leaderId it stays RB1:<cards...> for backwards compatibility.
 */
export function encodeDeckCode(cards, leaderId = null) {
  if (!Array.isArray(cards) || cards.length === 0) throw new Error('No deck to share.');
  for (const id of cards) {
    if (!CARDS[id]) throw new Error('This deck contains an unknown card.');
  }
  if (leaderId && LEADER_BY_ID[leaderId]) {
    return `RB2:${leaderId}:${cards.join('.')}`;
  }
  return `RB1:${cards.join('.')}`;
}

/** Decode a share code into `{ cards, leaderId }`, supporting both RB1 and RB2 codes. */
export function decodeDeckShare(raw) {
  const text = String(raw || '').trim();
  if (text.startsWith('RB2:')) {
    const rest = text.slice(4);
    const sep = rest.indexOf(':');
    if (sep < 0) throw new Error('That is not a valid Raidbound deck code.');
    const leaderId = rest.slice(0, sep).trim();
    if (!LEADER_BY_ID[leaderId]) {
      throw new Error('That deck code has an unknown Raid Leader.');
    }
    const cards = validateShareCards(rest.slice(sep + 1).trim());
    return { cards, leaderId };
  }
  if (!text.startsWith('RB1:')) {
    throw new Error('That is not a valid Raidbound deck code.');
  }
  const cards = validateShareCards(text.slice(4).trim());
  return { cards, leaderId: null };
}

/** Decode and structurally validate a share code, returning just the card list. */
export function decodeDeckCode(raw) {
  return decodeDeckShare(raw).cards;
}

/** Convert a saved deck into the shape the game engine / AI presets use. */
export function deckToBattleDeck(deck) {
  const bosses = [];
  const spells = [];
  let terrain = null;
  for (const id of deck.cards) {
    const card = CARDS[id];
    if (!card) continue;
    if (card.kind === 'boss') bosses.push(id);
    else if (card.kind === 'spell') spells.push(id);
    else if (card.kind === 'terrain' && !terrain) terrain = id;
  }
  return {
    id: deck.id,
    name: deck.name || 'Deck',
    leaderId: normalizeLeaderId(deck.leaderId),
    bosses,
    spells,
    terrain,
  };
}

/** Convert a preset deck (from data/decks.js) into the same battle shape. */
export function presetToBattleDeck(preset) {
  return {
    id: preset.id,
    name: preset.name,
    leaderId: preset.leaderId || null,
    bosses: [...preset.bosses],
    spells: [...preset.spells],
    terrain: preset.terrain || null,
  };
}

// ---------------------------------------------------------------------------
// Daily rewards & quests
// ---------------------------------------------------------------------------

export function todayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveDateKey(date) {
  return typeof date === 'string' ? date : todayKey(date || new Date());
}

/** Make sure the daily quests are for the current day (resets progress/claimed). */
export function ensureDaily(profile, date = new Date()) {
  const key = resolveDateKey(date);
  const current = profile.daily || starterDaily();
  if (current.questDate === key) return profile;
  return {
    ...profile,
    daily: {
      lastPackDate: current.lastPackDate || '',
      questDate: key,
      questIds: DAILY_QUESTS.map((q) => q.id),
      rerollUsed: false,
      progress: { wins: 0, spells: 0, bosses: 0, packs: 0 },
      claimed: [],
    },
  };
}

/** Read-only view of today's free pack availability and quest progress. */
export function getDailyState(profile, date = new Date()) {
  const key = resolveDateKey(date);
  const daily = profile.daily || starterDaily();
  const fresh = daily.questDate !== key;
  const progress = fresh
    ? { wins: 0, spells: 0, bosses: 0, packs: 0 }
    : { ...daily.progress };
  const claimed = fresh ? [] : [...(daily.claimed || [])];
  const validIds = Array.isArray(daily.questIds)
    ? daily.questIds.filter((id) => DAILY_QUEST_BY_ID[id])
    : [];
  const questIds =
    !fresh && validIds.length === DAILY_QUESTS.length
      ? validIds
      : DAILY_QUESTS.map((q) => q.id);
  return {
    todayKey: key,
    packAvailable: (daily.lastPackDate || '') !== key,
    progress,
    claimed,
    rerollUsed: fresh ? false : !!daily.rerollUsed,
    quests: questIds.map((id) => {
      const quest = DAILY_QUEST_BY_ID[id] || DAILY_QUESTS[0];
      const value = progress[quest.metric] || 0;
      return {
        ...quest,
        progress: Math.min(value, quest.target),
        complete: value >= quest.target,
        claimed: claimed.includes(quest.id),
      };
    }),
  };
}

export function recordQuestProgress(profile, metric, amount = 1, date = new Date()) {
  const dailyMetric = DAILY_QUESTS.some((q) => q.metric === metric);
  const weeklyMetric = WEEKLY_QUESTS.some((q) => q.metric === metric);
  if (!dailyMetric && !weeklyMetric) return profile;
  let next = profile;
  if (dailyMetric) {
    const withDaily = ensureDaily(next, date);
    const current = withDaily.daily.progress[metric] || 0;
    next = {
      ...withDaily,
      daily: {
        ...withDaily.daily,
        progress: { ...withDaily.daily.progress, [metric]: current + amount },
      },
    };
  }
  if (weeklyMetric) {
    const withWeekly = ensureWeekly(next, date);
    const current = withWeekly.weekly.progress[metric] || 0;
    next = {
      ...withWeekly,
      weekly: {
        ...withWeekly.weekly,
        progress: { ...withWeekly.weekly.progress, [metric]: current + amount },
      },
    };
  }
  return next;
}

export function claimQuestReward(profile, questId, date = new Date()) {
  const quest = DAILY_QUEST_BY_ID[questId];
  if (!quest) throw new Error('Unknown quest.');
  const withDaily = ensureDaily(profile, date);
  const value = withDaily.daily.progress[quest.metric] || 0;
  if (value < quest.target) throw new Error('Quest is not complete yet.');
  if ((withDaily.daily.claimed || []).includes(quest.id)) {
    throw new Error('Quest reward already claimed.');
  }
  return {
    ...withDaily,
    coins: withDaily.coins + quest.reward,
    daily: {
      ...withDaily.daily,
      claimed: [...(withDaily.daily.claimed || []), quest.id],
    },
  };
}

/** Reroll one active daily quest (once per local calendar day). */
export function rerollDailyQuest(profile, questId, date = new Date(), rng = Math.random) {
  const withDaily = ensureDaily(profile, date);
  if (withDaily.daily.rerollUsed) {
    throw new Error('You can only reroll one quest per day.');
  }
  const key = resolveDateKey(date);
  const daily = getDailyState(withDaily, date);
  const idx = daily.quests.findIndex((q) => q.id === questId);
  if (idx < 0) throw new Error('That quest is not active today.');
  if (daily.quests[idx].claimed) throw new Error('That quest reward is already claimed.');
  const activeIds = daily.quests.map((q) => q.id);
  const options = DAILY_QUEST_POOL.filter((q) => !activeIds.includes(q.id));
  if (options.length === 0) throw new Error('No alternative quests are available.');
  const pick = options[Math.min(options.length - 1, Math.floor(rng() * options.length))];
  const newIds = [...activeIds];
  newIds[idx] = pick.id;
  return {
    profile: {
      ...withDaily,
      daily: {
        ...withDaily.daily,
        questDate: key,
        questIds: newIds,
        rerollUsed: true,
        progress: { ...(withDaily.daily.progress || {}) },
        claimed: (withDaily.daily.claimed || []).filter((id) => id !== pick.id),
      },
    },
    quest: pick,
  };
}

// ---------------------------------------------------------------------------
// Crafting & dusting (extra copies beyond 2 become Arcane Dust)
// ---------------------------------------------------------------------------

export function getExtrasSummary(profile) {
  let copies = 0;
  let dust = 0;
  for (const [id, count] of Object.entries(profile.collection || {})) {
    const card = CARDS[id];
    if (!card) continue;
    const extras = Math.max(0, count - MAX_COPIES);
    if (extras > 0) {
      copies += extras;
      dust += (DUST_VALUES[card.rarity] || 0) * extras;
    }
  }
  return { copies, dust };
}

export function dustExtras(profile, cardId) {
  const card = CARDS[cardId];
  if (!card) throw new Error('Unknown card.');
  const owned = profile.collection?.[cardId] || 0;
  const extras = Math.max(0, owned - MAX_COPIES);
  if (extras === 0) throw new Error('No extra copies to dust.');
  const gained = (DUST_VALUES[card.rarity] || 0) * extras;
  const stats = profile.stats || {};
  return {
    profile: {
      ...profile,
      dust: (profile.dust || 0) + gained,
      collection: { ...profile.collection, [cardId]: owned - extras },
      xp: (profile.xp || 0) + extras * 2,
      stats: { ...stats, cardsDusted: (stats.cardsDusted || 0) + extras },
    },
    gained,
    dusted: extras,
  };
}

export function dustAllExtras(profile) {
  const summary = getExtrasSummary(profile);
  if (summary.copies === 0) return { profile, gained: 0, dusted: 0 };
  const collection = { ...profile.collection };
  for (const [id, count] of Object.entries(collection)) {
    if (CARDS[id] && count > MAX_COPIES) collection[id] = MAX_COPIES;
  }
  const stats = profile.stats || {};
  return {
    profile: {
      ...profile,
      dust: (profile.dust || 0) + summary.dust,
      collection,
      xp: (profile.xp || 0) + summary.copies * 2,
      stats: { ...stats, cardsDusted: (stats.cardsDusted || 0) + summary.copies },
    },
    gained: summary.dust,
    dusted: summary.copies,
  };
}

export function craftCard(profile, cardId) {
  const card = CARDS[cardId];
  if (!card) throw new Error('Unknown card.');
  const owned = profile.collection?.[cardId] || 0;
  if (owned >= MAX_COPIES) {
    throw new Error(`You already own the maximum ${MAX_COPIES} copies of ${card.name}.`);
  }
  const cost = CRAFT_COST[card.rarity] || 0;
  const dust = profile.dust || 0;
  if (dust < cost) {
    throw new Error(`You need ${cost - dust} more dust to craft ${card.name}.`);
  }
  const stats = profile.stats || {};
  return {
    profile: {
      ...profile,
      dust: dust - cost,
      collection: { ...profile.collection, [cardId]: owned + 1 },
      xp: (profile.xp || 0) + 5,
      stats: { ...stats, cardsCrafted: (stats.cardsCrafted || 0) + 1 },
    },
    spent: cost,
  };
}

// ---------------------------------------------------------------------------
// Pack contents & opening
// ---------------------------------------------------------------------------

// Expansion packs contain 6 bosses: 5 from the chosen expansion using standard
// odds, plus 1 wildcard boss from any expansion that is always Rare or better.
// The Random Pack is not tied to an expansion: 6 bosses at standard odds from
// any expansion, plus the same Rare+ wildcard, for 7 cards at the same price.
// Spells and terrain cards are crafted only (not found in packs).
const EXPANSION_SLOT_WEIGHTS = { common: 70, rare: 24, epic: 5, legendary: 1 };
const WILDCARD_WEIGHTS = { rare: 72, epic: 23, legendary: 5 };

function packPoolsFor(expansionId) {
  if (expansionId === RANDOM_PACK_ID) return BOSS_POOLS;
  return EXPANSION_BOSS_POOLS[expansionId] || null;
}

function pickRarity(weights, pools, rng) {
  const options = RARITY_ORDER.filter((r) => (pools[r]?.length ?? 0) > 0 && weights[r] > 0);
  const total = options.reduce((sum, r) => sum + weights[r], 0);
  let roll = rng() * total;
  for (const r of options) {
    roll -= weights[r];
    if (roll < 0) return r;
  }
  return options[options.length - 1];
}

function pickCard(poolIds, collection, rng, duplicateProtection = true) {
  // Soft-duplicate protection: prefer cards the player owns fewer than 2 of.
  if (!duplicateProtection) {
    return poolIds[Math.min(poolIds.length - 1, Math.floor(rng() * poolIds.length))];
  }
  const preferred = poolIds.filter((id) => (collection[id] || 0) < MAX_COPIES);
  const pool = preferred.length ? preferred : poolIds;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

/**
 * Roll the boss card ids in a pack. Expansion packs have 5 bosses from the
 * chosen expansion + 1 Rare+ wildcard; the Random Pack has 6 bosses from any
 * expansion + 1 Rare+ wildcard (7 cards for the same price).
 * `profile.stats.packsSinceLegendary` drives the legendary pity timer (a
 * legendary is forced on the 20th pack's wildcard slot).
 */
export function generatePack(
  profile,
  expansionId = 'classic',
  rng = Math.random,
  options = {},
) {
  const pools = packPoolsFor(expansionId);
  if (!pools) throw new Error('Unknown expansion pack.');
  const isRandomPack = expansionId === RANDOM_PACK_ID;
  const standardSlots = isRandomPack ? RANDOM_PACK_SLOTS : PACK_EXPANSION_SLOTS;
  const collection = profile.collection || {};
  const duplicateProtection =
    options.duplicateProtection ??
    profile.settings?.duplicateProtection !== false;
  const sinceLegendary = profile.stats?.packsSinceLegendary || 0;
  const pityPack = sinceLegendary + 1 >= LEGENDARY_PITY;
  const cards = [];

  for (let i = 0; i < standardSlots; i += 1) {
    const rarity = pickRarity(EXPANSION_SLOT_WEIGHTS, pools, rng);
    cards.push(pickCard(pools[rarity], collection, rng, duplicateProtection));
  }

  const wildcardRarity = pityPack ? 'legendary' : pickRarity(WILDCARD_WEIGHTS, BOSS_POOLS, rng);
  cards.push(pickCard(BOSS_POOLS[wildcardRarity], collection, rng, duplicateProtection));

  return cards;
}

function addPackCards(profile, ids) {
  const sinceLegendary = profile.stats?.packsSinceLegendary || 0;
  const collection = { ...profile.collection };
  const cards = ids.map((id) => {
    const before = collection[id] || 0;
    const after = before + 1;
    collection[id] = after;
    return { id, isNew: before === 0, copiesBefore: before, copiesAfter: after };
  });

  const gotLegendary = cards.some((c) => getCard(c.id).rarity === 'legendary');
  const stats = profile.stats || {};
  return {
    profile: {
      ...profile,
      xp: (profile.xp || 0) + 10,
      collection,
      stats: {
        ...stats,
        wins: stats.wins || 0,
        losses: stats.losses || 0,
        packsOpened: (stats.packsOpened || 0) + 1,
        packsSinceLegendary: gotLegendary ? 0 : sinceLegendary + 1,
      },
    },
    cards,
  };
}

function bumpPackQuest(profile) {
  const daily = profile.daily;
  return {
    ...profile,
    daily: {
      ...daily,
      progress: { ...daily.progress, packs: (daily.progress.packs || 0) + 1 },
    },
  };
}

/**
 * Buy and open one pack: deducts coins, adds cards to the collection and
 * returns the updated profile plus per-card reveal info.
 */
export function openPack(profile, expansionId = 'classic', rng = Math.random, date = new Date()) {
  if (profile.coins < PACK_COST) {
    throw new Error(`You need ${PACK_COST} coins to open a pack.`);
  }
  if (!packPoolsFor(expansionId)) throw new Error('Unknown expansion pack.');
  const withDaily = ensureDaily(profile, date);
  const ids = generatePack(withDaily, expansionId, rng);
  const applied = addPackCards(withDaily, ids);
  return {
    profile: {
      ...bumpPackQuest(applied.profile),
      coins: withDaily.coins - PACK_COST,
    },
    cards: applied.cards,
  };
}

/** Claim today's free booster pack (once per local calendar day). */
export function claimDailyPack(
  profile,
  expansionId = 'classic',
  rng = Math.random,
  date = new Date(),
) {
  const key = resolveDateKey(date);
  const withDaily = ensureDaily(profile, date);
  if ((withDaily.daily.lastPackDate || '') === key) {
    throw new Error("You already claimed today's free pack.");
  }
  if (!packPoolsFor(expansionId)) throw new Error('Unknown expansion pack.');
  const ids = generatePack(withDaily, expansionId, rng);
  const applied = addPackCards(withDaily, ids);
  const bumped = bumpPackQuest(applied.profile);
  return {
    profile: {
      ...bumped,
      daily: { ...bumped.daily, lastPackDate: key },
    },
    cards: applied.cards,
  };
}

// ---------------------------------------------------------------------------
// Battle rewards
// ---------------------------------------------------------------------------

export function recordGameResult(profile, winner, date = new Date(), meta = {}) {
  const won = winner === 'player';
  const coinsEarned = won ? WIN_REWARD : LOSS_REWARD;
  const withDaily = ensureDaily(profile, date);
  const stats = withDaily.stats || {};
  const maxHit = Number.isFinite(meta?.maxHit) ? Math.max(0, Math.floor(meta.maxHit)) : 0;
  return {
    profile: {
      ...withDaily,
      coins: withDaily.coins + coinsEarned,
      xp: (withDaily.xp || 0) + (won ? 60 : 30),
      stats: {
        ...stats,
        wins: (stats.wins || 0) + (won ? 1 : 0),
        losses: (stats.losses || 0) + (won ? 0 : 1),
        packsOpened: stats.packsOpened || 0,
        packsSinceLegendary: stats.packsSinceLegendary || 0,
        bestHit: Math.max(stats.bestHit || 0, maxHit),
      },
      daily: {
        ...withDaily.daily,
        progress: {
          ...withDaily.daily.progress,
          wins: (withDaily.daily.progress.wins || 0) + (won ? 1 : 0),
        },
      },
    },
    coinsEarned,
  };
}

// ---------------------------------------------------------------------------
// Save / load (localStorage)
// ---------------------------------------------------------------------------

/** Repair a parsed save so bad/missing fields fall back to safe defaults. */
function normalizeDaily(rawDaily, fallback) {
  const d = rawDaily && typeof rawDaily === 'object' ? rawDaily : {};
  const rawProgress = d.progress && typeof d.progress === 'object' ? d.progress : {};
  const num = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const validQuestIds = new Set(Object.keys(DAILY_QUEST_BY_ID));
  const rawQuestIds = Array.isArray(d.questIds)
    ? d.questIds.filter((id, i, arr) => validQuestIds.has(id) && arr.indexOf(id) === i)
    : [];
  const questIds =
    rawQuestIds.length === DAILY_QUESTS.length
      ? rawQuestIds
      : DAILY_QUESTS.map((q) => q.id);
  const activeQuestIds = new Set(questIds);
  const claimedPool = new Set(DAILY_QUEST_POOL.map((q) => q.id));
  const claimed = Array.isArray(d.claimed)
    ? [...new Set(d.claimed.filter((id) => claimedPool.has(id) && activeQuestIds.has(id)))]
    : [];
  return {
    lastPackDate: typeof d.lastPackDate === 'string' ? d.lastPackDate : fallback.lastPackDate,
    questDate: typeof d.questDate === 'string' ? d.questDate : fallback.questDate,
    questIds,
    rerollUsed: !!d.rerollUsed,
    progress: {
      wins: num(rawProgress.wins),
      spells: num(rawProgress.spells),
      bosses: num(rawProgress.bosses),
      packs: num(rawProgress.packs),
    },
    claimed,
  };
}

export function normalizeProfile(raw) {
  const base = createStarterProfile();
  if (!raw || typeof raw !== 'object') return base;
  // Version 2/3 saves can be migrated; anything older/unknown resets to the starter profile.
  if (raw.version !== SAVE_VERSION && raw.version !== 2 && raw.version !== 3 && raw.version !== 4) {
    return base;
  }

  const collection = {};
  if (raw.collection && typeof raw.collection === 'object') {
    for (const [id, count] of Object.entries(raw.collection)) {
      if (CARDS[id] && Number.isFinite(count) && count > 0) {
        collection[id] = Math.floor(count);
      }
    }
  }

  let decks = base.decks;
  if (Array.isArray(raw.decks) && raw.decks.length > 0) {
    const cleaned = raw.decks
      .filter((d) => d && typeof d.id === 'string' && Array.isArray(d.cards))
      .map((d) => ({
        id: d.id,
        name: typeof d.name === 'string' ? d.name.slice(0, 24) : 'Deck',
        leaderId: normalizeLeaderId(d.leaderId || raw.leaderId || DEFAULT_LEADER_ID),
        cards: d.cards.filter((id) => typeof id === 'string' && CARDS[id]),
      }));
    if (cleaned.length > 0) decks = cleaned.slice(0, MAX_DECKS);
  }

  // Version 2/3 → 4 migration: grant starter terrains and add a default terrain to
  // existing decks so saved decks remain legal after terrain cards were introduced.
  if (raw.version < 4) {
    for (const id of STARTER_TERRAINS) {
      if ((collection[id] || 0) < 2) collection[id] = 2;
    }
    for (const d of decks) {
      if (!d.cards.some((id) => CARDS[id]?.kind === 'terrain')) {
        d.cards = [...d.cards, 'molten-core'];
      }
    }
  }

  let activeDeckId =
    typeof raw.activeDeckId === 'string' ? raw.activeDeckId : decks[0]?.id;
  if (!decks.some((d) => d.id === activeDeckId)) {
    const valid = decks.find((d) => validateDeck(d.cards, collection).valid);
    activeDeckId = (valid || decks[0]).id;
  }

  const rawStats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  const statNum = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const stats = {
    wins: statNum(rawStats.wins),
    losses: statNum(rawStats.losses),
    packsOpened: statNum(rawStats.packsOpened),
    packsSinceLegendary: statNum(rawStats.packsSinceLegendary),
    arenaRuns: statNum(rawStats.arenaRuns),
    arenaChampions: statNum(rawStats.arenaChampions),
    rushRuns: statNum(rawStats.rushRuns),
    rushBest: statNum(rawStats.rushBest),
    rushChampions: statNum(rawStats.rushChampions),
    cardsCrafted: statNum(rawStats.cardsCrafted),
    cardsDusted: statNum(rawStats.cardsDusted),
    bestHit: statNum(rawStats.bestHit),
    dailyClears: statNum(rawStats.dailyClears),
    dailyStreakBest: statNum(rawStats.dailyStreakBest),
    brawlClears: statNum(rawStats.brawlClears),
    crawlRuns: statNum(rawStats.crawlRuns),
    crawlBest: statNum(rawStats.crawlBest),
    crawlWins: statNum(rawStats.crawlWins),
    raidBossClears: statNum(rawStats.raidBossClears),
    tradesCompleted: statNum(rawStats.tradesCompleted),
    pvpWins: statNum(rawStats.pvpWins),
    pvpLosses: statNum(rawStats.pvpLosses),
    pvpStreak: statNum(rawStats.pvpStreak),
    pvpBestStreak: statNum(rawStats.pvpBestStreak),
  };
  const xp = statNum(raw.xp);
  const level = levelInfo(xp).level;
  const unlockedBacks = unlockedCardBacks(level).map((c) => c.id);
  const unlockedThemeIds = unlockedThemes(level).map((t) => t.id);
  const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const settings = {
    aiDifficulty: normalizeAiDifficulty(rawSettings.aiDifficulty),
    duplicateProtection: rawSettings.duplicateProtection !== false,
    highContrast: !!rawSettings.highContrast,
    largeText: !!rawSettings.largeText,
    reducedMotion: !!rawSettings.reducedMotion,
    foilEffects: rawSettings.foilEffects !== false,
  };
  const rawBonusBacks = Array.isArray(raw.bonusCardBacks) ? raw.bonusCardBacks : [];
  const shopBackIds = new Set(
    COSMETIC_SHOP.filter((i) => i.kind === 'cardBack').map((i) => i.id),
  );
  const shopThemeIds = new Set(
    COSMETIC_SHOP.filter((i) => i.kind === 'theme').map((i) => i.id),
  );
  const rewardExpansions = {};
  if (raw.expansionRewards && typeof raw.expansionRewards === 'object') {
    for (const [id, done] of Object.entries(raw.expansionRewards)) {
      if (EXPANSION_BOSS_POOLS[id] && done) rewardExpansions[id] = true;
    }
  }
  const hasRewardExpansion = Object.keys(rewardExpansions).length > 0;
  const rawRaidClearsEarly =
    raw.raidBosses && raw.raidBosses.cleared && typeof raw.raidBosses.cleared === 'object'
      ? raw.raidBosses.cleared
      : {};
  const hasAllRaidClears = RAID_BOSSES.every((r) => rawRaidClearsEarly[r.id]);
  const bonusCardBacks = [
    ...new Set([
      ...(hasRewardExpansion ? rawBonusBacks.filter((id) => id === 'collector') : []),
      ...(hasAllRaidClears ? rawBonusBacks.filter((id) => id === 'raid-breaker') : []),
      ...rawBonusBacks.filter((id) => shopBackIds.has(id)),
    ]),
  ];
  const rawBonusThemes = Array.isArray(raw.bonusThemes) ? raw.bonusThemes : [];
  const bonusThemes = [...new Set(rawBonusThemes.filter((id) => shopThemeIds.has(id)))];
  const allowedThemeIds = new Set([...unlockedThemeIds, ...bonusThemes]);
  const leaderId = normalizeLeaderId(raw.leaderId);
  const requestedBack = normalizeCardBack(raw.cardBack);
  const cardBack =
    unlockedBacks.includes(requestedBack) || bonusCardBacks.includes(requestedBack)
      ? requestedBack
      : DEFAULT_CARD_BACK;
  const theme = allowedThemeIds.has(normalizeTheme(raw.theme))
    ? normalizeTheme(raw.theme)
    : DEFAULT_THEME;
  const rawHistory = Array.isArray(raw.history) ? raw.history : [];
  const history = rawHistory
    .filter((h) => h && typeof h === 'object')
    .map((h) => ({
      mode: typeof h.mode === 'string' ? h.mode.slice(0, 20) : 'casual',
      won: !!h.won,
      turns: statNum(h.turns),
      deckName: typeof h.deckName === 'string' ? h.deckName.slice(0, 40) : '',
      opponentName: typeof h.opponentName === 'string' ? h.opponentName.slice(0, 40) : '',
      maxHit: statNum(h.maxHit),
      deckId: typeof h.deckId === 'string' ? h.deckId.slice(0, 40) : '',
      playerType: typeof h.playerType === 'string' ? h.playerType : '',
      opponentType: typeof h.opponentType === 'string' ? h.opponentType : '',
      log: Array.isArray(h.log)
        ? h.log.slice(-20).map((line) => String(line).slice(0, 220))
        : [],
      timestamp:
        typeof h.timestamp === 'string' && h.timestamp
          ? h.timestamp
          : new Date(0).toISOString(),
    }))
    .slice(-HISTORY_LIMIT);
  const dailyChallenge = {
    clearedDate:
      raw.dailyChallenge && typeof raw.dailyChallenge.clearedDate === 'string'
        ? raw.dailyChallenge.clearedDate
        : '',
  };
  const rawBrawl = raw.weeklyBrawl && typeof raw.weeklyBrawl === 'object' ? raw.weeklyBrawl : {};
  const brawlHistory = {};
  if (rawBrawl.history && typeof rawBrawl.history === 'object') {
    for (const [weekKey, modifierId] of Object.entries(rawBrawl.history)) {
      if (
        /^\d{4}-W\d{2}$/.test(weekKey) &&
        typeof modifierId === 'string' &&
        /^[a-z0-9-]{1,40}$/.test(modifierId)
      ) {
        brawlHistory[weekKey] = modifierId;
      }
    }
  }
  const weeklyBrawl = {
    clearedWeek: typeof rawBrawl.clearedWeek === 'string' ? rawBrawl.clearedWeek : '',
    history: brawlHistory,
  };
  const rawRaidBosses =
    raw.raidBosses && typeof raw.raidBosses === 'object' ? raw.raidBosses : {};
  const raidBossCleared = {};
  if (rawRaidBosses.cleared && typeof rawRaidBosses.cleared === 'object') {
    for (const [id, done] of Object.entries(rawRaidBosses.cleared)) {
      if (RAID_BOSS_BY_ID[id] && done) raidBossCleared[id] = true;
    }
  }
  const raidBossBestTurns = {};
  if (rawRaidBosses.bestTurns && typeof rawRaidBosses.bestTurns === 'object') {
    for (const [id, turns] of Object.entries(rawRaidBosses.bestTurns)) {
      if (RAID_BOSS_BY_ID[id] && Number.isFinite(turns) && turns > 0) {
        raidBossBestTurns[id] = Math.floor(turns);
      }
    }
  }
  const raidBosses = {
    cleared: raidBossCleared,
    bestTurns: raidBossBestTurns,
    allClearClaimed: !!rawRaidBosses.allClearClaimed || hasAllRaidClears,
  };
  const rawWeekly = raw.weekly && typeof raw.weekly === 'object' ? raw.weekly : {};
  const rawWeeklyProgress =
    rawWeekly.progress && typeof rawWeekly.progress === 'object' ? rawWeekly.progress : {};
  const weekly = {
    weekKey: typeof rawWeekly.weekKey === 'string' ? rawWeekly.weekKey : '',
    progress: {
      wins: statNum(rawWeeklyProgress.wins),
      spells: statNum(rawWeeklyProgress.spells),
      bosses: statNum(rawWeeklyProgress.bosses),
      packs: statNum(rawWeeklyProgress.packs),
    },
    claimed: Array.isArray(rawWeekly.claimed)
      ? [...new Set(rawWeekly.claimed.filter((id) => WEEKLY_QUEST_BY_ID[id]))]
      : [],
  };
  const deckIds = new Set(decks.map((d) => d.id));
  const favoriteDecks = Array.isArray(raw.favoriteDecks)
    ? [...new Set(raw.favoriteDecks.filter((id) => deckIds.has(id)))].slice(0, 50)
    : [];
  const rawPvp = raw.pvp && typeof raw.pvp === 'object' ? raw.pvp : {};
  const pvpRecorded = Array.isArray(rawPvp.recorded)
    ? [...new Set(
        rawPvp.recorded.filter(
          (id) => typeof id === 'string' && id.length > 0 && id.length <= 64,
        ),
      )].slice(-80)
    : [];
  const pvp = { recorded: pvpRecorded };
  const puzzleIds = new Set(PUZZLES.map((p) => p.id));
  const rawPuzzleSolved =
    raw.puzzles && raw.puzzles.solved && typeof raw.puzzles.solved === 'object'
      ? raw.puzzles.solved
      : {};
  const solvedPuzzles = {};
  for (const [id, done] of Object.entries(rawPuzzleSolved)) {
    if (puzzleIds.has(id) && done) solvedPuzzles[id] = true;
  }
  const weeklyClearedWeek =
    raw.puzzles && typeof raw.puzzles.weeklyClearedWeek === 'string'
      ? raw.puzzles.weeklyClearedWeek
      : '';
  const rawLogin = raw.login && typeof raw.login === 'object' ? raw.login : {};
  const login = {
    lastDate: typeof rawLogin.lastDate === 'string' ? rawLogin.lastDate : '',
    streak: statNum(rawLogin.streak),
    best: statNum(rawLogin.best),
  };
  const mastery = {};
  if (raw.mastery && typeof raw.mastery === 'object') {
    for (const [id, count] of Object.entries(raw.mastery)) {
      if (CARDS[id]?.kind === 'boss' && Number.isFinite(count) && count > 0) {
        mastery[id] = Math.floor(count);
      }
    }
  }
  const wishlist = Array.isArray(raw.wishlist)
    ? [...new Set(raw.wishlist.filter((id) => CARDS[id]))]
    : [];
  const expansionRewards = rewardExpansions;
  const shop = {
    date: typeof raw.shop?.date === 'string' ? raw.shop.date : '',
    cardId: typeof raw.shop?.cardId === 'string' && CARDS[raw.shop.cardId] ? raw.shop.cardId : '',
  };
  const lastReplay =
    raw.lastReplay &&
    typeof raw.lastReplay === 'object' &&
    raw.lastReplay.initial &&
    typeof raw.lastReplay.initial === 'object' &&
    Array.isArray(raw.lastReplay.actions)
      ? { initial: raw.lastReplay.initial, actions: raw.lastReplay.actions.slice(0, 400) }
      : null;

  const missionIds = new Set(CAMPAIGN_MISSION_IDS);
  const chapterIds = new Set(Object.keys(CAMPAIGN_CHAPTER_BY_ID));
  const rawCampaign = raw.campaign && typeof raw.campaign === 'object' ? raw.campaign : {};
  const cleared = {};
  if (rawCampaign.cleared && typeof rawCampaign.cleared === 'object') {
    for (const [id, done] of Object.entries(rawCampaign.cleared)) {
      if (missionIds.has(id) && done) cleared[id] = true;
    }
  }
  const chapterRewarded = {};
  if (rawCampaign.chapterRewarded && typeof rawCampaign.chapterRewarded === 'object') {
    for (const [id, done] of Object.entries(rawCampaign.chapterRewarded)) {
      if (chapterIds.has(id) && done) chapterRewarded[id] = true;
    }
  }
  const difficulty = {};
  if (rawCampaign.difficulty && typeof rawCampaign.difficulty === 'object') {
    for (const [id, value] of Object.entries(rawCampaign.difficulty)) {
      if (chapterIds.has(id) && (value === 'normal' || value === 'hard')) {
        difficulty[id] = value;
      }
    }
  }
  const stars = {};
  if (rawCampaign.stars && typeof rawCampaign.stars === 'object') {
    for (const [id, value] of Object.entries(rawCampaign.stars)) {
      if (missionIds.has(id) && Number.isFinite(value) && value >= 1) {
        stars[id] = Math.min(3, Math.floor(value));
      }
    }
  }

  const achievementIds = new Set(ACHIEVEMENTS.map((a) => a.id));
  const rawAchievements =
    raw.achievements && typeof raw.achievements === 'object' ? raw.achievements : {};
  const claimed = Array.isArray(rawAchievements.claimed)
    ? [...new Set(rawAchievements.claimed.filter((id) => achievementIds.has(id)))]
    : [];
  const unlockedTitles = ACHIEVEMENTS.filter(
    (a) => a.title && claimed.includes(a.id),
  ).map((a) => a.title);
  const safeTitle =
    typeof raw.activeTitle === 'string' && unlockedTitles.includes(raw.activeTitle)
      ? raw.activeTitle
      : '';

  return {
    version: SAVE_VERSION,
    coins: Number.isFinite(raw.coins) && raw.coins >= 0 ? Math.floor(raw.coins) : base.coins,
    dust: Number.isFinite(raw.dust) && raw.dust >= 0 ? Math.floor(raw.dust) : 0,
    stats,
    xp,
    settings,
    leaderId,
    cardBack,
    theme,
    bonusCardBacks,
    bonusThemes,
    history,
    collection: Object.keys(collection).length > 0 ? collection : base.collection,
    decks,
    activeDeckId,
    daily: normalizeDaily(raw.daily, base.daily),
    weekly,
    favoriteDecks,
    campaign: { cleared, chapterRewarded, difficulty, stars },
    achievements: { claimed },
    activeTitle: safeTitle,
    dailyChallenge,
    weeklyBrawl,
    raidBosses,
    trades: normalizeTrades(raw.trades),
    pvp,
    puzzles: { solved: solvedPuzzles, weeklyClearedWeek },
    login,
    mastery,
    wishlist,
    expansionRewards,
    shop,
    lastReplay,
    onlineName: typeof raw.onlineName === 'string' ? raw.onlineName.trim().slice(0, 20) : '',
    starterThemeGranted: raw.starterThemeGranted === true,
  };
}

export function loadProfile() {
  try {
    if (typeof localStorage === 'undefined') return createStarterProfile();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createStarterProfile();
    return grantThemeStarterContent(normalizeProfile(JSON.parse(raw)));
  } catch {
    return createStarterProfile();
  }
}

export function saveProfile(profile) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Storage might be blocked (private mode / quota) — the game still works.
  }
}

export { RARITIES };
