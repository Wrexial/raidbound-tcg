// ---------------------------------------------------------------------------
// Raidbound TCG — optional cloud save sync (Supabase Auth + Postgres)
// Disabled automatically when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are
// missing, so local-only offline play keeps working.
// ---------------------------------------------------------------------------

const ENV = (typeof import.meta !== 'undefined' && import.meta.env) || {};
export const SUPABASE_URL = ENV.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = ENV.VITE_SUPABASE_ANON_KEY || ENV.VITE_SUPABASE_PUBLISHABLE_KEY || '';
export const SYNC_TABLE = 'user_saves';
export const SYNC_META_KEY = 'raidbound-sync-meta-v1';

export function isSupabaseConfigured() {
  return !!(SUPABASE_URL && SUPABASE_ANON_KEY);
}

let clientPromise = null;

export async function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js')
      .then(({ createClient }) =>
        createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        }),
      )
      .catch((err) => {
        clientPromise = null;
        throw err;
      });
  }
  return clientPromise;
}

/* ------------------------------------------------------------------------- */
/* Local sync metadata                                                         */
/* ------------------------------------------------------------------------- */

export function readSyncMeta() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (!raw) return null;
    const meta = JSON.parse(raw);
    if (!meta || typeof meta !== 'object') return null;
    return {
      userId: typeof meta.userId === 'string' ? meta.userId : '',
      lastCloudUpdatedAt: Number.isFinite(meta.lastCloudUpdatedAt)
        ? meta.lastCloudUpdatedAt
        : 0,
      lastSyncedAt: Number.isFinite(meta.lastSyncedAt) ? meta.lastSyncedAt : 0,
      dirty: !!meta.dirty,
    };
  } catch {
    return null;
  }
}

export function writeSyncMeta(meta) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage failures
  }
}

export function clearSyncMeta() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(SYNC_META_KEY);
  } catch {
    // ignore
  }
}

/**
 * Pure decision helper:
 * - no cloud row -> upload local
 * - existing meta for this user: dirty local pushes, newer cloud pulls, both conflict
 * - no meta for this user (new device / old save) with a cloud row -> conflict prompt
 */
export function syncDecision({ hasCloud, cloudUpdatedAt = 0, meta, userId }) {
  if (!hasCloud) return 'push';
  if (!meta || meta.userId !== userId) return 'conflict';
  const remoteAt = Number(cloudUpdatedAt) || 0;
  const lastAt = Number(meta.lastCloudUpdatedAt) || 0;
  const remoteChanged = remoteAt > lastAt;
  if (meta.dirty && remoteChanged) return 'conflict';
  if (meta.dirty) return 'push';
  if (remoteChanged) return 'pull';
  return 'none';
}

/* ------------------------------------------------------------------------- */
/* Auth + save API wrappers                                                    */
/* ------------------------------------------------------------------------- */

export async function getCurrentSession() {
  const client = await getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return data.session || null;
}

export async function onAuthStateChange(callback) {
  const client = await getSupabaseClient();
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((event, session) => {
    callback(session?.user || null, event);
  });
  return () => data?.subscription?.unsubscribe?.();
}

export async function signInWithMagicLink(email) {
  const client = await getSupabaseClient();
  if (!client) throw new Error('Cloud sync is not configured.');
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;
  const { error } = await client.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirectTo },
  });
  if (error) throw error;
}

export async function signInWithOAuth(provider) {
  const client = await getSupabaseClient();
  if (!client) throw new Error('Cloud sync is not configured.');
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;
  const { error } = await client.auth.signInWithOAuth({
    provider,
    options: { redirectTo },
  });
  if (error) throw error;
}

export async function signOutCloud() {
  const client = await getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export async function fetchCloudSave(userId) {
  const client = await getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from(SYNC_TABLE)
    .select('save_data, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

export async function pushCloudSave(userId, profile) {
  const client = await getSupabaseClient();
  if (!client) throw new Error('Cloud sync is not configured.');
  const { data, error } = await client
    .from(SYNC_TABLE)
    .upsert(
      { user_id: userId, save_data: profile, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' },
    )
    .select('updated_at')
    .single();
  if (error) throw error;
  return data;
}
