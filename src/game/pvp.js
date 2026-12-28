// ---------------------------------------------------------------------------
// Raidbound TCG — online turn-based PvP (Supabase Postgres + Realtime)
// Host = engine side 'player', Guest = engine side 'ai'. Each client swaps
// sides for display so local hand / board always stays on the bottom.
// ---------------------------------------------------------------------------

import { createGame, PLAYER, AI } from './engine.js';
import { WIN_REWARD, LOSS_REWARD } from './collection.js';
import { getSupabaseClient } from './sync.js';

const SIDE_SWAP = { player: 'ai', ai: 'player' };

export function swapSide(side) {
  return SIDE_SWAP[side] || side;
}

export function localSideForMatch(match, userId) {
  return match?.host_id === userId ? PLAYER : AI;
}

export function opponentNameForMatch(match, userId) {
  if (!match) return 'Opponent';
  return match.host_id === userId
    ? match.guest_name || 'Guest'
    : match.host_name || 'Host';
}

export function pvpDeckList(deck) {
  return [...(deck?.bosses || []), ...(deck?.spells || [])];
}

export function createInitialPvpState(hostDeck, guestDeck, rng = Math.random) {
  const firstPlayer = rng() < 0.5 ? PLAYER : AI;
  return createGame({
    playerDeck: pvpDeckList(hostDeck),
    aiDeck: pvpDeckList(guestDeck),
    rng,
    terrainIds: {
      player: hostDeck?.terrain || null,
      ai: guestDeck?.terrain || null,
    },
    rules: null,
    leaders: {
      player: hostDeck?.leaderId || null,
      ai: guestDeck?.leaderId || null,
    },
    firstPlayer,
  });
}

function swapLogText(text) {
  return String(text)
    .replace(/\bEnemy's\b/g, '\u0001')
    .replace(/\bYour\b/g, '\u0002')
    .replace(/\bYou\b/g, '\u0003')
    .replace(/\bEnemy\b/g, 'You')
    .replace(/\u0001/g, 'Your')
    .replace(/\u0002/g, "Opponent's")
    .replace(/\u0003/g, 'Opponent');
}

/** Deep-clone a canonical engine state with the player/ai sides swapped. */
export function swapPvpSides(state) {
  if (!state) return state;
  const s = structuredClone(state);
  if (s.players) {
    [s.players.player, s.players.ai] = [s.players.ai, s.players.player];
  }
  if (s.rules) {
    [s.rules.player, s.rules.ai] = [s.rules.ai, s.rules.player];
  }
  if (s.leaders) {
    [s.leaders.player, s.leaders.ai] = [s.leaders.ai, s.leaders.player];
  }
  if (s.terrain) {
    [s.terrain.player, s.terrain.ai] = [s.terrain.ai, s.terrain.player];
  }
  s.activePlayer = swapSide(s.activePlayer);
  s.firstPlayer = swapSide(s.firstPlayer);
  s.winner = swapSide(s.winner);
  if (s.pending) s.pending.player = swapSide(s.pending.player);
  if (s.lastHit) {
    s.lastHit.targetSide = swapSide(s.lastHit.targetSide);
    s.lastHit.attackerSide = swapSide(s.lastHit.attackerSide);
  }
  if (Array.isArray(s.log)) {
    s.log = s.log.map((entry) => ({ ...entry, text: swapLogText(entry.text) }));
  }
  if (Array.isArray(s.fx)) {
    s.fx = s.fx.map((entry) => ({
      ...entry,
      side: entry.side ? swapSide(entry.side) : entry.side,
    }));
  }
  return s;
}

export function viewStateForSide(canonicalState, localSide) {
  if (!canonicalState) return canonicalState;
  return localSide === PLAYER ? canonicalState : swapPvpSides(canonicalState);
}

export function toCanonicalAction(action, localSide) {
  if (localSide === PLAYER || !action) return action;
  return { ...action, side: swapSide(action.side) };
}


/** Build a shareable invite URL that opens PvP with the match code prefilled. */
export function buildPvpInviteUrl(code, origin, pathname) {
  const clean = String(code || '').trim().toUpperCase();
  return `${origin}${pathname}?pvp=${encodeURIComponent(clean)}`;
}

/** Record a finished PvP match once per profile; returns { profile, recorded, coinsEarned }. */
export function recordPvpResult(profile, matchId, won) {
  const pvp = profile?.pvp || {};
  const recorded = Array.isArray(pvp.recorded) ? pvp.recorded : [];
  if (!matchId || recorded.includes(matchId)) {
    return { profile, recorded: false, coinsEarned: 0 };
  }
  const stats = profile.stats || {};
  const streak = won ? (stats.pvpStreak || 0) + 1 : 0;
  const coinsEarned = won ? WIN_REWARD : LOSS_REWARD;
  const nextProfile = {
    ...profile,
    coins: (profile.coins || 0) + coinsEarned,
    xp: (profile.xp || 0) + (won ? 50 : 20),
    pvp: { ...pvp, recorded: [...recorded, matchId].slice(-80) },
    stats: {
      ...stats,
      wins: (stats.wins || 0) + (won ? 1 : 0),
      losses: (stats.losses || 0) + (won ? 0 : 1),
      pvpWins: (stats.pvpWins || 0) + (won ? 1 : 0),
      pvpLosses: (stats.pvpLosses || 0) + (won ? 0 : 1),
      pvpStreak: streak,
      pvpBestStreak: Math.max(stats.pvpBestStreak || 0, streak),
    },
  };
  return { profile: nextProfile, recorded: true, coinsEarned };
}

/* ------------------------------------------------------------------------- */
/* Supabase RPC / table wrappers                                              */
/* ------------------------------------------------------------------------- */

async function requireClient() {
  const client = await getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');
  return client;
}

function throwError(error, fallback = 'PvP request failed.') {
  if (!error) return;
  const err = new Error(error.message || fallback);
  err.code = error.code;
  err.details = error.details;
  throw err;
}

export async function createPvpMatch(hostDeck, hostName = 'Raider') {
  const client = await requireClient();
  const { data, error } = await client.rpc('pvp_create_match', {
    p_host_deck: hostDeck,
    p_host_name: hostName,
  });
  throwError(error, 'Could not create PvP match.');
  return data;
}

export async function lookupPvpMatch(code) {
  const client = await requireClient();
  const { data, error } = await client.rpc('pvp_lookup_match', {
    p_code: String(code || '').trim().toUpperCase(),
  });
  throwError(error, 'Match code not found.');
  return data;
}

export async function joinPvpMatch({ code, guestDeck, guestName = 'Raider', state }) {
  const client = await requireClient();
  const { data, error } = await client.rpc('pvp_join_match', {
    p_code: String(code || '').trim().toUpperCase(),
    p_guest_deck: guestDeck,
    p_state: state,
    p_guest_name: guestName,
  });
  throwError(error, 'Could not join PvP match.');
  return data;
}

export async function applyPvpState({ matchId, expectedVersion, state }) {
  const client = await requireClient();
  const { data, error } = await client.rpc('pvp_apply_state', {
    p_match_id: matchId,
    p_expected_version: expectedVersion,
    p_state: state,
  });
  throwError(error, 'Could not sync the PvP move.');
  return data;
}

export async function forfeitPvpMatch(matchId) {
  const client = await requireClient();
  const { data, error } = await client.rpc('pvp_forfeit_match', {
    p_match_id: matchId,
  });
  throwError(error, 'Could not forfeit the match.');
  return data;
}

export async function fetchPvpMatch(matchId) {
  const client = await requireClient();
  const { data, error } = await client
    .from('pvp_matches')
    .select('*')
    .eq('id', matchId)
    .maybeSingle();
  throwError(error, 'Could not load PvP match.');
  return data;
}

export async function fetchMyPvpMatches(userId) {
  const client = await requireClient();
  const { data, error } = await client
    .from('pvp_matches')
    .select('*')
    .or(`host_id.eq.${userId},guest_id.eq.${userId}`)
    .order('updated_at', { ascending: false })
    .limit(30);
  throwError(error, 'Could not load your PvP matches.');
  return Array.isArray(data) ? data : [];
}

/** Subscribe to row updates for one match. Returns an unsubscribe function. */
export function subscribePvpMatch(matchId, onRow, onStatus = null) {
  let cancelled = false;
  let channel = null;
  (async () => {
    try {
      const client = await requireClient();
      if (cancelled) return;
      channel = client
        .channel(`pvp-match-${matchId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'pvp_matches',
            filter: `id=eq.${matchId}`,
          },
          (payload) => {
            if (payload?.new) onRow(payload.new);
          },
        )
        .subscribe((status) => {
          if (onStatus) onStatus(status);
        });
    } catch {
      if (onStatus) onStatus('CHANNEL_ERROR');
    }
  })();
  return () => {
    cancelled = true;
    if (channel) {
      try {
        channel.unsubscribe();
      } catch {
        // ignore unsubscribe errors
      }
    }
  };
}
