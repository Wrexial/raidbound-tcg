import { connectLambda, getStore } from '@netlify/blobs';
import { randomBytes, randomUUID } from 'node:crypto';

const STORE_NAME = 'raidbound';
const READ_OPTS = { type: 'json' };
const KEY_PREFIX = 'trade-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_CARDS = 3;
const EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;

const CORS = {
  'content-type': 'application/json',
  'cache-control': 'no-store',
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

function reply(statusCode, body) {
  return { statusCode, headers: CORS, body: JSON.stringify(body) };
}

function normalizeCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

function isValidCode(code) {
  return /^RBX-[A-Z0-9]{6}$/.test(code);
}

function isValidCardId(id) {
  return typeof id === 'string' && /^[a-z0-9-]{1,48}$/.test(id);
}

function cleanCardList(list, { min = 0, max = MAX_CARDS } = {}) {
  if (!Array.isArray(list)) return null;
  const cards = list.map((id) => String(id || '').trim());
  if (cards.length < min || cards.length > max) return null;
  if (!cards.every(isValidCardId)) return null;
  return cards;
}

function cleanName(raw) {
  const name = String(raw || '').trim().slice(0, 20);
  return name || 'Anonymous';
}

function sameCards(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

function publicOffer(record, includePrivate = false) {
  const out = {
    code: record.code,
    give: record.give || [],
    want: record.want || [],
    senderName: record.senderName || 'Anonymous',
    status: record.status || 'open',
    createdAt: record.createdAt || 0,
    expiresAt: record.expiresAt || 0,
    acceptedAt: record.acceptedAt || null,
    completedAt: record.completedAt || null,
    receiverName: record.receiverName || null,
  };
  if (includePrivate) {
    out.received = record.received || [];
    out.token = record.token;
  }
  return out;
}

function generateCode() {
  let code = 'RBX-';
  const bytes = randomBytes(6);
  for (let i = 0; i < 6; i += 1) {
    code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return code;
}

async function loadOffer(store, code) {
  const record = await store.get(`${KEY_PREFIX}${code}`, READ_OPTS);
  if (!record || typeof record !== 'object') return null;
  if (record.status === 'open' && record.expiresAt && Date.now() > record.expiresAt) {
    record.status = 'expired';
    try {
      await store.setJSON(`${KEY_PREFIX}${code}`, record);
    } catch {
      // Non-fatal: report as expired even if the update didn't stick.
    }
  }
  return record;
}

export async function handler(event) {
  const method = event.httpMethod;
  if (method === 'OPTIONS') return { statusCode: 204, headers: CORS, body: '' };
  if (method !== 'GET' && method !== 'POST') {
    return reply(405, { error: 'Method not allowed.' });
  }

  let store;
  try {
    connectLambda(event);
    store = getStore(STORE_NAME);
  } catch {
    return reply(503, { error: 'Trading storage is unavailable right now.' });
  }

  /* -------------------------------- GET -------------------------------- */
  if (method === 'GET') {
    const code = normalizeCode(event.queryStringParameters?.code);
    if (!isValidCode(code)) return reply(400, { error: 'Invalid trade code.' });
    try {
      const record = await loadOffer(store, code);
      if (!record) return reply(404, { error: 'Trade offer not found.' });
      const token = String(event.queryStringParameters?.token || '');
      const includePrivate = !!token && token === record.token;
      return reply(200, { offer: publicOffer(record, includePrivate) });
    } catch {
      return reply(503, { error: 'Trading storage is unavailable right now.' });
    }
  }

  /* -------------------------------- POST ------------------------------- */
  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return reply(400, { error: 'Invalid JSON body.' });
  }
  const action = String(body.action || '');

  try {
    if (action === 'create') {
      const give = cleanCardList(body.give, { min: 1, max: MAX_CARDS });
      const want = cleanCardList(body.want || [], { min: 0, max: MAX_CARDS });
      if (!give) return reply(400, { error: 'Choose 1–3 valid cards to offer.' });
      if (!want) return reply(400, { error: 'Choose 0–3 valid cards to request.' });
      const senderName = cleanName(body.name);

      let code = generateCode();
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const existing = await store.get(`${KEY_PREFIX}${code}`, READ_OPTS);
        if (!existing) break;
        code = generateCode();
      }
      const now = Date.now();
      const record = {
        code,
        token: randomUUID(),
        give,
        want,
        senderName,
        status: 'open',
        createdAt: now,
        expiresAt: now + EXPIRY_MS,
        received: null,
        receiverName: null,
        acceptedAt: null,
        completedAt: null,
        cancelledAt: null,
      };
      await store.setJSON(`${KEY_PREFIX}${code}`, record);
      return reply(201, { code, token: record.token, offer: publicOffer(record, false) });
    }

    if (action === 'accept') {
      const code = normalizeCode(body.code);
      if (!isValidCode(code)) return reply(400, { error: 'Invalid trade code.' });
      const record = await loadOffer(store, code);
      if (!record) return reply(404, { error: 'Trade offer not found.' });
      if (body.token && body.token === record.token) {
        return reply(400, { error: 'You cannot accept your own trade offer.' });
      }
      if (record.status !== 'open') {
        return reply(409, { error: `This trade is ${record.status} and can no longer be accepted.` });
      }
      const cards = cleanCardList(body.cards || [], { min: 0, max: MAX_CARDS });
      if (!cards) return reply(400, { error: 'Invalid trade cards.' });
      if (!sameCards(cards, record.want || [])) {
        return reply(400, { error: 'You must provide exactly the requested cards.' });
      }
      record.status = 'accepted';
      record.received = cards;
      record.receiverName = cleanName(body.name);
      record.acceptedAt = Date.now();
      await store.setJSON(`${KEY_PREFIX}${code}`, record);
      return reply(200, { offer: publicOffer(record, false), receivedCards: record.give });
    }

    if (action === 'claim') {
      const code = normalizeCode(body.code);
      if (!isValidCode(code)) return reply(400, { error: 'Invalid trade code.' });
      const record = await loadOffer(store, code);
      if (!record) return reply(404, { error: 'Trade offer not found.' });
      if (String(body.token || '') !== record.token) {
        return reply(403, { error: 'Only the trade creator can claim this trade.' });
      }
      if (record.status === 'open') {
        return reply(409, { error: 'This trade has not been accepted yet.' });
      }
      if (record.status === 'completed') {
        return reply(409, { error: 'This trade has already been completed.' });
      }
      if (record.status !== 'accepted') {
        return reply(409, { error: `This trade is ${record.status} and cannot be claimed.` });
      }
      record.status = 'completed';
      record.completedAt = Date.now();
      await store.setJSON(`${KEY_PREFIX}${code}`, record);
      return reply(200, {
        cards: record.received || [],
        offer: publicOffer(record, true),
      });
    }

    if (action === 'cancel') {
      const code = normalizeCode(body.code);
      if (!isValidCode(code)) return reply(400, { error: 'Invalid trade code.' });
      const record = await loadOffer(store, code);
      if (!record) return reply(404, { error: 'Trade offer not found.' });
      if (String(body.token || '') !== record.token) {
        return reply(403, { error: 'Only the trade creator can cancel this trade.' });
      }
      if (record.status === 'accepted') {
        return reply(409, { error: 'This trade was already accepted — claim your cards instead.' });
      }
      if (record.status === 'completed') {
        return reply(409, { error: 'This trade is already completed.' });
      }
      if (record.status === 'cancelled') {
        return reply(409, { error: 'This trade was already cancelled.' });
      }
      if (record.status !== 'open' && record.status !== 'expired') {
        return reply(409, { error: `This trade is ${record.status} and cannot be cancelled.` });
      }
      record.status = 'cancelled';
      record.cancelledAt = Date.now();
      await store.setJSON(`${KEY_PREFIX}${code}`, record);
      return reply(200, {
        cards: record.give || [],
        offer: publicOffer(record, true),
      });
    }

    if (action === 'list') {
      const requested = Array.isArray(body.trades) ? body.trades.slice(0, 50) : [];
      const offers = [];
      for (const item of requested) {
        const code = normalizeCode(item?.code);
        if (!isValidCode(code)) continue;
        const record = await loadOffer(store, code);
        if (!record) continue;
        const includePrivate = !!(item?.token && item.token === record.token);
        offers.push(publicOffer(record, includePrivate));
      }
      return reply(200, { offers });
    }

    return reply(400, { error: 'Unknown trade action.' });
  } catch {
    return reply(503, { error: 'Trading storage is unavailable right now.' });
  }
}
