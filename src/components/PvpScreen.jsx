import { useEffect, useRef, useState } from 'react';
import { getCard, TYPES } from '../data/cards.js';
import { getLeader } from '../data/leaders.js';
import {
  getValidDecks,
  deckToBattleDeck,
  recordMatch,
  recordQuestProgress,
  WIN_REWARD,
  LOSS_REWARD,
} from '../game/collection.js';
import {
  createInitialPvpState,
  createPvpMatch,
  lookupPvpMatch,
  joinPvpMatch,
  applyPvpState,
  forfeitPvpMatch,
  fetchPvpMatch,
  fetchMyPvpMatches,
  subscribePvpMatch,
  localSideForMatch,
  opponentNameForMatch,
  recordPvpResult,
  buildPvpInviteUrl,
} from '../game/pvp.js';
import { Emblem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import CloudSyncPanel from './CloudSyncPanel.jsx';
import PvpBattle from './PvpBattle.jsx';
import { playSound } from '../audio.js';

const STATUS_LABELS = {
  waiting: 'Waiting for opponent',
  active: 'Active',
  finished: 'Finished',
  abandoned: 'Abandoned',
};

function formatWhen(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

function MatchStatus({ status }) {
  return (
    <span className={`pvp-status pvp-status--${status}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

function DeckSummary({ deck, label = 'Deck' }) {
  if (!deck) return null;
  const bosses = (deck.bosses || []).slice(0, 3);
  const leader = deck.leaderId ? getLeader(deck.leaderId) : null;
  return (
    <div className="pvp-deck-summary">
      <span className="pvp-deck-summary__label">{label}</span>
      <b>{deck.name || 'Raid Deck'}</b>
      <div className="pvp-deck-summary__bosses">
        {bosses.map((id) => {
          const card = getCard(id);
          const type = TYPES[card.type];
          return (
            <span
              key={id}
              className="pvp-mini-boss"
              style={{ '--tc': type.color, '--tc2': type.color2 }}
              title={`${card.name} (${type.name})`}
            >
              <Emblem name={card.emblem} />
              <Portrait id={id} />
            </span>
          );
        })}
        {(deck.bosses || []).length > 3 && (
          <span className="pvp-more-bosses">+{deck.bosses.length - 3}</span>
        )}
      </div>
      <small>
        Leader · {leader?.name || 'None'} · {(deck.spells || []).length} spells ·{' '}
        {deck.terrain ? getCard(deck.terrain).name : 'No terrain'}
      </small>
    </div>
  );
}

export default function PvpScreen({ profile, setProfile, cloudSync, initialCode = null, onGoPass }) {
  const [deckId, setDeckId] = useState(profile.activeDeckId || null);
  const [name, setName] = useState(profile.onlineName || '');
  const [activeMatch, setActiveMatch] = useState(null);
  const activeMatchRef = useRef(null);
  activeMatchRef.current = activeMatch;
  const [myMatches, setMyMatches] = useState([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchesError, setMatchesError] = useState(null);
  const [joinCode, setJoinCode] = useState('');
  const [lookupRow, setLookupRow] = useState(null);
  const [joinError, setJoinError] = useState(null);
  const [joinLoading, setJoinLoading] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [realtimeNote, setRealtimeNote] = useState(null);
  const [copied, setCopied] = useState(false);
  const handledInitialCodeRef = useRef('');
  const prevActiveStatusRef = useRef(null);

  const userId = cloudSync?.user?.id || null;
  const configured = !!cloudSync?.configured;
  const signedIn = !!userId;
  const validDecks = getValidDecks(profile);
  const selectedDeck =
    validDecks.find((d) => d.id === deckId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;
  const displayName =
    name.trim() ||
    profile.onlineName?.trim() ||
    cloudSync?.user?.email?.split('@')[0] ||
    'Raider';

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  function updateName(value) {
    const clean = value.slice(0, 20);
    setName(clean);
    setProfile((prev) => ({ ...prev, onlineName: clean.trim() }));
  }

  function applyRemoteRow(row) {
    if (!row) return;
    setActiveMatch((prev) => {
      if (!prev || prev.id !== row.id) return row;
      const prevVer = Number(prev.version) || 0;
      const nextVer = Number(row.version) || 0;
      if (nextVer < prevVer) return prev;
      // Always prefer server row on equal version (authoritative conflict winner).
      return row;
    });
    setMyMatches((prev) =>
      prev.some((m) => m.id === row.id)
        ? prev.map((m) => (m.id === row.id ? row : m))
        : [row, ...prev],
    );
  }

  async function loadMatches(showError = true) {
    if (!signedIn) return;
    setMatchesLoading(true);
    if (showError) setMatchesError(null);
    try {
      const rows = await fetchMyPvpMatches(userId);
      setMyMatches(rows);
    } catch (err) {
      if (showError) setMatchesError(err?.message || 'Could not load your matches.');
    } finally {
      setMatchesLoading(false);
    }
  }

  useEffect(() => {
    if (!signedIn) {
      setMyMatches([]);
      return;
    }
    loadMatches(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, userId]);

  // Handle shareable ?pvp=CODE links once signed in.
  useEffect(() => {
    if (!signedIn || !initialCode) return;
    const code = String(initialCode).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6 || handledInitialCodeRef.current === code) return;
    handledInitialCodeRef.current = code;
    setJoinCode(code);
    handleLookup(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, initialCode]);

  // Notify when an opponent joins our waiting match.
  useEffect(() => {
    const status = activeMatch?.status || null;
    const prev = prevActiveStatusRef.current;
    if (prev === 'waiting' && status === 'active') {
      setToast('Opponent joined — your PvP battle is ready!');
      playSound('win');
    }
    prevActiveStatusRef.current = status;
  }, [activeMatch?.status, activeMatch?.id]);

  // Record each finished PvP match once on the local profile.
  useEffect(() => {
    if (!signedIn || !userId) return;
    const m = activeMatch;
    if (!m || m.status !== 'finished' || !m.winner_id) return;
    const matchId = m.id;
    setProfile((prev) => {
      if ((prev.pvp?.recorded || []).includes(matchId)) return prev;
      const won = m.winner_id === userId;
      const res = recordPvpResult(prev, matchId, won);
      let updated = res.profile;
      if (won) updated = recordQuestProgress(updated, 'wins', 1);
      const myDeck = m.host_id === userId ? m.host_deck : m.guest_deck;
      const theirDeck = m.host_id === userId ? m.guest_deck : m.host_deck;
      const myType = myDeck?.bosses?.[0] ? getCard(myDeck.bosses[0]).type : '';
      const theirType = theirDeck?.bosses?.[0] ? getCard(theirDeck.bosses[0]).type : '';
      const pvpLog = Array.isArray(m.state?.log)
        ? m.state.log
            .slice(-20)
            .map((entry) => (typeof entry === 'string' ? entry : entry?.text))
            .filter(Boolean)
        : [];
      updated = recordMatch(updated, {
        mode: 'pvp',
        won,
        turns: m.state?.turn || 0,
        deckName: myDeck?.name || 'PvP Deck',
        opponentName: opponentNameForMatch(m, userId),
        maxHit: 0,
        deckId: myDeck?.id || '',
        playerType: myType,
        opponentType: theirType,
        log: pvpLog,
      });
      return updated;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMatch?.id, activeMatch?.status, activeMatch?.winner_id, signedIn, userId]);

  // Realtime subscription + polling fallback for the open match.
  useEffect(() => {
    const matchId = activeMatch?.id;
    if (!matchId) return undefined;
    setRealtimeNote(null);
    const unsubscribe = subscribePvpMatch(
      matchId,
      (row) => applyRemoteRow(row),
      (status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeNote('Realtime is reconnecting — fallback polling is active.');
        } else if (status === 'SUBSCRIBED') {
          setRealtimeNote(null);
        }
      },
    );
    const timer = setInterval(async () => {
      try {
        const row = await fetchPvpMatch(matchId);
        if (row) applyRemoteRow(row);
      } catch {
        // ignore transient polling errors
      }
    }, 5000);
    return () => {
      unsubscribe?.();
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMatch?.id]);

  async function handleCreate() {
    setCreateError(null);
    if (!selectedDeck) {
      setCreateError('Choose a battle-ready deck first.');
      return;
    }
    setBusy(true);
    try {
      const deck = deckToBattleDeck(selectedDeck);
      const row = await createPvpMatch(deck, displayName);
      setActiveMatch(row);
      setMyMatches((prev) => [row, ...prev]);
      setCopied(false);
      setToast(`Match created! Share code ${row.code} with your opponent.`);
      playSound('coin');
    } catch (err) {
      setCreateError(err?.message || 'Could not create a PvP match.');
      playSound('click');
    } finally {
      setBusy(false);
    }
  }

  async function handleLookup(codeOverride = null) {
    setJoinError(null);
    setLookupRow(null);
    const code = String(codeOverride ?? joinCode).trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      setJoinError('Enter a 6-character match code.');
      return;
    }
    setJoinLoading(true);
    try {
      const row = await lookupPvpMatch(code);
      setLookupRow(row);
      playSound('click');
    } catch (err) {
      setJoinError(err?.message || 'Match code not found.');
    } finally {
      setJoinLoading(false);
    }
  }

  async function handleJoin() {
    if (!lookupRow) return;
    if (!selectedDeck) {
      setJoinError('Choose a battle-ready deck first.');
      return;
    }
    if (lookupRow.status !== 'waiting') {
      setJoinError('This match is no longer open.');
      return;
    }
    if (lookupRow.host_id === userId) {
      setJoinError('You cannot join your own match.');
      return;
    }
    setJoinError(null);
    setJoinLoading(true);
    try {
      const guestDeck = deckToBattleDeck(selectedDeck);
      const state = createInitialPvpState(lookupRow.host_deck, guestDeck);
      const row = await joinPvpMatch({
        code: lookupRow.code,
        guestDeck,
        guestName: displayName,
        state,
      });
      setLookupRow(null);
      setJoinCode('');
      setActiveMatch(row);
      setMyMatches((prev) => [row, ...prev]);
      setToast(`Joined ${row.code} — battle starting!`);
      playSound('coin');
    } catch (err) {
      setJoinError(err?.message || 'Could not join that match.');
    } finally {
      setJoinLoading(false);
    }
  }

  async function handleAction(canonicalAction, nextCanonicalState) {
    const current = activeMatchRef.current;
    if (!current) throw new Error('Match is not loaded.');
    const expectedVersion = Number(current.version) || 0;
    // Optimistic update so the acting player sees the move immediately.
    setActiveMatch((prev) =>
      prev && prev.id === current.id
        ? { ...prev, state: nextCanonicalState, version: expectedVersion + 1 }
        : prev,
    );
    try {
      const updated = await applyPvpState({
        matchId: current.id,
        expectedVersion,
        state: nextCanonicalState,
      });
      applyRemoteRow(updated);
      return updated;
    } catch (err) {
      try {
        const fresh = await fetchPvpMatch(current.id);
        if (fresh) applyRemoteRow(fresh);
      } catch {
        // ignore refresh failure
      }
      throw err;
    }
  }

  async function handleForfeit() {
    const current = activeMatchRef.current;
    if (!current) return;
    try {
      const updated = await forfeitPvpMatch(current.id);
      applyRemoteRow(updated);
      setToast('You forfeited the match.');
    } catch (err) {
      setToast(err?.message || 'Could not forfeit the match.');
    }
  }

  async function handleCancelWaiting() {
    const current = activeMatchRef.current;
    if (!current) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm('Cancel this waiting PvP match?')
    ) {
      return;
    }
    try {
      await forfeitPvpMatch(current.id);
      setActiveMatch(null);
      setToast('Waiting match cancelled.');
      loadMatches(false);
    } catch (err) {
      setToast(err?.message || 'Could not cancel the match.');
    }
  }

  function openMatch(row) {
    if (row.host_id !== userId && row.guest_id !== userId) return;
    setActiveMatch(row);
    setToast(null);
    playSound('click');
  }

  async function copyCode(code, msg) {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      setToast(msg || 'Match code copied!');
      playSound('click');
    } catch {
      setToast(code);
    }
  }

  async function copyInviteLink(code) {
    const url = buildPvpInviteUrl(code, window.location.origin, window.location.pathname);
    try {
      await navigator.clipboard?.writeText(url);
      setToast('Invite link copied — it opens PvP with the code filled in!');
      playSound('click');
    } catch {
      setToast(url);
    }
  }

  async function handleRematch() {
    const current = activeMatchRef.current;
    if (!current) return;
    const myDeck = current.host_id === userId ? current.host_deck : current.guest_deck;
    if (!myDeck) {
      setToast('No deck available for a rematch.');
      return;
    }
    try {
      const row = await createPvpMatch(myDeck, displayName);
      setActiveMatch(row);
      setMyMatches((prev) => [row, ...prev]);
      setCopied(false);
      setToast(`Rematch ready! Share the new code ${row.code} or invite link.`);
      playSound('coin');
    } catch (err) {
      setToast(err?.message || 'Could not create a rematch.');
    }
  }

  // Active battle view (including finished board until player exits)
  if (signedIn && activeMatch && activeMatch.state && activeMatch.status !== 'abandoned') {
    return (
      <PvpBattle
        key={activeMatch.id}
        canonicalState={activeMatch.state}
        localSide={localSideForMatch(activeMatch, userId)}
        opponentName={opponentNameForMatch(activeMatch, userId)}
        matchCode={activeMatch.code}
        cardBack={profile.cardBack || 'default'}
        highContrast={!!profile.settings?.highContrast}
        largeText={!!profile.settings?.largeText}
        onAction={handleAction}
        onForfeit={handleForfeit}
        onRematch={handleRematch}
        onExit={() => {
          setActiveMatch(null);
          loadMatches(false);
        }}
      />
    );
  }

  return (
    <div className="menu pvp-screen">
      <header className="page-head">
        <div className="section-label">PvP Duel · Online Friend Matches</div>
        <h1 className="page-title">Challenge Another Raider</h1>
        <p className="page-sub">
          Create a private friend-code match, share the 6-character code, and play a
          turn-based duel synced live through Supabase. Matches are saved so you can leave
          and resume later. Sign in is required for online PvP.
        </p>
        <div className="reward-strip">
          <span className="reward-chip">Turn-based</span>
          <span className="reward-chip">Realtime sync</span>
          <span className="reward-chip">Resume anytime</span>
          <span className="reward-chip">
            Win +{WIN_REWARD} · Loss +{LOSS_REWARD} coins
          </span>
          {signedIn && (
            <span className="reward-chip">
              PvP record: {profile.stats?.pvpWins || 0}W · {profile.stats?.pvpLosses || 0}L
              {profile.stats?.pvpBestStreak ? ` · best streak ${profile.stats.pvpBestStreak}` : ''}
            </span>
          )}
          {signedIn && (
            <span className="reward-chip reward-chip--title">
              Signed in · {cloudSync?.user?.email || 'Raider'}
            </span>
          )}
        </div>
      </header>

      <div className="pvp-steps" aria-label="How PvP works">
          <div className="pvp-step">
            <span className="pvp-step__num">1</span>
            <div>
              <b>Pick your deck</b>
              <small>Choose any battle-ready deck below</small>
            </div>
          </div>
          <div className="pvp-step">
            <span className="pvp-step__num">2</span>
            <div>
              <b>Create or join</b>
              <small>Share a 6-character code with your opponent</small>
            </div>
          </div>
          <div className="pvp-step">
            <span className="pvp-step__num">3</span>
            <div>
              <b>Duel live</b>
              <small>Each move syncs automatically — leave and resume anytime</small>
            </div>
          </div>
      </div>

      {!configured || !signedIn ? (
        <>
          {configured ? (
            <CloudSyncPanel sync={cloudSync} variant="pvp" />
          ) : (
            <section className="rush-panel pvp-signin-panel">
              <div className="rush-panel__label">Online PvP Unavailable</div>
              <h2 className="rush-panel__title">Cloud PvP is not configured</h2>
              <p className="pack-note">
                This deployment does not have Supabase configured yet, so online PvP and cloud
                sync are off. You can still play local Pass &amp; Play battles offline.
              </p>
            </section>
          )}
          {onGoPass && (
            <p className="pack-note pvp-offline-note">
              Prefer to play without an account?{' '}
              <button type="button" className="link-btn" onClick={onGoPass}>
                Play Pass &amp; Play offline →
              </button>
            </p>
          )}
        </>
      ) : (
        <>
          <section className="rush-panel pvp-setup-card">
            <div className="pvp-setup-card__fields">
              <div className="pvp-account">
                <span className="pvp-account__status" aria-hidden="true" />
                <div>
                  <span className="pvp-account__label">Signed in</span>
                  <b>{cloudSync?.user?.email || 'Raider'}</b>
                </div>
              </div>
              <div className="pvp-lobby-bar__name">
                <label htmlFor="pvp-name">Raider name</label>
                <input
                  id="pvp-name"
                  type="text"
                  className="collection-search"
                  maxLength={20}
                  placeholder="Raider"
                  value={name}
                  onChange={(e) => updateName(e.target.value)}
                />
              </div>
              <div className="pvp-lobby-bar__deck">
                <label htmlFor="pvp-deck">Your battle deck</label>
                {validDecks.length === 0 ? (
                  <span className="arena-error">No battle-ready deck yet — finish one in Decks.</span>
                ) : (
                  <select
                    id="pvp-deck"
                    className="collection-select"
                    value={selectedDeck?.id || ''}
                    onChange={(e) => setDeckId(e.target.value)}
                  >
                    {validDecks.map((deck) => (
                      <option key={deck.id} value={deck.id}>
                        {deck.name || 'Untitled Deck'}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
            {selectedDeck && (
              <div className="pvp-setup-card__deck">
                <DeckSummary deck={deckToBattleDeck(selectedDeck)} label="Your duel deck" />
              </div>
            )}
          </section>

          <div className="pvp-grid">
            <section className="rush-panel pvp-panel">
              <div className="rush-panel__label">Create Match</div>
              <h2 className="rush-panel__title">Host a Friend Duel</h2>
              <p className="pack-note">
                Your deck is locked in when you create the match. Share the code below with
                your opponent; the battle begins as soon as they join.
              </p>
              {createError && (
                <p className="arena-error" role="alert">
                  {createError}
                </p>
              )}
              <div className="rush-actions">
                <button
                  type="button"
                  className="btn btn--primary btn--big"
                  onClick={handleCreate}
                  disabled={!selectedDeck || busy}
                >
                  {busy ? 'Creating…' : 'Create Match Code'}
                </button>
              </div>
              {activeMatch?.status === 'waiting' && (
                <div className="pvp-waiting-box">
                  <span className="pvp-waiting-head">
                    <span className="pvp-pulse" aria-hidden="true" />
                    Waiting for opponent to join
                  </span>
                  <b className="pvp-code">{activeMatch.code}</b>
                  <p className="pack-note pvp-waiting-note">
                    Send this code to your friend. The battle starts automatically the moment
                    they join.
                  </p>
                  <div className="save-actions">
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={() =>
                        copyCode(activeMatch.code, 'Match code copied — send it to your opponent!')
                      }
                    >
                      {copied ? 'Copied ✓' : 'Copy Code'}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => copyInviteLink(activeMatch.code)}
                    >
                      Copy Invite Link
                    </button>
                    <button type="button" className="btn" onClick={handleCancelWaiting}>
                      Cancel Match
                    </button>
                  </div>
                  <p className="pack-note pvp-connection-line">
                    <span className={`pvp-live-dot ${realtimeNote ? 'is-warn' : ''}`} aria-hidden="true" />
                    {realtimeNote || 'Live sync active — waiting for your opponent…'}
                  </p>
                </div>
              )}
            </section>

            <section className="rush-panel pvp-panel">
              <div className="rush-panel__label">Join Match</div>
              <h2 className="rush-panel__title">Enter a Friend's Code</h2>
              <div className="pvp-code-row">
                <input
                  type="text"
                  className="collection-search pvp-code-input"
                  placeholder="ABC123"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => {
                    setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                    setLookupRow(null);
                    setJoinError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleLookup();
                  }}
                  aria-label="PvP match code"
                />
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={handleLookup}
                  disabled={joinLoading || joinCode.length !== 6}
                >
                  {joinLoading ? 'Looking…' : 'Look Up'}
                </button>
              </div>
              {joinError && (
                <p className="arena-error" role="alert">
                  {joinError}
                </p>
              )}
              {lookupRow && (
                <div className="pvp-join-preview">
                  <div className="trade-offer-preview__head">
                    <b>{lookupRow.code}</b>
                    <MatchStatus status={lookupRow.status} />
                  </div>
                  <p className="pack-note">
                    Host: <b>{lookupRow.host_name || 'Raider'}</b>
                    {lookupRow.guest_id === userId ? ' (you already joined)' : ''}
                  </p>
                  <div className="pvp-vs-decks">
                    <DeckSummary deck={lookupRow.host_deck} label={`${lookupRow.host_name || 'Host'}'s deck`} />
                    <DeckSummary
                      deck={selectedDeck ? deckToBattleDeck(selectedDeck) : null}
                      label="Your deck"
                    />
                  </div>
                  {lookupRow.status === 'waiting' ? (
                    lookupRow.host_id === userId ? (
                      <p className="pack-note">This is your own waiting match.</p>
                    ) : (
                      <>
                        <p className="pack-note">
                          Joining starts the duel immediately with the decks shown above.
                        </p>
                        <div className="rush-actions">
                          <button
                            type="button"
                            className="btn btn--primary btn--big"
                            onClick={handleJoin}
                            disabled={!selectedDeck || joinLoading}
                          >
                            {joinLoading ? 'Starting…' : 'Join & Start Battle'}
                          </button>
                        </div>
                      </>
                    )
                  ) : (
                    <>
                      <p className="pack-note">This match is no longer open to new players.</p>
                      {(lookupRow.host_id === userId || lookupRow.guest_id === userId) && (
                        <div className="rush-actions">
                          <button
                            type="button"
                            className="btn btn--primary"
                            onClick={() => openMatch(lookupRow)}
                          >
                            Open Match
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </section>
          </div>

          <section className="rush-panel pvp-panel pvp-matches-panel">
            <div className="trade-panel-head">
              <div>
                <div className="rush-panel__label">Your Matches</div>
                <h2 className="rush-panel__title">Continue or Review</h2>
                <div className="pvp-match-counts">
                  <span>{myMatches.filter((m) => m.status === 'waiting').length} waiting</span>
                  <span>{myMatches.filter((m) => m.status === 'active').length} active</span>
                  <span>{myMatches.filter((m) => m.status === 'finished').length} finished</span>
                </div>
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => loadMatches(true)}
                disabled={matchesLoading}
              >
                {matchesLoading ? 'Refreshing…' : '↻ Refresh'}
              </button>
            </div>
            {matchesError && (
              <p className="arena-error" role="alert">
                {matchesError}
              </p>
            )}
            {myMatches.length === 0 ? (
              <p className="pack-note">
                No PvP matches yet. Create a match code or join a friend's code above.
              </p>
            ) : (
              <div className="pvp-matches-list">
                {myMatches.map((match) => {
                  const opponent = opponentNameForMatch(match, userId);
                  const waiting = match.status === 'waiting';
                  const canOpen =
                    match.status === 'waiting' ||
                    !!(match.state && match.status === 'active') ||
                    !!(match.state && match.status === 'finished');
                  const youWon = match.winner_id === userId;
                  const yourDeck = match.host_id === userId ? match.host_deck : match.guest_deck;
                  const theirDeck = match.host_id === userId ? match.guest_deck : match.host_deck;
                  return (
                    <article className="pvp-match-row" key={match.id}>
                      <div className="pvp-match-row__head">
                        <b className="pvp-match-code">{match.code}</b>
                        <MatchStatus status={match.status} />
                        <span className="pvp-match-opponent">
                          vs <b>{opponent}</b>
                        </span>
                        <button
                          type="button"
                          className="btn btn--ghost"
                          onClick={() => copyCode(match.code, 'Match code copied!')}
                        >
                          Copy Code
                        </button>
                        {match.status === 'waiting' && (
                          <button
                            type="button"
                            className="btn btn--ghost"
                            onClick={() => copyInviteLink(match.code)}
                          >
                            Invite Link
                          </button>
                        )}
                      </div>
                      <div className="pvp-match-row__meta">
                        <span>
                          {match.host_id === userId ? 'You host' : 'You joined'} ·{' '}
                          {formatWhen(match.updated_at)}
                        </span>
                        <span>
                          Your deck: <b>{yourDeck?.name || '—'}</b>
                        </span>
                        {theirDeck?.name && (
                          <span>
                            {opponent}'s deck: <b>{theirDeck.name}</b>
                          </span>
                        )}
                        {match.status === 'finished' && (
                          <span className={youWon ? 'pvp-won' : 'pvp-lost'}>
                            {youWon ? 'You won ✓' : 'You lost'}
                          </span>
                        )}
                      </div>
                      <div className="pvp-match-row__actions">
                        {waiting && (
                          <button
                            type="button"
                            className="btn btn--primary"
                            onClick={() => openMatch(match)}
                          >
                            Open Waiting Room
                          </button>
                        )}
                        {match.status === 'active' && (
                          <button
                            type="button"
                            className="btn btn--primary"
                            onClick={() => openMatch(match)}
                          >
                            Continue Match
                          </button>
                        )}
                        {match.status === 'finished' && match.state && (
                          <button type="button" className="btn" onClick={() => openMatch(match)}>
                            View Final Board
                          </button>
                        )}
                        {match.status === 'abandoned' && (
                          <span className="pack-note">Match was cancelled.</span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
