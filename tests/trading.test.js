import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createStarterProfile, normalizeProfile } from '../src/game/collection.js';
import {
  canTradeAway,
  tradeBlockReason,
  validateCreateOffer,
  validateAcceptOffer,
  applyCreatedTrade,
  applyAcceptedTrade,
  applyClaimedTrade,
  applyCancelledTrade,
  removeCardsFromCollection,
  addCardsToCollection,
  createTradeOffer,
  generateCaravanOffers,
  ensureCaravanOffers,
  claimCaravanOffer,
  caravanDateKey,
  normalizeTrades,
} from '../src/game/trading.js';

function profileWith(collection) {
  return { ...createStarterProfile(), collection };
}

test('trade escrow helpers keep at least one copy and apply all state transitions', () => {
  const start = profileWith({ ragnaros: 2, onyxia: 1, potion: 2, 'molten-core': 2 });
  assert.equal(canTradeAway(start, ['ragnaros']), true);
  assert.equal(canTradeAway(start, ['onyxia']), false);
  assert.match(tradeBlockReason(start, ['onyxia']), /Keep at least 1 copy/i);
  assert.match(validateCreateOffer(start, ['onyxia'], []), /Keep at least 1 copy/i);
  assert.match(validateCreateOffer(start, ['ragnaros'], ['ragnaros']), /same card/i);
  assert.match(validateCreateOffer(start, ['ragnaros', 'ragnaros'], []), /need 3 owned/i);
  assert.equal(validateCreateOffer(profileWith({ ragnaros: 3 }), ['ragnaros', 'ragnaros'], []), null);
  assert.equal(validateCreateOffer(start, ['ragnaros'], ['onyxia']), null);

  // Creator escrow + created offer record
  const escrowed = removeCardsFromCollection(start, ['ragnaros']);
  assert.equal(escrowed.collection.ragnaros, 1);
  const createdResult = {
    code: 'RBX-ABC234',
    token: 'secret-token',
    offer: {
      code: 'RBX-ABC234',
      give: ['ragnaros'],
      want: ['onyxia'],
      senderName: 'Tester',
      status: 'open',
      createdAt: 100,
      expiresAt: 200,
    },
  };
  const withOffer = applyCreatedTrade(escrowed, createdResult);
  assert.equal(withOffer.trades.created.length, 1);
  assert.equal(withOffer.trades.created[0].code, 'RBX-ABC234');
  assert.equal(withOffer.trades.created[0].token, 'secret-token');

  // Receiver validation + accept
  const receiver = profileWith({ onyxia: 2 });
  const offer = createdResult.offer;
  assert.match(validateAcceptOffer(receiver, { ...offer, status: 'completed' }, ['onyxia']), /no longer open/i);
  assert.match(validateAcceptOffer(receiver, offer, []), /exactly the requested/i);
  assert.equal(validateAcceptOffer(receiver, offer, ['onyxia']), null);
  const accepted = applyAcceptedTrade(receiver, offer, ['onyxia']);
  assert.equal(accepted.collection.ragnaros, 1);
  assert.equal(accepted.collection.onyxia, 1);
  assert.equal(accepted.stats.tradesCompleted, 1);
  assert.equal(accepted.trades.history[0].kind, 'received');

  // Sender claim
  const acceptedOffer = {
    ...offer,
    status: 'accepted',
    received: ['onyxia'],
    receiverName: 'Receiver',
    completedAt: 300,
  };
  const claimed = applyClaimedTrade(withOffer, acceptedOffer, ['onyxia']);
  assert.equal(claimed.collection.ragnaros, 1);
  assert.equal(claimed.collection.onyxia, 2);
  assert.equal(claimed.stats.tradesCompleted, 1);
  assert.equal(
    claimed.trades.created.find((t) => t.code === 'RBX-ABC234').status,
    'completed',
  );

  // Cancel returns escrow
  const giftBase = removeCardsFromCollection(start, ['potion']);
  const giftTrade = applyCreatedTrade(giftBase, {
    code: 'RBX-ZZZ999',
    token: 'tok2',
    offer: {
      code: 'RBX-ZZZ999',
      give: ['potion'],
      want: [],
      senderName: 'Tester',
      status: 'open',
      createdAt: 1,
      expiresAt: 2,
    },
  });
  assert.equal(giftTrade.collection.potion, 1);
  const cancelled = applyCancelledTrade(
    giftTrade,
    { code: 'RBX-ZZZ999', give: ['potion'], status: 'cancelled' },
    ['potion'],
  );
  assert.equal(cancelled.collection.potion, 2);
  assert.equal(
    cancelled.trades.created.find((t) => t.code === 'RBX-ZZZ999').status,
    'cancelled',
  );

  assert.equal(addCardsToCollection(profileWith({}), ['ragnaros', 'bogus']).collection.ragnaros, 1);
});

test('createTradeOffer only escrows cards after the server accepts the offer', async () => {
  const start = profileWith({ ragnaros: 2 });
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({
      ok: false,
      status: 503,
      json: async () => ({ error: 'Trading storage is unavailable right now.' }),
    });
    await assert.rejects(
      () => createTradeOffer(start, { give: ['ragnaros'], want: [], name: 'Tester' }),
      /unavailable/i,
    );
    assert.equal(start.collection.ragnaros, 2);

    globalThis.fetch = async (url) => {
      assert.equal(url, '/api/trade');
      return {
        ok: true,
        status: 201,
        json: async () => ({
          code: 'RBX-NEW234',
          token: 'server-token',
          offer: {
            code: 'RBX-NEW234',
            give: ['ragnaros'],
            want: [],
            senderName: 'Tester',
            status: 'open',
            createdAt: 10,
            expiresAt: 20,
          },
        }),
      };
    };
    const res = await createTradeOffer(start, { give: ['ragnaros'], want: [], name: 'Tester' });
    assert.equal(res.code, 'RBX-NEW234');
    assert.equal(res.profile.collection.ragnaros, 1);
    assert.equal(res.profile.trades.created[0].code, 'RBX-NEW234');
    assert.equal(res.token, 'server-token');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('daily Trade Caravan generates deterministic duplicate offers and claims once', () => {
  const day = new Date('2026-12-01T12:00:00');
  const key = caravanDateKey(day);
  const base = profileWith({
    ragnaros: 2,
    onyxia: 2,
    potion: 2,
    'molten-core': 2,
  });
  const ensured = ensureCaravanOffers(base, day);
  assert.equal(ensured.dateKey, key);
  assert.ok(ensured.offers.length > 0 && ensured.offers.length <= 3);
  assert.deepEqual(ensured.offers, generateCaravanOffers(base, key));
  assert.equal(ensured.profile.trades.caravan.date, key);
  assert.equal(ensureCaravanOffers(ensured.profile, day).profile, ensured.profile);

  const offer = ensured.offers[0];
  const beforeGive = beforeCount(base, offer.giveCardId);
  const beforeReward = beforeCount(base, offer.rewardCardId);
  const claimed = claimCaravanOffer(ensured.profile, offer.id, day);
  assert.equal(beforeCount(claimed.profile, offer.giveCardId), beforeGive - 1);
  assert.equal(beforeCount(claimed.profile, offer.rewardCardId), beforeReward + 1);
  assert.equal(claimed.profile.stats.tradesCompleted, 1);
  assert.equal(
    claimed.profile.trades.caravan.offers.find((o) => o.id === offer.id).taken,
    true,
  );
  assert.throws(() => claimCaravanOffer(claimed.profile, offer.id, day), /already claimed/i);
  assert.throws(
    () => claimCaravanOffer(claimed.profile, offer.id, new Date('2026-12-03T12:00:00')),
    /rotated/i,
  );

  // No duplicates means no caravan offers
  assert.deepEqual(ensureCaravanOffers(profileWith({ ragnaros: 1 }), day).offers, []);
});

function beforeCount(profile, id) {
  return profile.collection[id] || 0;
}

test('save normalization keeps valid trades but strips corrupt data', () => {
  const start = createStarterProfile();
  assert.deepEqual(start.trades, { created: [], history: [], caravan: null });
  assert.equal(start.stats.tradesCompleted, 0);

  const raw = {
    ...start,
    stats: { ...start.stats, tradesCompleted: '4' },
    trades: {
      created: [
        {
          code: 'RBX-ABC234',
          token: 'tok',
          give: ['ragnaros', 'bogus'],
          want: ['onyxia'],
          senderName: 'Tester',
          status: 'open',
          createdAt: 1,
          expiresAt: 2,
        },
        { code: 'bad', token: 'x', give: [], want: [] },
      ],
      history: [
        { kind: 'create', summary: 'Created trade', cards: ['ragnaros', 'bogus'], timestamp: '2026-01-01T00:00:00.000Z' },
        { kind: 'caravan', summary: 5, cards: [] },
      ],
      caravan: {
        date: '2026-12-01',
        offers: [
          { id: 'offer-1', giveCardId: 'ragnaros', rewardCardId: 'onyxia', taken: true },
          { id: 'offer-2', giveCardId: 'bogus', rewardCardId: 'ragnaros', taken: false },
        ],
      },
    },
  };
  const norm = normalizeProfile(raw);
  assert.equal(norm.trades.created.length, 1);
  assert.deepEqual(norm.trades.created[0].give, ['ragnaros']);
  assert.equal(norm.trades.history.length, 2);
  assert.deepEqual(norm.trades.history[0].cards, ['ragnaros']);
  assert.equal(norm.trades.caravan.offers.length, 1);
  assert.equal(norm.trades.caravan.offers[0].taken, true);
  assert.equal(norm.stats.tradesCompleted, 0);

  // normalizeTrades handles nonsense safely
  assert.deepEqual(normalizeTrades(null), { created: [], history: [], caravan: null });
  assert.deepEqual(normalizeTrades({ created: 'x' }), { created: [], history: [], caravan: null });
});
