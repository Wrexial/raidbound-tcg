// ---------------------------------------------------------------------------
// Raidbound TCG — game engine (pure functions over a JSON-serializable state)
// ---------------------------------------------------------------------------

import { getCard, TYPES } from '../data/cards.js';
import { getArena } from '../data/arenas.js';
import { hasKeyword, bossKeywords } from '../data/keywords.js';
import { normalizeRules } from './rules.js';
import { getLeader, normalizeLeaderId } from '../data/leaders.js';
import { PASSIVES, hasPassive } from '../data/passives.js';
import { getTokenIdForType } from '../data/tokens.js';

export const PLAYER = 'player';
export const AI = 'ai';
export const BENCH_MAX = 3;
export const HAND_SIZE = 5;
export const LOG_LIMIT = 80;

export function otherSide(side) {
  return side === PLAYER ? AI : PLAYER;
}

const LABEL = { player: 'You', ai: 'Enemy' };

function label(side) {
  return LABEL[side];
}

function clone(state) {
  return structuredClone(state);
}

// ---------------------------------------------------------------------------
// Logging
// ---------------------------------------------------------------------------

function addLog(s, text, kind = 'info') {
  s.logSeq += 1;
  s.log.push({ id: s.logSeq, text, kind });
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

/** Append a structured visual-feedback event for the battle UI. */
function addFx(s, event) {
  s.fxSeq = (s.fxSeq || 0) + 1;
  if (!Array.isArray(s.fx)) s.fx = [];
  s.fx.push({ id: s.fxSeq, ...event });
  if (s.fx.length > LOG_LIMIT) s.fx.splice(0, s.fx.length - LOG_LIMIT);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function maxHp(boss) {
  const card = getCard(boss.cardId);
  return Math.max(1, card.hp + (boss.hpBonus || 0));
}

export function effectiveHp(boss) {
  return Math.max(0, maxHp(boss) - (boss.damage || 0));
}

/** True while a boss still has an unbroken Spell Shield keyword. */
export function hasActiveShield(boss) {
  return (
    !!boss &&
    !boss.silenced &&
    hasKeyword(getCard(boss.cardId), 'spellshield') &&
    !boss.shieldBroken
  );
}

/** True when the opponent's active boss has Taunt, blocking retreats and switches. */
export function tauntBlocksSwitch(state, side) {
  const foeActive = state.players[otherSide(side)]?.active;
  return !!foeActive && !foeActive.silenced && hasKeyword(getCard(foeActive.cardId), 'taunt');
}

export function findOwnBoss(playerState, uid) {
  if (playerState.active && playerState.active.uid === uid) {
    return { boss: playerState.active, zone: 'active' };
  }
  const b = playerState.bench.find((x) => x.uid === uid);
  if (b) return { boss: b, zone: 'bench' };
  return null;
}

export function maxAttackCost(card) {
  return Math.max(...card.attacks.map((a) => a.cost));
}

/**
 * Type matchup of one boss card against another:
 * 'strong' when card's type beats the opponent, 'weak' when the opponent's type
 * beats card, or null for neutral matchups. Used for bench QOL badges.
 */
export function typeMatchup(card, opponentCard) {
  if (!card || !opponentCard) return null;
  if (TYPES[card.type]?.strong === opponentCard.type) return 'strong';
  if (TYPES[opponentCard.type]?.strong === card.type) return 'weak';
  return null;
}

export function canAttackNow(state, side = state.activePlayer) {
  if (state.phase !== 'battle' || state.winner || state.pending) return false;
  if (state.activePlayer !== side) return false;
  if (state.turn === 1 && side === state.firstPlayer) return false;
  const p = state.players[side];
  if (!p.active || !state.players[otherSide(side)].active) return false;
  if (p.attacked) return false;
  return true;
}

/**
 * Whether a specific attack may be used right now. Unlike canAttackNow, this
 * knows the attack's Might cost, so it can apply the turn-1 exception: the
 * first player cannot use 1-Might attacks on turn 1, but a 2+ Might attack is
 * allowed if they can afford it.
 */
export function canUseAttack(state, side, attackIndex) {
  if (state.phase !== 'battle' || state.winner || state.pending) return false;
  if (state.activePlayer !== side) return false;
  const p = state.players[side];
  if (!p.active || !state.players[otherSide(side)].active) return false;
  if (p.attacked) return false;
  const attacker = getCard(p.active.cardId);
  const atk = attacker.attacks[attackIndex];
  if (!atk) return false;
  if (state.turn === 1 && side === state.firstPlayer && atk.cost < 2) return false;
  return true;
}

/** The active terrain cards in a battle (one per player's deck, if any). */
export function activeTerrains(state) {
  if (!state?.terrain) return [];
  return [state.terrain.player, state.terrain.ai].filter(Boolean);
}

/**
 * Damage an attack would deal right now, including Bloodlust, terrain bonuses and weakness.
 */
export function previewAttack(state, side = state.activePlayer, attackIndex = 0) {
  const p = state.players[side];
  const foe = state.players[otherSide(side)];
  const attacker = getCard(p.active.cardId);
  const atk = attacker.attacks[attackIndex];
  if (!atk) return { base: 0, damage: 0, strong: false, bonus: 0 };
  let arenaBonus = 0;
  const silenced = !!p.active.silenced;
  const hasAnyKeyword = !silenced && bossKeywords(attacker).length > 0;
  for (const arena of activeTerrains(state)) {
    if (arena.effect === 'damage' && arena.type === attacker.type) arenaBonus += arena.amount;
    else if (arena.effect === 'keywordDamage' && hasAnyKeyword) arenaBonus += arena.amount;
  }
  const enrageBonus = !silenced && hasKeyword(attacker, 'enrage') && p.active.damage > 0 ? 10 : 0;
  const ruleBonus = state.rules?.[side]?.attackBonus || 0;
  const passiveBonus = !silenced && hasPassive(attacker, 'ferocious') ? PASSIVES.ferocious.amount : 0;
  const giantSlayerBonus =
    !silenced &&
    foe.active &&
    hasPassive(attacker, 'giantSlayer') &&
    maxHp(foe.active) > maxHp(p.active)
      ? PASSIVES.giantSlayer.amount
      : 0;
  const phaseBonus = p.active.phaseAttackBonus || 0;
  const raidEnrageBonus = p.active.enrageAttackBonus || 0;
  const bonus =
    (p.bloodlust ? 20 : 0) +
    arenaBonus +
    enrageBonus +
    ruleBonus +
    passiveBonus +
    giantSlayerBonus +
    phaseBonus +
    raidEnrageBonus;
  const base = atk.damage + bonus;
  const defender = foe.active ? getCard(foe.active.cardId) : null;
  const strong = !!defender && TYPES[attacker.type].strong === defender.type;
  return {
    base,
    damage: strong ? base * 2 : base,
    strong,
    bonus,
    enrageBonus,
    ruleBonus,
    passiveBonus,
    giantSlayerBonus,
    phaseBonus,
    raidEnrageBonus,
  };
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makePlayerState(deckIds, rng, nextUid) {
  const deck = shuffleInPlace(
    deckIds.map((cardId) => ({ uid: nextUid(), cardId })),
    rng,
  );

  let hand = deck.splice(0, HAND_SIZE);
  // Mulligan until the opening hand has a boss (guaranteed with 6 bosses / 5 spells).
  while (!hand.some((c) => getCard(c.cardId).kind === 'boss')) {
    deck.push(...hand);
    shuffleInPlace(deck, rng);
    hand = deck.splice(0, HAND_SIZE);
  }

  return {
    hand,
    deck,
    discard: [],
    active: null,
    bench: [],
    mightAttached: false,
    attacked: false,
    spellPlayed: false,
    retreated: false,
    bloodlust: false,
    leaderUsed: false,
    mulliganUsed: false,
  };
}

export function createGame({
  playerDeck,
  aiDeck,
  rng = Math.random,
  terrainIds = {},
  rules = null,
  leaders = null,
  firstPlayer = PLAYER,
}) {
  let uidCounter = 0;
  const nextUid = () => {
    uidCounter += 1;
    return uidCounter;
  };

  return {
    terrain: {
      player: terrainIds.player ? getArena(terrainIds.player) : null,
      ai: terrainIds.ai ? getArena(terrainIds.ai) : null,
    },
    rules: normalizeRules(rules),
    leaders: {
      player: leaders?.player ? normalizeLeaderId(leaders.player) : null,
      ai: leaders?.ai ? normalizeLeaderId(leaders.ai) : null,
    },
    phase: 'setup',
    turn: 1,
    activePlayer: null,
    firstPlayer: firstPlayer === AI ? AI : PLAYER,
    winner: null,
    pending: null,
    lastHit: null,
    hitSeq: 0,
    logSeq: 0,
    log: [],
    fxSeq: 0,
    fx: [],
    players: {
      [PLAYER]: makePlayerState(playerDeck, rng, nextUid),
      [AI]: makePlayerState(aiDeck, rng, nextUid),
    },
  };
}

function beginTurn(s, side, { first = false } = {}) {
  const p = s.players[side];
  s.activePlayer = side;
  for (const key of [PLAYER, AI]) {
    s.players[key].bloodlust = false;
  }
  p.mightAttached = false;
  p.attacked = false;
  p.spellPlayed = false;
  p.retreated = false;

  if (!first) {
    // Every turn (including the very first turn after setup) draws 1.
  }
  const drawn = drawCards(s, side, 1, { silent: true });
  addLog(s, `— ${side === PLAYER ? 'Your' : "Enemy's"} turn —`, 'turn');
  if (drawn === 0) addLog(s, `${label(side)}'s deck is empty.`, 'draw');
  applyArenaStartOfTurn(s, side);
  applyRegeneration(s, side);
  applyMomentum(s, side);
  checkRaidEnrages(s);
}

function applyRegeneration(s, side) {
  const p = s.players[side];
  if (!p) return;
  for (const boss of [p.active, ...p.bench].filter(Boolean)) {
    const card = getCard(boss.cardId);
    if (boss.silenced || !hasKeyword(card, 'regenerate') || boss.damage <= 0) continue;
    const healed = Math.min(10, boss.damage);
    boss.damage -= healed;
    addLog(s, `${card.name} regenerates ${healed} HP.`, 'heal');
  }
}

function applyMomentum(s, side) {
  const p = s.players[side];
  if (!p) return;
  for (const boss of [p.active, ...p.bench].filter(Boolean)) {
    const card = getCard(boss.cardId);
    if (boss.silenced || !hasKeyword(card, 'momentum')) continue;
    boss.might += 1;
    addLog(s, `${card.name} gains +1 Might from Momentum.`, 'attach');
  }
}

function applyArenaStartOfTurn(s, side) {
  const p = s.players[side];
  if (!p?.active) return;
  const card = getCard(p.active.cardId);
  for (const arena of activeTerrains(s)) {
    if (arena.type !== card.type) continue;
    if (arena.effect === 'healStart') {
      if (p.active.damage > 0) {
        const healed = Math.min(arena.amount, p.active.damage);
        p.active.damage -= healed;
        addLog(s, `${arena.name}: ${card.name} heals ${healed} HP.`, 'heal');
      }
    } else if (arena.effect === 'mightStart') {
      p.active.might += arena.amount;
      addLog(s, `${arena.name}: ${card.name} gains ${arena.amount} Might.`, 'attach');
    }
  }
}

function makeBossInstance(instance, side, s) {
  return {
    ...instance,
    damage: 0,
    might: 0,
    hpBonus: s.rules?.[side]?.hpBonus || 0,
  };
}

function nextUid(s) {
  let max = 0;
  for (const side of [PLAYER, AI]) {
    const p = s.players[side];
    if (!p) continue;
    for (const zone of [p.hand, p.deck, p.discard, p.bench, p.active ? [p.active] : []]) {
      for (const item of zone) {
        const n = Number(item.uid);
        if (Number.isFinite(n) && n > max) max = n;
      }
    }
  }
  return max + 1;
}

function triggerSummon(s, side, sourceBoss) {
  if (!sourceBoss || s.winner || s.pending) return;
  const card = getCard(sourceBoss.cardId);
  if (!hasKeyword(card, 'summon')) return;
  const p = s.players[side];
  if (p.bench.length >= BENCH_MAX) {
    addLog(s, `${card.name} has no bench room to summon a minion.`, 'play');
    return;
  }
  const tokenId = getTokenIdForType(card.type);
  const tokenCard = getCard(tokenId);
  const token = makeBossInstance({ uid: nextUid(s), cardId: tokenId }, side, s);
  p.bench.push(token);
  applyArenaEnter(s, token);
  addLog(s, `${card.name} summons ${tokenCard.name}!`, 'play');
}

function triggerBattlecry(s, side, boss) {
  if (!boss || s.winner) return;
  const card = getCard(boss.cardId);
  if (!hasKeyword(card, 'battlecry') || !card.battlecry) return;
  const { effect, amount = 0 } = card.battlecry;
  const foeSide = otherSide(side);
  if (effect === 'might') {
    boss.might += amount;
    addLog(s, `${card.name} Battlecry: gains ${amount} Might.`, 'play');
  } else if (effect === 'damage') {
    const target = s.players[foeSide].active;
    if (!target) return;
    addLog(
      s,
      `${card.name} Battlecry: deals ${amount} damage to ${getCard(target.cardId).name}.`,
      'play',
    );
    dealDamage(s, foeSide, target.uid, amount);
  } else if (effect === 'draw') {
    drawCards(s, side, amount);
    addLog(s, `${card.name} Battlecry: draws ${amount} card${amount === 1 ? '' : 's'}.`, 'play');
  } else if (effect === 'heal') {
    const target = s.players[side].active;
    if (!target || target.damage <= 0) return;
    const healed = Math.min(amount, target.damage);
    target.damage -= healed;
    addLog(
      s,
      `${card.name} Battlecry: heals ${getCard(target.cardId).name} ${healed} HP.`,
      'heal',
    );
  }
}

function applyArenaEnter(s, boss) {
  const card = getCard(boss.cardId);
  for (const arena of activeTerrains(s)) {
    if (arena.effect !== 'mightOnPlay' || arena.type !== card.type) continue;
    boss.might += arena.amount;
    addLog(s, `${arena.name}: ${card.name} enters play with +${arena.amount} Might.`, 'attach');
  }
}

export function mulligan(state, side, rng = Math.random) {
  const s = clone(state);
  if (s.phase !== 'setup') throw new Error('You can only mulligan during setup.');
  const p = s.players[side];
  if (p.active) throw new Error('You already chose a starting boss.');
  if (p.mulliganUsed) throw new Error('You can only mulligan once per game.');
  p.deck.push(...p.hand);
  p.hand = [];
  shuffleInPlace(p.deck, rng);
  p.hand = p.deck.splice(0, HAND_SIZE);
  let guard = 0;
  while (!p.hand.some((c) => getCard(c.cardId).kind === 'boss') && p.deck.length > 0 && guard < 20) {
    guard += 1;
    p.deck.push(...p.hand);
    shuffleInPlace(p.deck, rng);
    p.hand = p.deck.splice(0, HAND_SIZE);
  }
  p.mulliganUsed = true;
  addLog(s, `${label(side)} mulligan${side === PLAYER ? '' : 's'} their opening hand.`, 'setup');
  return s;
}

export function chooseStarter(state, side, uid) {
  const s = clone(state);
  if (s.phase !== 'setup') throw new Error('The battle has already started.');
  const p = s.players[side];
  if (p.active) throw new Error('You already chose a starting boss.');
  const idx = p.hand.findIndex((c) => c.uid === uid);
  if (idx < 0) throw new Error('That card is not in your hand.');
  const card = getCard(p.hand[idx].cardId);
  if (card.kind !== 'boss') throw new Error('Choose a boss as your starting boss.');

  const [instance] = p.hand.splice(idx, 1);
  p.active = makeBossInstance(instance, side, s);
  p.active.might = s.rules?.[side]?.startMight || 0;
  addLog(s, `${label(side)} lead${side === PLAYER ? '' : 's'} with ${card.name}.`, 'setup');
  applyArenaEnter(s, p.active);

  if (s.players[PLAYER].active && s.players[AI].active) {
    // Both starters are now on the field: resolve their enter effects in
    // placement order (the side that just chose is second), then start battle.
    const firstSide = otherSide(side);
    for (const sSide of [firstSide, side]) {
      const starter = s.players[sSide].active;
      triggerBattlecry(s, sSide, starter);
      triggerSummon(s, sSide, starter);
    }
    s.phase = 'battle';
    beginTurn(s, s.firstPlayer, { first: true });
  }
  return s;
}

// ---------------------------------------------------------------------------
// Core helpers
// ---------------------------------------------------------------------------

function drawCards(s, side, count, { silent = false } = {}) {
  const p = s.players[side];
  let drawn = 0;
  for (let i = 0; i < count; i += 1) {
    if (p.deck.length === 0) break;
    p.hand.push(p.deck.shift());
    drawn += 1;
  }
  if (!silent && drawn > 0) {
    addLog(s, `${label(side)} draw${side === PLAYER ? '' : 's'} ${drawn} card${drawn === 1 ? '' : 's'}.`, 'draw');
  }
  if (drawn === 0 && !silent) {
    addLog(s, `${label(side)}'s deck is empty.`, 'draw');
  }
  return drawn;
}

function assertActiveTurn(s, side) {
  if (s.phase !== 'battle') throw new Error('The battle has not started yet.');
  if (s.winner) throw new Error('The game is over.');
  if (s.pending) throw new Error('Resolve the current prompt first.');
  if (s.activePlayer !== side) throw new Error('It is not your turn.');
}

/**
 * Apply damage to a boss. Handles KO, discard, promotion pending and win.
 * Returns { ko, activeKo, winner }.
 */
function dealDamage(s, targetSide, targetUid, amount, strong = false) {
  const tp = s.players[targetSide];
  const found = findOwnBoss(tp, targetUid);
  if (!found) throw new Error('Target boss is not in play.');
  const { boss, zone } = found;
  const card = getCard(boss.cardId);

  const max = maxHp(boss);
  boss.damage += amount;
  if (boss.damage > max) boss.damage = max;
  s.hitSeq += 1;
  s.lastHit = { seq: s.hitSeq, uid: targetUid, targetSide, amount, strong };
  addFx(s, { type: 'damage', side: targetSide, uid: targetUid, amount, strong });

  const remaining = max - boss.damage;
  if (remaining > 0) {
    triggerRaidPhase(s, targetSide, boss, card);
    triggerRaidEnrage(s, targetSide, boss, card);
    return { ko: false, activeKo: false, winner: null };
  }
  if (!boss.silenced && hasPassive(card, 'undying') && !boss.passiveUsed) {
    boss.passiveUsed = true;
    const surviveHp = Math.min(PASSIVES.undying.amount, max);
    boss.damage = max - surviveHp;
    addLog(s, `${card.name}'s Undying passive triggers — survives with ${surviveHp} HP!`, 'heal');
    return { ko: false, activeKo: false, winner: null, undying: true };
  }

  // Knockout
  if (zone === 'active') {
    tp.active = null;
  } else {
    tp.bench = tp.bench.filter((b) => b.uid !== targetUid);
  }
  tp.discard.push({ uid: boss.uid, cardId: boss.cardId });
  addLog(s, `${card.name} is defeated!`, 'ko');
  addFx(s, {
    type: 'ko',
    side: targetSide,
    uid: targetUid,
    cardId: boss.cardId,
    name: card.name,
    zone,
  });

  if (!tp.active && tp.bench.length === 0) {
    s.winner = otherSide(targetSide);
    s.pending = null;
    addLog(s, `${label(s.winner)} win${s.winner === PLAYER ? '' : 's'} the battle!`, 'win');
    return { ko: true, activeKo: zone === 'active', winner: s.winner };
  }

  if (zone === 'active') {
    s.pending = { type: 'promotion', player: targetSide, thenEndTurn: false };
    return { ko: true, activeKo: true, winner: null };
  }
  return { ko: true, activeKo: false, winner: null };
}

function checkRaidEnrages(s) {
  for (const side of [PLAYER, AI]) {
    const p = s.players[side];
    if (!p) continue;
    for (const boss of [p.active, ...p.bench].filter(Boolean)) {
      const card = getCard(boss.cardId);
      if (card.enrage) triggerRaidEnrage(s, side, boss, card);
    }
  }
}

function triggerRaidEnrage(s, side, boss, card) {
  const cfg = card.enrage;
  if (!cfg || boss.enraged || s.winner) return false;
  const max = maxHp(boss);
  const remaining = max - boss.damage;
  const hpThreshold = Number.isFinite(cfg.hpThreshold) ? cfg.hpThreshold : 0.2;
  const turnLimit = Number.isFinite(cfg.turnLimit) ? cfg.turnLimit : 12;
  let reason = null;
  if (remaining > 0 && remaining / max <= hpThreshold) {
    reason = `${Math.round(hpThreshold * 100)}% HP`;
  } else if (s.turn >= turnLimit) {
    reason = `turn ${turnLimit}`;
  }
  if (!reason) return false;
  boss.enraged = true;
  if (cfg.attackBonus) {
    boss.enrageAttackBonus = (boss.enrageAttackBonus || 0) + cfg.attackBonus;
  }
  if (cfg.might) boss.might += cfg.might;
  addLog(s, `${card.name} is ENRAGED (${reason})!`, 'leader');
  return true;
}

function triggerRaidPhase(s, side, boss, card) {
  const phase = card.phase;
  if (!phase || boss.phase2 || s.winner) return;
  const max = maxHp(boss);
  const remaining = max - boss.damage;
  if (remaining <= 0) return;
  const threshold = Number.isFinite(phase.threshold) ? phase.threshold : 0.5;
  if (remaining / max > threshold) return;

  boss.phase2 = true;
  addLog(
    s,
    `${card.name} enters Phase 2 — ${phase.name}!${phase.text ? ` ${phase.text}` : ''}`,
    'leader',
  );

  if (phase.might) boss.might += phase.might;
  if (phase.attackBonus) {
    boss.phaseAttackBonus = (boss.phaseAttackBonus || 0) + phase.attackBonus;
  }
  if (phase.heal && boss.damage > 0) {
    const healed = Math.min(phase.heal, boss.damage);
    boss.damage -= healed;
    addLog(s, `${card.name} heals ${healed} HP.`, 'heal');
  }
  if (phase.shield && hasKeyword(card, 'spellshield')) {
    boss.shieldBroken = false;
    addLog(s, `${card.name}'s Spell Shield flares back to life!`, 'leader');
  }
  if (phase.adds) {
    const owner = s.players[side];
    const tokenId = getTokenIdForType(card.type);
    const tokenCard = getCard(tokenId);
    for (let i = 0; i < phase.adds; i += 1) {
      if (owner.bench.length >= BENCH_MAX) {
        addLog(s, `${card.name} has no room to summon reinforcements.`, 'play');
        break;
      }
      const token = makeBossInstance({ uid: nextUid(s), cardId: tokenId }, side, s);
      owner.bench.push(token);
      applyArenaEnter(s, token);
      addLog(s, `${card.name} summons ${tokenCard.name}!`, 'play');
    }
  }
  if (phase.damage) {
    const foeSide = otherSide(side);
    const foe = s.players[foeSide];
    if (foe.active) {
      addLog(
        s,
        `${card.name}'s ${phase.name} deals ${phase.damage} damage to ${getCard(foe.active.cardId).name}.`,
        'leader',
      );
      dealDamage(s, foeSide, foe.active.uid, phase.damage);
    }
  }
}

function endTurnInternal(s) {
  if (s.winner) return s;
  if (s.pending) throw new Error('Resolve the current prompt first.');
  const next = otherSide(s.activePlayer);
  s.turn += 1;
  beginTurn(s, next);
  return s;
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export function attachMight(state, side, bossUid) {
  const s = clone(state);
  assertActiveTurn(s, side);
  const p = s.players[side];
  if (p.mightAttached) throw new Error('You can only channel Might once per turn.');
  const found = findOwnBoss(p, bossUid);
  if (!found) throw new Error('Choose one of your bosses.');
  found.boss.might += 1;
  p.mightAttached = true;
  addLog(s, `${label(side)} channel${side === PLAYER ? '' : 's'} Might into ${getCard(found.boss.cardId).name}.`, 'attach');
  return s;
}

export function playBoss(state, side, handUid) {
  const s = clone(state);
  assertActiveTurn(s, side);
  const p = s.players[side];
  const idx = p.hand.findIndex((c) => c.uid === handUid);
  if (idx < 0) throw new Error('That card is not in your hand.');
  const card = getCard(p.hand[idx].cardId);
  if (card.kind !== 'boss') throw new Error('That is not a boss card.');

  if (!p.active) {
    const [instance] = p.hand.splice(idx, 1);
    p.active = makeBossInstance(instance, side, s);
    addLog(s, `${label(side)} send${side === PLAYER ? '' : 's'} out ${card.name}.`, 'play');
    applyArenaEnter(s, p.active);
    triggerBattlecry(s, side, p.active);
    triggerSummon(s, side, p.active);
    return s;
  }
  if (p.bench.length >= BENCH_MAX) throw new Error('Your bench is full (max 3 bosses).');
  const [instance] = p.hand.splice(idx, 1);
  const benched = makeBossInstance(instance, side, s);
  p.bench.push(benched);
  addLog(s, `${label(side)} place${side === PLAYER ? '' : 's'} ${card.name} on the bench.`, 'play');
  applyArenaEnter(s, benched);
  triggerBattlecry(s, side, benched);
  triggerSummon(s, side, benched);
  return s;
}

export function playSpell(state, side, handUid, targetUid = null) {
  const s = clone(state);
  assertActiveTurn(s, side);
  const p = s.players[side];
  const foeSide = otherSide(side);
  const foe = s.players[foeSide];

  if (p.spellPlayed) throw new Error('You can only cast one spell per turn.');
  const idx = p.hand.findIndex((c) => c.uid === handUid);
  if (idx < 0) throw new Error('That card is not in your hand.');
  const card = getCard(p.hand[idx].cardId);
  if (card.kind !== 'spell') throw new Error('That is not a spell card.');
  const spellBonus =
    p.active && !p.active.silenced && hasPassive(getCard(p.active.cardId), 'spellPower')
      ? PASSIVES.spellPower.amount
      : 0;
  addFx(s, {
    type: 'ability',
    variant: 'spell',
    side,
    name: card.name,
    effect: card.effect,
    targetUid,
  });

  switch (card.effect) {
    case 'heal': {
      if (targetUid == null) throw new Error('Choose one of your bosses to heal.');
      const found = findOwnBoss(p, targetUid);
      if (!found) throw new Error('Choose one of your bosses to heal.');
      const boss = found.boss;
      if (boss.damage <= 0) throw new Error('That boss is already at full health.');
      const healed = Math.min(card.amount, boss.damage);
      boss.damage -= healed;
      addLog(s, `${label(side)} use${side === PLAYER ? '' : 's'} Healing Potion on ${getCard(boss.cardId).name} (+${healed} HP).`, 'spell');
      break;
    }
    case 'draw': {
      drawCards(s, side, card.amount);
      addLog(s, `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name}.`, 'spell');
      break;
    }
    case 'damage': {
      if (targetUid == null) throw new Error("Choose one of your opponent's bosses.");
      const found = findOwnBoss(foe, targetUid);
      if (!found) throw new Error("Choose one of your opponent's bosses.");
      addLog(s, `${label(side)} cast${side === PLAYER ? '' : 's'} Shadow Bolt on ${getCard(found.boss.cardId).name}.`, 'spell');
      // Consume the card before damage so the state is consistent even on KO.
      const [instance] = p.hand.splice(idx, 1);
      p.discard.push({ uid: instance.uid, cardId: instance.cardId });
      p.spellPlayed = true;
      if (hasActiveShield(found.boss)) {
        found.boss.shieldBroken = true;
        addLog(
          s,
          `${getCard(found.boss.cardId).name}'s Spell Shield absorbs ${card.name}!`,
          'spell',
        );
        return s;
      }
      dealDamage(s, foeSide, targetUid, card.amount + spellBonus);
      return s;
    }
    case 'charge': {
      if (targetUid == null) throw new Error('Choose one of your bosses.');
      const found = findOwnBoss(p, targetUid);
      if (!found) throw new Error('Choose one of your bosses.');
      found.boss.might += card.amount;
      addLog(
        s,
        `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} — ${getCard(found.boss.cardId).name} gains ${card.amount} Might.`,
        'spell',
      );
      break;
    }
    case 'healAll': {
      const own = [p.active, ...p.bench].filter(Boolean);
      let healed = 0;
      for (const boss of own) {
        const amount = Math.min(card.amount, boss.damage);
        if (amount > 0) {
          boss.damage -= amount;
          healed += amount;
        }
      }
      if (healed === 0) throw new Error('Your bosses are already at full health.');
      addLog(s, `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} (+${healed} HP total).`, 'spell');
      break;
    }
    case 'buff': {
      p.bloodlust = true;
      addLog(s, `${label(side)} cast${side === PLAYER ? '' : 's'} Bloodlust! (+20 damage to the next attack this turn)`, 'spell');
      break;
    }
    case 'switch': {
      if (targetUid == null) throw new Error('Choose a benched boss to switch in.');
      if (!p.active) throw new Error('You have no active boss.');
      if (tauntBlocksSwitch(s, side)) throw new Error('A Taunt boss blocks switching.');
      const benchIdx = p.bench.findIndex((b) => b.uid === targetUid);
      if (benchIdx < 0) throw new Error('Choose a benched boss to switch in.');
      const [incoming] = p.bench.splice(benchIdx, 1);
      const outgoing = p.active;
      p.active = incoming;
      p.bench.push(outgoing);
      addLog(s, `${label(side)} use${side === PLAYER ? '' : 's'} Shadowstep: ${getCard(incoming.cardId).name} takes the field.`, 'spell');
      break;
    }
    case 'rally': {
      const own = [p.active, ...p.bench].filter(Boolean);
      if (own.length === 0) throw new Error('You have no bosses in play.');
      for (const boss of own) boss.might += card.amount;
      addLog(
        s,
        `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} — every friendly boss gains ${card.amount} Might.`,
        'spell',
      );
      break;
    }
    case 'disarm': {
      if (targetUid == null) throw new Error("Choose one of your opponent's bosses.");
      const found = findOwnBoss(foe, targetUid);
      if (!found) throw new Error("Choose one of your opponent's bosses.");
      const boss = found.boss;
      if (boss.might <= 0) throw new Error('That boss has no Might to remove.');
      if (hasActiveShield(boss)) {
        boss.shieldBroken = true;
        addLog(
          s,
          `${getCard(boss.cardId).name}'s Spell Shield absorbs ${card.name}!`,
          'spell',
        );
        break;
      }
      const removed = Math.min(boss.might, card.amount);
      boss.might -= removed;
      addLog(
        s,
        `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} — ${getCard(boss.cardId).name} loses ${removed} Might.`,
        'spell',
      );
      break;
    }
    case 'revive': {
      let discardIdx = -1;
      for (let i = p.discard.length - 1; i >= 0; i -= 1) {
        if (getCard(p.discard[i].cardId).kind === 'boss') {
          discardIdx = i;
          break;
        }
      }
      if (discardIdx < 0) throw new Error('There is no boss in your discard pile.');
      const [returned] = p.discard.splice(discardIdx, 1);
      p.hand.push({ uid: returned.uid, cardId: returned.cardId });
      addLog(
        s,
        `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} — ${getCard(returned.cardId).name} returns to hand.`,
        'spell',
      );
      break;
    }
    case 'drain': {
      if (targetUid == null) throw new Error("Choose one of your opponent's bosses.");
      const found = findOwnBoss(foe, targetUid);
      if (!found) throw new Error("Choose one of your opponent's bosses.");
      addLog(
        s,
        `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} on ${getCard(found.boss.cardId).name}.`,
        'spell',
      );
      const [instance] = p.hand.splice(idx, 1);
      p.discard.push({ uid: instance.uid, cardId: instance.cardId });
      p.spellPlayed = true;
      if (hasActiveShield(found.boss)) {
        found.boss.shieldBroken = true;
        addLog(
          s,
          `${getCard(found.boss.cardId).name}'s Spell Shield absorbs ${card.name}!`,
          'spell',
        );
        return s;
      }
      dealDamage(s, foeSide, targetUid, card.amount + spellBonus);
      const ownActive = s.players[side].active;
      if (ownActive) {
        const healed = Math.min(card.amount, ownActive.damage);
        if (healed > 0) {
          ownActive.damage -= healed;
          addLog(s, `${label(side)} drain${side === PLAYER ? '' : 's'} ${healed} HP.`, 'heal');
        }
      }
      return s;
    }
    case 'cleave': {
      addLog(s, `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name}!`, 'spell');
      const activeTarget = foe.active ? foe.active.uid : null;
      const benchTargets = foe.bench.map((b) => b.uid);
      // Remove the spell before damage resolves so the state stays consistent on KOs.
      const [instance] = p.hand.splice(idx, 1);
      p.discard.push({ uid: instance.uid, cardId: instance.cardId });
      p.spellPlayed = true;
      if (activeTarget != null) {
        dealDamage(s, foeSide, activeTarget, card.amount + spellBonus);
      }
      for (const uid of benchTargets) {
        if (s.winner) break;
        if (findOwnBoss(s.players[foeSide], uid)) {
          dealDamage(s, foeSide, uid, card.splash + spellBonus);
        }
      }
      return s;
    }
    case 'sweep': {
      addLog(s, `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name}!`, 'spell');
      const targets = [foe.active, ...foe.bench].filter(Boolean).map((b) => b.uid);
      // Remove the spell before damage resolves so the state stays consistent on KOs.
      const [instance] = p.hand.splice(idx, 1);
      p.discard.push({ uid: instance.uid, cardId: instance.cardId });
      p.spellPlayed = true;
      for (const uid of targets) {
        if (s.winner) break;
        if (findOwnBoss(s.players[foeSide], uid)) {
          dealDamage(s, foeSide, uid, card.amount + spellBonus);
        }
      }
      return s;
    }
    case 'shieldbreak': {
      if (targetUid == null) throw new Error("Choose one of your opponent's bosses.");
      const found = findOwnBoss(foe, targetUid);
      if (!found) throw new Error("Choose one of your opponent's bosses.");
      const targetName = getCard(found.boss.cardId).name;
      addLog(s, `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} on ${targetName}.`, 'spell');
      const [instance] = p.hand.splice(idx, 1);
      p.discard.push({ uid: instance.uid, cardId: instance.cardId });
      p.spellPlayed = true;
      if (hasActiveShield(found.boss)) {
        found.boss.shieldBroken = true;
        addLog(s, `${targetName}'s Spell Shield shatters!`, 'spell');
      }
      dealDamage(s, foeSide, targetUid, card.amount + spellBonus);
      return s;
    }
    case 'execute': {
      if (targetUid == null) throw new Error("Choose one of your opponent's bosses.");
      const found = findOwnBoss(foe, targetUid);
      if (!found) throw new Error("Choose one of your opponent's bosses.");
      const dmg = (found.boss.damage > 0 ? card.bonus || card.amount : card.amount) + spellBonus;
      addLog(
        s,
        `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} on ${getCard(found.boss.cardId).name} for ${dmg} damage.`,
        'spell',
      );
      const [instance] = p.hand.splice(idx, 1);
      p.discard.push({ uid: instance.uid, cardId: instance.cardId });
      p.spellPlayed = true;
      dealDamage(s, foeSide, targetUid, dmg);
      return s;
    }
    case 'overload': {
      if (targetUid == null) throw new Error("Choose one of your opponent's bosses.");
      const found = findOwnBoss(foe, targetUid);
      if (!found) throw new Error("Choose one of your opponent's bosses.");
      const targetName = getCard(found.boss.cardId).name;
      addLog(s, `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} on ${targetName}.`, 'spell');
      const [instance] = p.hand.splice(idx, 1);
      p.discard.push({ uid: instance.uid, cardId: instance.cardId });
      p.spellPlayed = true;
      if (hasActiveShield(found.boss)) {
        found.boss.shieldBroken = true;
        addLog(s, `${targetName}'s Spell Shield absorbs ${card.name}!`, 'spell');
        return s;
      }
      if (found.boss.might > 0) {
        const removed = Math.min(found.boss.might, card.might || 2);
        found.boss.might -= removed;
        addLog(s, `${targetName} loses ${removed} Might.`, 'spell');
      }
      dealDamage(s, foeSide, targetUid, card.amount + spellBonus);
      return s;
    }
    case 'mend': {
      if (targetUid == null) throw new Error('Choose one of your bosses to mend.');
      const found = findOwnBoss(p, targetUid);
      if (!found) throw new Error('Choose one of your bosses to mend.');
      const boss = found.boss;
      const healed = Math.min(card.amount, boss.damage);
      boss.damage -= healed;
      boss.might += card.might || 1;
      addLog(
        s,
        `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} — ${getCard(boss.cardId).name} heals ${healed} HP and gains ${card.might || 1} Might.`,
        'spell',
      );
      break;
    }
    case 'inspire': {
      if (targetUid == null) throw new Error('Choose one of your bosses.');
      const found = findOwnBoss(p, targetUid);
      if (!found) throw new Error('Choose one of your bosses.');
      const boss = found.boss;
      const amount = card.amount || 1;
      boss.might += amount;
      addLog(
        s,
        `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} — ${getCard(boss.cardId).name} gains ${amount} Might.`,
        'spell',
      );
      drawCards(s, side, card.draw || 1);
      break;
    }
    case 'silence': {
      if (targetUid == null) throw new Error("Choose one of your opponent's bosses.");
      const found = findOwnBoss(foe, targetUid);
      if (!found) throw new Error("Choose one of your opponent's bosses.");
      const targetCard = getCard(found.boss.cardId);
      found.boss.silenced = true;
      found.boss.shieldBroken = true;
      addLog(
        s,
        `${label(side)} cast${side === PLAYER ? '' : 's'} ${card.name} — ${targetCard.name} is silenced!`,
        'spell',
      );
      break;
    }
    default:
      throw new Error('Unknown spell effect.');
  }

  const [instance] = p.hand.splice(idx, 1);
  p.discard.push({ uid: instance.uid, cardId: instance.cardId });
  p.spellPlayed = true;
  return s;
}

export function useLeaderPower(state, side) {
  const s = clone(state);
  assertActiveTurn(s, side);
  const p = s.players[side];
  if (p.leaderUsed) throw new Error('You already used your raid leader power this game.');
  const leaderId = s.leaders?.[side];
  if (!leaderId) throw new Error('No raid leader selected.');
  const leader = getLeader(leaderId);
  const power = leader.power;
  const amount = power.amount || 0;
  const foeSide = otherSide(side);
  const foe = s.players[foeSide];
  addFx(s, {
    type: 'ability',
    variant: 'leader',
    side,
    name: `${leader.name}: ${power.name}`,
  });

  switch (power.effect) {
    case 'damage': {
      if (!foe.active) throw new Error('The opponent has no active boss.');
      p.leaderUsed = true;
      addLog(
        s,
        `${leader.name} uses ${power.name} on ${getCard(foe.active.cardId).name} for ${amount} damage.`,
        'leader',
      );
      dealDamage(s, foeSide, foe.active.uid, amount);
      return s;
    }
    case 'drain': {
      if (!foe.active) throw new Error('The opponent has no active boss.');
      p.leaderUsed = true;
      addLog(
        s,
        `${leader.name} uses ${power.name} on ${getCard(foe.active.cardId).name} for ${amount} damage.`,
        'leader',
      );
      dealDamage(s, foeSide, foe.active.uid, amount);
      if (p.active && p.active.damage > 0) {
        const healed = Math.min(amount, p.active.damage);
        p.active.damage -= healed;
        addLog(s, `${leader.name} drains ${healed} HP.`, 'heal');
      }
      return s;
    }
    case 'heal': {
      if (!p.active) throw new Error('You have no active boss.');
      if (p.active.damage <= 0) throw new Error('Your active boss is already at full health.');
      const healed = Math.min(amount, p.active.damage);
      p.active.damage -= healed;
      p.leaderUsed = true;
      addLog(
        s,
        `${leader.name} uses ${power.name}: ${getCard(p.active.cardId).name} heals ${healed} HP.`,
        'leader',
      );
      return s;
    }
    case 'might': {
      if (!p.active) throw new Error('You have no active boss.');
      p.active.might += amount;
      p.leaderUsed = true;
      addLog(
        s,
        `${leader.name} uses ${power.name}: ${getCard(p.active.cardId).name} gains ${amount} Might.`,
        'leader',
      );
      return s;
    }
    case 'intimidate': {
      if (!foe.active) throw new Error('The opponent has no active boss.');
      if (foe.active.might <= 0) throw new Error('The enemy active boss has no Might to remove.');
      const removed = Math.min(amount, foe.active.might);
      foe.active.might -= removed;
      p.leaderUsed = true;
      addLog(
        s,
        `${leader.name} uses ${power.name}: ${getCard(foe.active.cardId).name} loses ${removed} Might.`,
        'leader',
      );
      return s;
    }
    case 'draw': {
      if (p.deck.length === 0) throw new Error('Your deck is empty.');
      p.leaderUsed = true;
      addLog(s, `${leader.name} uses ${power.name}: draw ${amount} card${amount === 1 ? '' : 's'}.`, 'leader');
      drawCards(s, side, amount);
      return s;
    }
    case 'sweep': {
      const targets = [foe.active, ...foe.bench].filter(Boolean).map((b) => b.uid);
      if (targets.length === 0) throw new Error('The opponent has no bosses in play.');
      p.leaderUsed = true;
      addLog(s, `${leader.name} uses ${power.name}!`, 'leader');
      for (const uid of targets) {
        if (s.winner) break;
        if (findOwnBoss(s.players[foeSide], uid)) {
          dealDamage(s, foeSide, uid, amount);
        }
      }
      return s;
    }
    default:
      throw new Error('Unknown leader power.');
  }
}

export function retreat(state, side, benchUid) {
  const s = clone(state);
  assertActiveTurn(s, side);
  const p = s.players[side];
  if (p.retreated) throw new Error('You can only retreat once per turn.');
  if (!p.active) throw new Error('You have no active boss.');
  if (p.bench.length === 0) throw new Error('You have no benched boss to switch in.');
  if (tauntBlocksSwitch(s, side)) throw new Error('A Taunt boss blocks retreating.');
  if (p.active.might < 1) throw new Error('Your active boss needs at least 1 Might to retreat.');
  const benchIdx = p.bench.findIndex((b) => b.uid === benchUid);
  if (benchIdx < 0) throw new Error('Choose a benched boss to switch in.');

  const activeCard = getCard(p.active.cardId);
  const [incoming] = p.bench.splice(benchIdx, 1);
  const outgoing = p.active;
  outgoing.might -= 1;
  p.active = incoming;
  p.bench.push(outgoing);
  p.retreated = true;
  addLog(
    s,
    `${label(side)} retreat${side === PLAYER ? '' : 's'} ${activeCard.name} and send${side === PLAYER ? '' : 's'} in ${getCard(incoming.cardId).name}.`,
    'retreat',
  );
  return s;
}

export function attack(state, side, attackIndex) {
  const s = clone(state);
  assertActiveTurn(s, side);
  const p = s.players[side];
  const foeSide = otherSide(side);
  const foe = s.players[foeSide];

  if (p.attacked) throw new Error('You already attacked this turn.');
  if (!p.active) throw new Error('You have no active boss.');
  if (!foe.active) throw new Error('The opponent has no active boss.');
  const attacker = getCard(p.active.cardId);
  const atk = attacker.attacks[attackIndex];
  if (!atk) throw new Error('Unknown attack.');
  if (state.turn === 1 && side === state.firstPlayer && atk.cost < 2) {
    throw new Error('The first player can only use a 2+ Might attack on turn 1.');
  }
  if (p.active.might < atk.cost) throw new Error('Not enough Might for that attack.');

  const preview = previewAttack(s, side, attackIndex);
  const defenderCard = getCard(foe.active.cardId);
  const defenderUid = foe.active.uid;
  const defenderName = defenderCard.name;
  const attackerUid = p.active.uid;
  const defenderSilenced = !!foe.active.silenced;

  addFx(s, {
    type: 'ability',
    variant: 'attack',
    side,
    uid: attackerUid,
    name: atk.name,
  });
  p.attacked = true;
  p.bloodlust = false;
  addLog(
    s,
    `${attacker.name} uses ${atk.name} on ${defenderName} for ${preview.damage} damage${preview.strong ? ' — super effective!' : ''}`,
    'attack',
  );

  const result = dealDamage(s, foeSide, defenderUid, preview.damage, preview.strong);
  if (!result.ko && !result.winner && (s.winner || s.pending)) {
    if (s.pending) s.pending.thenEndTurn = true;
    return s;
  }
  if (s.lastHit && s.lastHit.uid === defenderUid) {
    s.lastHit.attackerSide = side;
    s.lastHit.attackerUid = attackerUid;
    s.lastHit.attackerName = attacker.name;
    s.lastHit.attackName = atk.name;
    s.lastHit.kind = 'attack';
  }

  // Thorns: if the defender survived and is not silenced, retaliate.
  if (
    !result.ko &&
    !result.winner &&
    !defenderSilenced &&
    hasPassive(defenderCard, 'thorns')
  ) {
    if (findOwnBoss(s.players[side], attackerUid)) {
      addLog(
        s,
        `${defenderName}'s Thorns deals ${PASSIVES.thorns.amount} damage to ${attacker.name}.`,
        'attack',
      );
      dealDamage(s, side, attackerUid, PASSIVES.thorns.amount);
    }
  }

  // Lifesteal: heal the attacker for 10 if it is still alive and not silenced.
  const attackerBoss = s.players[side].active;
  if (
    attackerBoss &&
    !attackerBoss.silenced &&
    hasKeyword(getCard(attackerBoss.cardId), 'lifesteal') &&
    attackerBoss.damage > 0
  ) {
    const healed = Math.min(10, attackerBoss.damage);
    attackerBoss.damage -= healed;
    addLog(s, `${attacker.name} lifesteals ${healed} HP.`, 'heal');
  }

  if (s.winner) return s;
  if (s.pending) {
    s.pending.thenEndTurn = true;
    return s;
  }
  endTurnInternal(s);
  return s;
}

export function endTurn(state, side) {
  const s = clone(state);
  assertActiveTurn(s, side);
  return endTurnInternal(s);
}

export function promote(state, side, benchUid) {
  const s = clone(state);
  if (!s.pending || s.pending.type !== 'promotion' || s.pending.player !== side) {
    throw new Error('No promotion is pending.');
  }
  const p = s.players[side];
  const idx = p.bench.findIndex((b) => b.uid === benchUid);
  if (idx < 0) throw new Error('Choose a benched boss.');
  const [incoming] = p.bench.splice(idx, 1);
  const thenEndTurn = s.pending.thenEndTurn;
  p.active = incoming;
  s.pending = null;
  addLog(s, `${label(side)} send${side === PLAYER ? '' : 's'} in ${getCard(incoming.cardId).name}.`, 'promote');
  if (thenEndTurn) endTurnInternal(s);
  return s;
}

// ---------------------------------------------------------------------------
// Action router (used by UI + AI)
// ---------------------------------------------------------------------------

/**
 * Routes an action object:
 *  { type: 'attach', side, bossUid }
 *  { type: 'playBoss', side, uid }
 *  { type: 'spell', side, uid, targetUid }
 *  { type: 'retreat', side, benchUid }
 *  { type: 'attack', side, attackIndex }
 *  { type: 'endTurn', side }
 *  { type: 'promote', side, uid }
 *  { type: 'chooseStarter', side, uid }
 */
export function applyAction(state, action) {
  const { side } = action;
  switch (action.type) {
    case 'chooseStarter':
      return chooseStarter(state, side, action.uid);
    case 'mulligan':
      return mulligan(state, side);
    case 'attach':
      return attachMight(state, side, action.bossUid);
    case 'playBoss':
      return playBoss(state, side, action.uid);
    case 'spell':
      return playSpell(state, side, action.uid, action.targetUid ?? null);
    case 'retreat':
      return retreat(state, side, action.benchUid);
    case 'leaderPower':
      return useLeaderPower(state, side);
    case 'attack':
      return attack(state, side, action.attackIndex);
    case 'endTurn':
      return endTurn(state, side);
    case 'promote':
      return promote(state, side, action.uid);
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}
