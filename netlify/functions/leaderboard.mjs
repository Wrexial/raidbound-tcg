import { connectLambda, getStore } from '@netlify/blobs';

const MODES = new Set(['rush', 'crawl', 'daily', 'brawl']);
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

export async function handler(event) {
  const method = event.httpMethod;
  if (method === 'OPTIONS') return { statusCode: 204, headers: CORS, body: '' };
  const mode = (event.queryStringParameters?.mode || 'rush').toLowerCase();
  if (!MODES.has(mode)) return reply(400, { error: 'Unknown leaderboard mode.' });

  let entries = [];
  let store;
  try {
    connectLambda(event);
    store = getStore({ name: 'raidbound', consistency: 'strong' });
    const raw = await store.get(`leaderboard-${mode}`, { type: 'json' });
    entries = Array.isArray(raw) ? raw : [];
  } catch (err) {
    return reply(503, { error: 'Leaderboard storage is unavailable right now.' });
  }

  if (method === 'GET') {
    return reply(200, { mode, entries: entries.slice(0, 25) });
  }

  if (method === 'POST') {
    let body;
    try {
      body = JSON.parse(event.body || '{}');
    } catch {
      return reply(400, { error: 'Invalid JSON body.' });
    }
    const name = String(body.name || 'Anonymous').trim().slice(0, 20) || 'Anonymous';
    const score = Math.floor(Number(body.score));
    const detail = String(body.detail || '').slice(0, 60);
    if (!Number.isFinite(score) || score < 0 || score > 100000) {
      return reply(400, { error: 'Invalid score.' });
    }
    entries.push({ name, score, detail, ts: Date.now() });
    entries.sort((a, b) => b.score - a.score || a.ts - b.ts);
    entries = entries.slice(0, 50);
    try {
      await store.setJSON(`leaderboard-${mode}`, entries);
    } catch {
      return reply(503, { error: 'Could not save score right now.' });
    }
    return reply(200, { mode, entries: entries.slice(0, 25) });
  }

  return reply(405, { error: 'Method not allowed.' });
}
