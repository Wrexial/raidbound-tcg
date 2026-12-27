// ---------------------------------------------------------------------------
// Raidbound TCG — Trading Post + Daily Trade Caravan
// Online async trading uses the Netlify Blobs function (/api/trade). All local
// collection escrow/claims are pure profile transformations so they are easy
// to test and keep the client save consistent.
// ---------------------------------------------------------------------------

import {
  CARDS,
  RARITY_ORDER,
  BOSS_POOLS,
  SPELL_POOLS,
  TERRAIN_POOLS,
  getCard,
} from '../data/cards.js';

export const TRADE_CODE_PREFIX = 'RBX-';
export const MAX_TRADE_CARDS = 3;
export const MAX_CREATED_TRADES = 20;
export const MAX_TRADE_HISTORY = 30;
export const TRADE_EXPIRY_DAYS = 7;

/** Human-readable expiry countdown for a trade offer. */
export function formatTradeExpiry(expiresAt, now = Date.now()) {
  const end = Number(expiresAt) || 0;
  if (!end) return '';
  const current = now instanceof Date ? now.getTime() : Number(now) || Date.now();
  const ms = end - current;
  if (ms <= 0) return 'Expired';
  const mins = Math.ceil(ms / 60000);
  if (mins < 60) return `${mins}m left`;
  const hours = Math.ceil(ms / 3600000);
  if (hours < 48) return `${hours}h left`;
  return `${Math.ceil(ms / 86400000)}d left`;
}

/** Plain-text offer summary for sharing in chat. */
export function formatTradeOfferSummary(offer, code = '') {
  if (!offer) return '';
  const cardList = (ids) =>
    (Array.isArray(ids) ? ids : [])
      .map((id) => CARDS[id]?.name || id)
      .join(', ');
  const give = cardList(offer.give);
  const want = cardList(offer.want);
  const tradeCode = code || offer.code || '';
  const lines = [`Raidbound TCG trade${tradeCode ? ` ${tradeCode}` : ''}`];
  if (offer.senderName) lines.push(`From: ${offer.senderName}`);
  lines.push(`They give: ${give || 'Nothing'}`);
  lines.push(`They want: ${want || 'Gift (nothing requested)'}`);
  return lines.join('\n');
}

/** Build a shareable invite URL that opens the Trade tab with the code prefilled. */
export function buildTradeInviteUrl(code, origin, pathname) {
  const clean = String(code || '').trim().toUpperCase();
  return `${origin}${pathname}?trade=${encodeURIComponent(clean)}`;
}

/* ------------------------------------------------------------------------- */
/* HTTP client                                                                */
/* ------------------------------------------------------------------------- */

async function tradeFetch(query, options = {}, timeoutMs = 8000) {
  // Blob writes are eventually consistent; retry a freshly-created offer lookup
  // briefly so codes work immediately after creation.
  const attempts = options.retryOn404 === false ? 1 : 8;
  let lastError = null;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`/api/trade${query}`, {
        cache: 'no-store',
        signal: controller.signal,
        ...options,
      });
      let data = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      if (!res.ok) {
        lastError = new Error(data?.error || 'Trading service request failed.');
        const retryable =
          res.status === 404 ||
          (res.status === 409 && /not been accepted yet/i.test(lastError.message));
        if (retryable && attempt < attempts - 1) {
          await new Promise((resolve) => setTimeout(resolve, 400 + attempt * 300));
          continue;
        }
        throw lastError;
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error('Trading service request failed.');
}

export async function createTradeOfferApi({ give, want, name }) {
  return tradeFetch('', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'create', give, want, name }),
  });
}

export async function lookupTradeApi(code, token = null) {
  const params = new URLSearchParams({ code });
  if (token) params.set('token', token);
  return tradeFetch(`?${params.toString()}`);
}

export async function acceptTradeApi({ code, cards, name, token = null }) {
  return tradeFetch('', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'accept', code, cards, name, token }),
  });
}

export async function claimTradeApi(code, token) {
  return tradeFetch('', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'claim', code, token }),
  });
}

export async function cancelTradeApi(code, token) {
  return tradeFetch('', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'cancel', code, token }),
  });
}

export async function listTradeOffersApi(trades) {
  return tradeFetch('', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'list', trades }),
  });
}

/* ------------------------------------------------------------------------- */
/* Collection escrow helpers                                                  */
/* ------------------------------------------------------------------------- */

export function countCards(cards) {
  const counts = {};
  for (const id of cards || []) counts[id] = (counts[id] || 0) + 1;
  return counts;
}

export function canTradeAway(profile, cards) {
  const counts = countCards(cards);
  const collection = profile?.collection || {};
  for (const [id, needed] of Object.entries(counts)) {
    if (!CARDS[id]) return false;
    if ((collection[id] || 0) - needed < 1) return false;
  }
  return true;
}

export function tradeBlockReason(profile, cards) {
  if (!Array.isArray(cards) || cards.length === 0) return 'Choose at least one card.';
  if (cards.length > MAX_TRADE_CARDS) return `You can trade at most ${MAX_TRADE_CARDS} cards at once.`;
  const counts = countCards(cards);
  const collection = profile?.collection || {};
  for (const [id, needed] of Object.entries(counts)) {
    const card = CARDS[id];
    if (!card) return 'That card does not exist.';
    const owned = collection[id] || 0;
    if (owned - needed < 1) {
      return `Keep at least 1 copy of ${card.name} — you need ${needed + 1} owned to trade ${needed}.`;
    }
  }
  return null;
}

export function removeCardsFromCollection(profile, cards) {
  const counts = countCards(cards);
  const collection = { ...(profile.collection || {}) };
  for (const [id, n] of Object.entries(counts)) {
    const next = (collection[id] || 0) - n;
    if (next > 0) collection[id] = next;
    else delete collection[id];
  }
  return { ...profile, collection };
}

export function addCardsToCollection(profile, cards) {
  const collection = { ...(profile.collection || {}) };
  for (const id of cards || []) {
    if (CARDS[id]) collection[id] = (collection[id] || 0) + 1;
  }
  return { ...profile, collection };
}

function pushHistory(profile, entry) {
  const trades = profile.trades || {};
  const history = [
    { ...entry, timestamp: new Date().toISOString() },
    ...(Array.isArray(trades.history) ? trades.history : []),
  ].slice(0, MAX_TRADE_HISTORY);
  return { ...profile, trades: { ...trades, history } };
}

function bumpTradeStat(profile) {
  const stats = profile.stats || {};
  return {
    ...profile,
    stats: { ...stats, tradesCompleted: (stats.tradesCompleted || 0) + 1 },
  };
}

/* ------------------------------------------------------------------------- */
/* Local trade state transitions                                               */
/* ------------------------------------------------------------------------- */

/** Score how well a looked-up trade offer matches the viewer's wishlist and collection. */
export function analyzeTradeMatch(profile, offer) {
  const wish = new Set(profile?.wishlist || []);
  const give = Array.isArray(offer?.give) ? offer.give : [];
  const want = Array.isArray(offer?.want) ? offer.want : [];
  const wishlistMatches = [...new Set(give.filter((id) => wish.has(id) && CARDS[id]))];
  const canFulfill = want.length === 0 || tradeBlockReason(profile, want) === null;
  return {
    wishlistMatches,
    canFulfill,
    isGift: want.length === 0,
    score: wishlistMatches.length * 2 + (canFulfill ? 1 : 0),
  };
}

export function validateCreateOffer(profile, give, want) {
  const giveReason = tradeBlockReason(profile, give);
  if (giveReason) return giveReason;
  if (!Array.isArray(want) || want.length > MAX_TRADE_CARDS) {
    return `You can request at most ${MAX_TRADE_CARDS} cards.`;
  }
  if (want.some((id) => !CARDS[id])) return 'One of the requested cards is unknown.';
  const overlap = (give || []).find((id) => want.includes(id));
  if (overlap) {
    return `You cannot offer and request the same card (${CARDS[overlap].name}).`;
  }
  return null;
}

export function applyCreatedTrade(profile, result) {
  const trades = profile.trades || {};
  const record = {
    code: result.code,
    token: result.token,
    give: [...(result.offer?.give || [])],
    want: [...(result.offer?.want || [])],
    senderName: result.offer?.senderName || 'Anonymous',
    status: result.offer?.status || 'open',
    createdAt: result.offer?.createdAt || Date.now(),
    expiresAt: result.offer?.expiresAt || 0,
    receiverName: null,
    acceptedAt: null,
    completedAt: null,
  };
  const created = [record, ...(trades.created || [])].slice(0, MAX_CREATED_TRADES);
  return {
    ...profile,
    trades: { ...trades, created },
  };
}

export async function createTradeOffer(profile, { give, want = [], name = 'Anonymous' }) {
  const reason = validateCreateOffer(profile, give, want);
  if (reason) throw new Error(reason);
  const result = await createTradeOfferApi({ give, want, name });
  let next = removeCardsFromCollection(profile, give);
  next = applyCreatedTrade(next, result);
  next = pushHistory(next, {
    kind: 'create',
    summary: `Created trade ${result.code}`,
    cards: [...give, ...want],
  });
  return { profile: next, code: result.code, token: result.token, offer: result.offer };
}

export function validateAcceptOffer(profile, offer, cards) {
  if (!offer || offer.status !== 'open') return 'This trade is no longer open.';
  const want = offer.want || [];
  const given = cards || [];
  if (want.length !== given.length) return 'You must provide exactly the requested cards.';
  const a = [...want].sort();
  const b = [...given].sort();
  if (!a.every((v, i) => v === b[i])) return 'You must provide exactly the requested cards.';
  if (given.length > 0) {
    const reason = tradeBlockReason(profile, given);
    if (reason) return reason;
  }
  return null;
}

export function applyAcceptedTrade(profile, offer, cardsGiven) {
  let next = addCardsToCollection(profile, offer.give || []);
  if (cardsGiven && cardsGiven.length) {
    next = removeCardsFromCollection(next, cardsGiven);
  }
  next = bumpTradeStat(next);
  next = pushHistory(next, {
    kind: 'received',
    summary: `Traded with ${offer.senderName || 'Anonymous'} (${offer.code})`,
    cards: [...(offer.give || []), ...(cardsGiven || [])],
  });
  return next;
}

export async function acceptTradeOffer(profile, { code, offer, cards, name = 'Anonymous' }) {
  const reason = validateAcceptOffer(profile, offer, cards);
  if (reason) throw new Error(reason);
  const result = await acceptTradeApi({ code, cards, name });
  const next = applyAcceptedTrade(profile, result.offer || offer, cards);
  return { profile: next, receivedCards: result.receivedCards || offer.give || [], offer: result.offer };
}

export function updateCreatedTradeStatus(profile, code, patch) {
  const trades = profile.trades || {};
  const created = (trades.created || []).map((item) =>
    item.code === code ? { ...item, ...patch } : item,
  );
  return { ...profile, trades: { ...trades, created } };
}

export function applyClaimedTrade(profile, offer, cards) {
  let next = addCardsToCollection(profile, cards || offer.received || []);
  next = updateCreatedTradeStatus(next, offer.code, {
    status: 'completed',
    completedAt: offer.completedAt || Date.now(),
    receiverName: offer.receiverName || null,
  });
  next = bumpTradeStat(next);
  next = pushHistory(next, {
    kind: 'completed',
    summary: `Claimed trade ${offer.code}`,
    cards: [...(cards || offer.received || [])],
  });
  return next;
}

export async function claimTradeOffer(profile, code) {
  const created = profile.trades?.created || [];
  const entry = created.find((t) => t.code === code);
  if (!entry) throw new Error('Trade not found in your history.');
  const result = await claimTradeApi(code, entry.token);
  const next = applyClaimedTrade(profile, result.offer, result.cards);
  return { profile: next, cards: result.cards || [] };
}

export function applyCancelledTrade(profile, offer, cards) {
  let next = addCardsToCollection(profile, cards || offer.give || []);
  next = updateCreatedTradeStatus(next, offer.code, {
    status: 'cancelled',
    cancelledAt: Date.now(),
  });
  next = pushHistory(next, {
    kind: 'cancelled',
    summary: `Cancelled trade ${offer.code}`,
    cards: [...(cards || offer.give || [])],
  });
  return next;
}

export async function cancelTradeOffer(profile, code) {
  const created = profile.trades?.created || [];
  const entry = created.find((t) => t.code === code);
  if (!entry) throw new Error('Trade not found in your history.');
  const result = await cancelTradeApi(code, entry.token);
  const next = applyCancelledTrade(profile, result.offer, result.cards);
  return { profile: next, cards: result.cards || [] };
}

export function applyTradeList(profile, offers) {
  if (!Array.isArray(offers) || offers.length === 0) return profile;
  const byCode = Object.fromEntries(offers.map((o) => [o.code, o]));
  const trades = profile.trades || {};
  const created = (trades.created || []).map((item) => {
    const remote = byCode[item.code];
    if (!remote) return item;
    return {
      ...item,
      status: remote.status,
      receiverName: remote.receiverName || null,
      acceptedAt: remote.acceptedAt || null,
      completedAt: remote.completedAt || null,
      expiresAt: remote.expiresAt || item.expiresAt,
    };
  });
  return { ...profile, trades: { ...trades, created } };
}

export async function refreshCreatedTrades(profile) {
  const created = profile.trades?.created || [];
  if (created.length === 0) return { profile, offers: [] };
  const result = await listTradeOffersApi(
    created.map((t) => ({ code: t.code, token: t.token })),
  );
  const offers = Array.isArray(result.offers) ? result.offers : [];
  return { profile: applyTradeList(profile, offers), offers };
}

/* ------------------------------------------------------------------------- */
/* Daily Trade Caravan (offline barter market)                                */
/* ------------------------------------------------------------------------- */

export function caravanDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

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

function shuffle(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function poolForKind(kind) {
  if (kind === 'boss') return BOSS_POOLS;
  if (kind === 'spell') return SPELL_POOLS;
  return TERRAIN_POOLS;
}

export function generateCaravanOffers(profile, dateKey) {
  const collection = profile?.collection || {};
  const duplicates = Object.keys(CARDS)
    .filter((id) => (collection[id] || 0) >= 2)
    .sort();
  if (duplicates.length === 0) return [];

  const rng = seededRng(hashString(`caravan-${dateKey}`) || 1);
  const giveCandidates = shuffle(duplicates, rng).slice(0, 3);
  const offers = [];
  const usedRewards = new Set();

  for (let i = 0; i < giveCandidates.length; i += 1) {
    const giveId = giveCandidates[i];
    const card = CARDS[giveId];
    if (!card) continue;
    const pools = poolForKind(card.kind);
    const rarityIdx = RARITY_ORDER.indexOf(card.rarity);
    let rewardPool = [];
    const upgrade = rng() < 0.25;
    if (upgrade && rarityIdx >= 0 && rarityIdx + 1 < RARITY_ORDER.length) {
      rewardPool = pools[RARITY_ORDER[rarityIdx + 1]] || [];
    }
    if (!rewardPool.length) {
      rewardPool = pools[card.rarity] || [];
    }
    const candidateRewards = rewardPool.filter((id) => id !== giveId && !usedRewards.has(id));
    if (candidateRewards.length === 0) continue;
    const preferred = candidateRewards.filter((id) => (collection[id] || 0) < 2);
    const pickPool = preferred.length ? preferred : candidateRewards;
    const rewardId = pickPool[Math.floor(rng() * pickPool.length)];
    if (!rewardId || rewardId === giveId) continue;
    usedRewards.add(rewardId);
    offers.push({
      id: `${dateKey}-${i + 1}`,
      giveCardId: giveId,
      rewardCardId: rewardId,
      taken: false,
    });
  }
  return offers;
}

/** Lazily create and persist today's caravan offers for the profile. */
export function ensureCaravanOffers(profile, date = new Date()) {
  const key = caravanDateKey(date);
  const trades = profile.trades || {};
  const existing = trades.caravan;
  if (existing && existing.date === key && Array.isArray(existing.offers)) {
    return { profile, offers: existing.offers, dateKey: key };
  }
  const offers = generateCaravanOffers(profile, key);
  if (offers.length === 0) {
    return { profile, offers: [], dateKey: key };
  }
  const next = {
    ...profile,
    trades: { ...trades, caravan: { date: key, offers } },
  };
  return { profile: next, offers, dateKey: key };
}

export function claimCaravanOffer(profile, offerId, date = new Date()) {
  const key = caravanDateKey(date);
  const trades = profile.trades || {};
  const caravan = trades.caravan;
  if (!caravan || caravan.date !== key) throw new Error('Daily trade offers have rotated.');
  const offer = (caravan.offers || []).find((o) => o.id === offerId);
  if (!offer) throw new Error('Unknown trade offer.');
  if (offer.taken) throw new Error('You already claimed that offer today.');
  const reason = tradeBlockReason(profile, [offer.giveCardId]);
  if (reason) throw new Error(reason);

  const giveCard = getCard(offer.giveCardId);
  const rewardCard = getCard(offer.rewardCardId);
  let next = removeCardsFromCollection(profile, [offer.giveCardId]);
  next = addCardsToCollection(next, [offer.rewardCardId]);
  const updatedOffers = caravan.offers.map((o) =>
    o.id === offerId ? { ...o, taken: true } : o,
  );
  next = {
    ...next,
    trades: {
      ...(next.trades || {}),
      caravan: { ...caravan, offers: updatedOffers },
    },
  };
  next = bumpTradeStat(next);
  next = pushHistory(next, {
    kind: 'caravan',
    summary: `Caravan: traded ${giveCard.name} for ${rewardCard.name}`,
    cards: [offer.giveCardId, offer.rewardCardId],
  });
  return {
    profile: next,
    offer,
    gave: giveCard,
    received: rewardCard,
  };
}

/* ------------------------------------------------------------------------- */
/* Save normalization                                                          */
/* ------------------------------------------------------------------------- */

const VALID_STATUS = ['open', 'accepted', 'completed', 'cancelled', 'expired'];

export function normalizeTrades(raw) {
  const base = { created: [], history: [], caravan: null };
  if (!raw || typeof raw !== 'object') return base;

  const created = [];
  if (Array.isArray(raw.created)) {
    for (const item of raw.created) {
      if (!item || typeof item !== 'object') continue;
      const code = String(item.code || '').toUpperCase();
      if (!/^RBX-[A-Z0-9]{6}$/.test(code)) continue;
      const token = typeof item.token === 'string' ? item.token.slice(0, 80) : '';
      if (!token) continue;
      const give = Array.isArray(item.give)
        ? item.give.filter((id) => CARDS[id]).slice(0, MAX_TRADE_CARDS)
        : [];
      const want = Array.isArray(item.want)
        ? item.want.filter((id) => CARDS[id]).slice(0, MAX_TRADE_CARDS)
        : [];
      created.push({
        code,
        token,
        give,
        want,
        senderName: typeof item.senderName === 'string' ? item.senderName.slice(0, 20) : 'Anonymous',
        status: VALID_STATUS.includes(item.status) ? item.status : 'open',
        createdAt: Number.isFinite(item.createdAt) ? item.createdAt : 0,
        expiresAt: Number.isFinite(item.expiresAt) ? item.expiresAt : 0,
        receiverName:
          typeof item.receiverName === 'string' ? item.receiverName.slice(0, 20) : null,
        acceptedAt: Number.isFinite(item.acceptedAt) ? item.acceptedAt : null,
        completedAt: Number.isFinite(item.completedAt) ? item.completedAt : null,
      });
    }
  }

  const history = [];
  if (Array.isArray(raw.history)) {
    for (const entry of raw.history) {
      if (!entry || typeof entry !== 'object') continue;
      const cards = Array.isArray(entry.cards)
        ? entry.cards.filter((id) => CARDS[id]).slice(0, 6)
        : [];
      history.push({
        kind: typeof entry.kind === 'string' ? entry.kind.slice(0, 20) : 'trade',
        summary: typeof entry.summary === 'string' ? entry.summary.slice(0, 140) : '',
        cards,
        timestamp:
          typeof entry.timestamp === 'string' && entry.timestamp
            ? entry.timestamp
            : new Date(0).toISOString(),
      });
    }
  }

  let caravan = null;
  if (raw.caravan && typeof raw.caravan === 'object') {
    const date = typeof raw.caravan.date === 'string' ? raw.caravan.date : '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Array.isArray(raw.caravan.offers)) {
      const offers = [];
      for (const offer of raw.caravan.offers.slice(0, 3)) {
        if (!offer || typeof offer !== 'object') continue;
        const id = typeof offer.id === 'string' ? offer.id.slice(0, 30) : '';
        if (!id || !CARDS[offer.giveCardId] || !CARDS[offer.rewardCardId]) continue;
        offers.push({
          id,
          giveCardId: offer.giveCardId,
          rewardCardId: offer.rewardCardId,
          taken: !!offer.taken,
        });
      }
      if (offers.length > 0) caravan = { date, offers };
    }
  }

  return {
    created: created.slice(0, MAX_CREATED_TRADES),
    history: history.slice(0, MAX_TRADE_HISTORY),
    caravan,
  };
}
