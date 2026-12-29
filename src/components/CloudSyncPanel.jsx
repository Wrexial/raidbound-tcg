import { useState } from 'react';
import { signInWithMagicLink, signInWithOAuth } from '../game/sync.js';
import { playSound } from '../audio.js';

function formatTime(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

const STATUS_LABEL = {
  disabled: 'Not configured',
  checking: 'Checking…',
  'signed-out': 'Signed out',
  syncing: 'Syncing…',
  synced: 'Synced',
  conflict: 'Needs your choice',
  error: 'Sync error',
};

export default function CloudSyncPanel({ sync, variant = 'cloud' }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [authError, setAuthError] = useState(null);
  const [sent, setSent] = useState(false);

  if (!sync) return null;

  async function handleMagicLink(e) {
    e.preventDefault();
    setAuthError(null);
    setNotice(null);
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setAuthError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      await signInWithMagicLink(trimmed);
      setSent(true);
      setNotice('Check your email for a magic sign-in link. It will return you here signed in.');
      playSound('click');
    } catch (err) {
      setAuthError(err?.message || 'Could not send the sign-in link.');
    } finally {
      setBusy(false);
    }
  }

  async function handleOAuth(provider) {
    setAuthError(null);
    setBusy(true);
    try {
      await signInWithOAuth(provider);
      // The browser redirects to the provider; no further state update needed.
    } catch (err) {
      setAuthError(err?.message || `Could not start ${provider} sign-in.`);
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setAuthError(null);
    try {
      await sync.signOut();
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncNow() {
    setAuthError(null);
    setBusy(true);
    try {
      await sync.syncNow();
    } finally {
      setBusy(false);
    }
  }

  async function handleUseCloud() {
    setBusy(true);
    try {
      await sync.useCloudSave();
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload() {
    setBusy(true);
    try {
      await sync.uploadLocalSave();
    } finally {
      setBusy(false);
    }
  }

  const isPvp = variant === 'pvp';
  return (
    <section className={`awards-titles cloud-sync-panel ${isPvp ? 'cloud-sync-panel--pvp' : ''}`}>
      <div className="awards-titles__head">
        <h2>{isPvp ? 'Sign in to play PvP' : 'Cloud Sync'}</h2>
        <span className="builder-section-note">
          {isPvp
            ? 'Online PvP uses a free Raidbound account for matchmaking and live sync. Your local save always stays on this device.'
            : 'Optional — sign in to back up and sync your collection across devices. Local save always stays on this device.'}
        </span>
      </div>

      {!sync.configured ? (
        <p className="pack-note">
          Cloud sync is not configured for this deployment yet. Add <code>VITE_SUPABASE_URL</code>{' '}
          and <code>VITE_SUPABASE_ANON_KEY</code> in Netlify to enable it (see{' '}
          <code>supabase/schema.sql</code> and README).
        </p>
      ) : sync.user ? (
        <>
          <div className="cloud-sync-account">
            <div>
              <span className="cloud-sync-label">Signed in as</span>
              <b>{sync.user.email || sync.user.id}</b>
            </div>
            <span className={`cloud-sync-status cloud-sync-status--${sync.status}`}>
              {STATUS_LABEL[sync.status] || sync.status}
            </span>
          </div>
          <div className="cloud-sync-meta">
            <span>
              Last synced: <b>{formatTime(sync.lastSyncedAt)}</b>
            </span>
            {sync.dirty && sync.status !== 'conflict' && (
              <span className="cloud-sync-dirty">Local changes queued for sync…</span>
            )}
          </div>

          {sync.error && (
            <p className="arena-error" role="alert">
              {sync.error}
            </p>
          )}

          {sync.conflict && (
            <div className="cloud-sync-conflict">
              <b>Both saves have data</b>
              <p className="pack-note">
                Cloud save updated {formatTime(sync.conflict.cloudUpdatedAt)}. Choose which save to
                keep — this cannot be undone automatically.
              </p>
              <div className="save-actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={handleUseCloud}
                  disabled={busy}
                >
                  Use Cloud Save (overwrite this device)
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={handleUpload}
                  disabled={busy}
                >
                  Upload This Device (overwrite cloud)
                </button>
              </div>
            </div>
          )}

          <div className="save-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleSyncNow}
              disabled={busy || sync.status === 'syncing' || !!sync.conflict}
            >
              ↻ Sync Now
            </button>
            <button type="button" className="btn" onClick={handleSignOut} disabled={busy}>
              Sign Out
            </button>
          </div>
          <p className="pack-note">
            Local saves remain the primary copy offline. While signed in, changes are uploaded
            automatically after a short delay; Sync Now reconciles with the cloud copy.
          </p>
        </>
      ) : (
        <>
          <form className="cloud-sync-form" onSubmit={handleMagicLink}>
            <label htmlFor="cloud-sync-email" className="cloud-sync-label">
              Email me a magic sign-in link
            </label>
            <div className="cloud-lb-actions">
              <input
                id="cloud-sync-email"
                type="email"
                className="collection-search"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                disabled={busy}
              />
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Sending…' : 'Send Magic Link'}
              </button>
            </div>
          </form>
          {sent && notice && <p className="pack-note cloud-sync-notice">{notice}</p>}
          <div className="cloud-sync-oauth">
            <span className="cloud-sync-or">Or continue with</span>
            <div className="save-actions">
              <button
                type="button"
                className="btn"
                onClick={() => handleOAuth('discord')}
                disabled={busy}
              >
                Continue with Discord
              </button>
            </div>
          </div>
          {authError && (
            <p className="arena-error" role="alert">
              {authError}
            </p>
          )}
          <p className="pack-note">
            {isPvp
              ? 'No ads, no passwords stored by Raidbound — authentication is handled by Supabase. You can sign out any time.'
              : 'No ads, no passwords stored by Raidbound — authentication is handled by Supabase and your save row is protected by row-level security. You can sign out any time.'}
          </p>
        </>
      )}
    </section>
  );
}
