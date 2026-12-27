// ---------------------------------------------------------------------------
// Raidbound TCG — optional cloud save sync hook (Supabase)
// Local-first: localStorage remains the source of truth while offline. When
// configured and signed in, the hook pulls/pushes saves and resolves conflicts.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { normalizeProfile } from './collection.js';
import {
  isSupabaseConfigured,
  getSupabaseClient,
  getCurrentSession,
  onAuthStateChange,
  signOutCloud,
  fetchCloudSave,
  pushCloudSave,
  readSyncMeta,
  writeSyncMeta,
  clearSyncMeta,
  syncDecision,
} from './sync.js';

function formatSyncError(err) {
  return err?.message || String(err || 'Cloud sync failed.');
}

export function useCloudSync(profile, setProfile) {
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(configured ? 'checking' : 'disabled');
  const [error, setError] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [conflict, setConflict] = useState(null);

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const userRef = useRef(null);
  const initializedRef = useRef(false);
  const applyingCloudRef = useRef(false);
  const handlingUserRef = useRef(null);
  const pushingRef = useRef(false);
  const conflictRef = useRef(null);
  conflictRef.current = conflict;
  const pushTimerRef = useRef(null);
  const firstProfileEffectRef = useRef(true);

  async function pushCurrent(userObj) {
    const target = userObj || userRef.current;
    if (!target || pushingRef.current) return;
    pushingRef.current = true;
    setStatus('syncing');
    setError(null);
    try {
      const row = await pushCloudSave(target.id, profileRef.current);
      const cloudAt = row?.updated_at ? Date.parse(row.updated_at) : Date.now();
      const now = Date.now();
      writeSyncMeta({
        userId: target.id,
        lastCloudUpdatedAt: Number.isFinite(cloudAt) ? cloudAt : now,
        lastSyncedAt: now,
        dirty: false,
      });
      initializedRef.current = true;
      setDirty(false);
      setConflict(null);
      setLastSyncedAt(now);
      setStatus('synced');
    } catch (err) {
      setError(formatSyncError(err));
      setStatus('error');
    } finally {
      pushingRef.current = false;
    }
  }

  async function pullCloud(userObj, row) {
    applyingCloudRef.current = true;
    const cloudProfile = normalizeProfile(row.save_data);
    setProfile(cloudProfile);
    const cloudAt = Date.parse(row.updated_at) || Date.now();
    const now = Date.now();
    writeSyncMeta({
      userId: userObj.id,
      lastCloudUpdatedAt: cloudAt,
      lastSyncedAt: now,
      dirty: false,
    });
    initializedRef.current = true;
    setDirty(false);
    setConflict(null);
    setLastSyncedAt(now);
    setStatus('synced');
    setError(null);
  }

  async function handleSignedIn(userObj) {
    userRef.current = userObj;
    setUser(userObj);
    initializedRef.current = false;
    setStatus('checking');
    setError(null);
    setConflict(null);
    try {
      const row = await fetchCloudSave(userObj.id);
      const meta = readSyncMeta();
      const decision = syncDecision({
        hasCloud: !!row,
        cloudUpdatedAt: row ? Date.parse(row.updated_at) : 0,
        meta,
        userId: userObj.id,
      });
      if (decision === 'push') {
        await pushCurrent(userObj);
      } else if (decision === 'pull') {
        await pullCloud(userObj, row);
      } else if (decision === 'conflict') {
        setConflict({
          userId: userObj.id,
          cloud: row,
          cloudUpdatedAt: row?.updated_at || '',
          localUpdatedAt: Date.now(),
        });
        setDirty(true);
        setStatus('conflict');
      } else {
        initializedRef.current = true;
        setDirty(false);
        setLastSyncedAt(meta?.lastSyncedAt || 0);
        setStatus('synced');
      }
    } catch (err) {
      setError(formatSyncError(err));
      setStatus('error');
    }
  }

  // Auth bootstrap + subscription
  useEffect(() => {
    if (!configured) {
      setStatus('disabled');
      return undefined;
    }
    let cancelled = false;
    let unsubscribe = () => {};
    (async () => {
      try {
        const client = await getSupabaseClient();
        if (!client || cancelled) return;
        const startForUser = (nextUser) => {
          if (!nextUser) {
            handlingUserRef.current = null;
            initializedRef.current = false;
            userRef.current = null;
            setUser(null);
            setConflict(null);
            setDirty(false);
            setLastSyncedAt(0);
            setStatus('signed-out');
            clearSyncMeta();
            clearTimeout(pushTimerRef.current);
            return;
          }
          if (handlingUserRef.current === nextUser.id) return;
          handlingUserRef.current = nextUser.id;
          handleSignedIn(nextUser);
        };
        unsubscribe = await onAuthStateChange((nextUser) => {
          if (cancelled) return;
          if (!nextUser) {
            startForUser(null);
            return;
          }
          if (userRef.current?.id === nextUser.id && initializedRef.current) return;
          startForUser(nextUser);
        });
        const session = await getCurrentSession();
        if (!cancelled && session?.user) {
          if (!userRef.current && handlingUserRef.current !== session.user.id) {
            startForUser(session.user);
          }
        } else if (!cancelled && !userRef.current) {
          setStatus('signed-out');
        }
      } catch (err) {
        if (!cancelled) {
          setError(formatSyncError(err));
          setStatus('error');
        }
      }
    })();
    return () => {
      cancelled = true;
      unsubscribe?.();
      clearTimeout(pushTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured]);

  // Mark local changes dirty and debounce an automatic push.
  useEffect(() => {
    if (firstProfileEffectRef.current) {
      firstProfileEffectRef.current = false;
      return undefined;
    }
    if (applyingCloudRef.current) {
      applyingCloudRef.current = false;
      return undefined;
    }
    const active = userRef.current;
    if (!active || !initializedRef.current || conflictRef.current) return undefined;
    const meta = readSyncMeta();
    writeSyncMeta({
      userId: active.id,
      lastCloudUpdatedAt: meta?.userId === active.id ? meta.lastCloudUpdatedAt || 0 : 0,
      lastSyncedAt: meta?.lastSyncedAt || 0,
      dirty: true,
    });
    setDirty(true);
    clearTimeout(pushTimerRef.current);
    pushTimerRef.current = setTimeout(() => {
      pushCurrent(active);
    }, 1600);
    return () => clearTimeout(pushTimerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  async function syncNow() {
    const active = userRef.current;
    if (!active) return;
    if (conflictRef.current) return;
    setStatus('syncing');
    setError(null);
    try {
      const row = await fetchCloudSave(active.id);
      const meta = readSyncMeta();
      const decision = syncDecision({
        hasCloud: !!row,
        cloudUpdatedAt: row ? Date.parse(row.updated_at) : 0,
        meta,
        userId: active.id,
      });
      if (decision === 'push') {
        await pushCurrent(active);
      } else if (decision === 'pull') {
        await pullCloud(active, row);
      } else if (decision === 'conflict') {
        setConflict({
          userId: active.id,
          cloud: row,
          cloudUpdatedAt: row?.updated_at || '',
          localUpdatedAt: Date.now(),
        });
        setDirty(true);
        setStatus('conflict');
      } else {
        initializedRef.current = true;
        setDirty(false);
        setLastSyncedAt(meta?.lastSyncedAt || 0);
        setStatus('synced');
      }
    } catch (err) {
      setError(formatSyncError(err));
      setStatus('error');
    }
  }

  async function useCloudSave() {
    const active = userRef.current;
    const c = conflictRef.current;
    if (!active || !c?.cloud) return;
    try {
      await pullCloud(active, c.cloud);
    } catch (err) {
      setError(formatSyncError(err));
      setStatus('error');
    }
  }

  async function uploadLocalSave() {
    const active = userRef.current;
    if (!active) return;
    setConflict(null);
    await pushCurrent(active);
  }

  async function signOut() {
    setError(null);
    try {
      await signOutCloud();
    } catch (err) {
      setError(formatSyncError(err));
    }
    handlingUserRef.current = null;
    initializedRef.current = false;
    userRef.current = null;
    setUser(null);
    setConflict(null);
    setDirty(false);
    setLastSyncedAt(0);
    setStatus('signed-out');
    clearSyncMeta();
    clearTimeout(pushTimerRef.current);
  }

  return {
    configured,
    user,
    status,
    error,
    dirty,
    lastSyncedAt,
    conflict,
    syncNow,
    useCloudSave,
    uploadLocalSave,
    signOut,
  };
}
