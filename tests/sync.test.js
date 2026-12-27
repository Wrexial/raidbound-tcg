import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  isSupabaseConfigured,
  syncDecision,
  readSyncMeta,
  writeSyncMeta,
  clearSyncMeta,
  SYNC_META_KEY,
} from '../src/game/sync.js';

test('supabase sync stays disabled without environment config', () => {
  assert.equal(isSupabaseConfigured(), false);
});

test('syncDecision picks push, pull, none or conflict correctly', () => {
  const user = 'user-1';
  assert.equal(
    syncDecision({ hasCloud: false, cloudUpdatedAt: 0, meta: null, userId: user }),
    'push',
  );
  // New device / no local meta with an existing cloud row needs a user choice.
  assert.equal(
    syncDecision({ hasCloud: true, cloudUpdatedAt: 100, meta: null, userId: user }),
    'conflict',
  );
  assert.equal(
    syncDecision({
      hasCloud: true,
      cloudUpdatedAt: 100,
      meta: { userId: 'other-user', dirty: false, lastCloudUpdatedAt: 100 },
      userId: user,
    }),
    'conflict',
  );
  const cleanSame = {
    userId: user,
    dirty: false,
    lastCloudUpdatedAt: 100,
    lastSyncedAt: 100,
  };
  assert.equal(
    syncDecision({ hasCloud: true, cloudUpdatedAt: 100, meta: cleanSame, userId: user }),
    'none',
  );
  assert.equal(
    syncDecision({ hasCloud: true, cloudUpdatedAt: 100, meta: { ...cleanSame, dirty: true }, userId: user }),
    'push',
  );
  assert.equal(
    syncDecision({ hasCloud: true, cloudUpdatedAt: 200, meta: cleanSame, userId: user }),
    'pull',
  );
  assert.equal(
    syncDecision({
      hasCloud: true,
      cloudUpdatedAt: 200,
      meta: { ...cleanSame, dirty: true },
      userId: user,
    }),
    'conflict',
  );
});

test('sync metadata helpers persist and sanitize local metadata', () => {
  const previous = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  try {
    assert.equal(readSyncMeta(), null);
    writeSyncMeta({
      userId: 'abc',
      lastCloudUpdatedAt: 123,
      lastSyncedAt: 456,
      dirty: true,
      bogus: 'ignore',
    });
    assert.deepEqual(readSyncMeta(), {
      userId: 'abc',
      lastCloudUpdatedAt: 123,
      lastSyncedAt: 456,
      dirty: true,
    });
    store.set(SYNC_META_KEY, '{not json');
    assert.equal(readSyncMeta(), null);
    store.set(SYNC_META_KEY, JSON.stringify({ userId: 4, lastCloudUpdatedAt: 'x', dirty: 1 }));
    assert.deepEqual(readSyncMeta(), {
      userId: '',
      lastCloudUpdatedAt: 0,
      lastSyncedAt: 0,
      dirty: true,
    });
    clearSyncMeta();
    assert.equal(store.has(SYNC_META_KEY), false);
  } finally {
    globalThis.localStorage = previous;
  }
});
