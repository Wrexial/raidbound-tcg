// ---------------------------------------------------------------------------
// Raidbound TCG — AI opponent
// Returns the next action for the AI to take given the current state.
// ---------------------------------------------------------------------------

import { getCard, TYPES } from '../data/cards.js';
import { getLeader } from '../data/leaders.js';
import {
  AI,
  PLAYER,
  otherSide,
  effectiveHp,
  previewAttack,
  canUseAttack,
  maxAttackCost,
  hasActiveShield,
  tauntBlocksSwitch,
} from './engine.js';

export const AI_DIFFICULTIES = [
  { id: 'easy', name: 'Easy' },
  { id: 'normal', name: 'Normal' },
  { id: 'hard', name: 'Hard' },
];

export function normalizeAiDifficulty(value) {
  return AI_DIFFICULTIES.some((d) => d.id === value) ? value : 'normal';
}

function bestAttackDamage(card) {
  return Math.max(...card.attacks.map((a) => a.damage));
}

function bossScore(card, might = 0) {
  return card.hp + bestAttackDamage(card) * 0.5 + might * 4;
}

function teamBosses(playerState) {
  return [playerState.active, ...playerState.bench].filter(Boolean);
}

function typeBonus(card, defenderCard) {
  return defenderCard && TYPES[card.type].strong === defenderCard.type ? 20 : 0;
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

export function chooseAiStarter(state, side = AI) {
  const me = state.players[side];
  const foe = state.players[otherSide(side)];
  const foeCard = foe.active ? getCard(foe.active.cardId) : null;
  const candidates = me.hand.filter((c) => getCard(c.cardId).kind === 'boss');
  let best = candidates[0];
  let bestScore = -Infinity;
  for (const c of candidates) {
    const card = getCard(c.cardId);
    const score = bossScore(card) + typeBonus(card, foeCard);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best ? best.uid : null;
}

export function chooseAiPromotion(state, side = AI) {
  const me = state.players[side];
  const foe = state.players[otherSide(side)];
  const foeCard = foe.active ? getCard(foe.active.cardId) : null;
  let bestUid = null;
  let bestScore = -Infinity;
  for (const b of me.bench) {
    const card = getCard(b.cardId);
    // Prefer bosses that can attack right away and hit the opponent's weakness.
    const affordable = card.attacks.filter((a) => a.cost <= b.might);
    const immediate = affordable.length ? Math.max(...affordable.map((a) => a.damage)) : 0;
    const score =
      effectiveHp(b) +
      bossScore(card) * 0.4 +
      immediate +
      typeBonus(card, foeCard);
    if (score > bestScore) {
      bestScore = score;
      bestUid = b.uid;
    }
  }
  return bestUid;
}

// ---------------------------------------------------------------------------
// Next action
// ---------------------------------------------------------------------------

export function nextAiAction(state, side = AI, difficulty = 'normal') {
  const diff = normalizeAiDifficulty(difficulty);
  if (state.phase !== 'battle' || state.winner) return null;

  if (state.pending) {
    if (state.pending.type === 'promotion' && state.pending.player === side) {
      const uid = chooseAiPromotion(state, side);
      return uid == null ? null : { type: 'promote', side, uid };
    }
    return null;
  }

  if (state.activePlayer !== side) return null;

  const ai = state.players[side];
  const foe = state.players[otherSide(side)];
  const hand = ai.hand;
  const bossCards = hand.filter((c) => getCard(c.cardId).kind === 'boss');
  const spellCards = hand.filter((c) => getCard(c.cardId).kind === 'spell');

  const active = ai.active;
  const activeCard = active ? getCard(active.cardId) : null;

  // 1. No active boss: send out the best boss in hand.
  if (!active) {
    if (!bossCards.length) return { type: 'endTurn', side };
    const pick = bossCards
      .map((c) => ({ c, card: getCard(c.cardId) }))
      .sort((a, b) => bossScore(b.card) - bossScore(a.card))[0];
    return { type: 'playBoss', side, uid: pick.c.uid };
  }

  // 2. Channel Might once per turn.
  if (!ai.mightAttached) {
    const maxCost = maxAttackCost(activeCard);
    if (active.might < maxCost) {
      return { type: 'attach', side, bossUid: active.uid };
    }
    // Active boss is fully charged: power up a benched boss instead.
    const benchNeeding = ai.bench
      .filter((b) => b.might < maxAttackCost(getCard(b.cardId)))
      .map((b) => ({ b, card: getCard(b.cardId) }))
      .sort((a, b) => bestAttackDamage(b.card) - bestAttackDamage(a.card));
    if (benchNeeding.length) {
      return { type: 'attach', side, bossUid: benchNeeding[0].b.uid };
    }
    return { type: 'attach', side, bossUid: active.uid };
  }

  // 3. Fill the bench with bosses.
  if (ai.bench.length < 3 && bossCards.length > 0) {
    const pick = bossCards
      .map((c) => ({ c, card: getCard(c.cardId) }))
      .sort((a, b) => bossScore(b.card) - bossScore(a.card))[0];
    return { type: 'playBoss', side, uid: pick.c.uid };
  }

  // 3b. Use the raid leader power once per game (Normal / Hard).
  if (diff !== 'easy' && !ai.leaderUsed && state.leaders?.[side]) {
    const leader = getLeader(state.leaders[side]);
    const effect = leader.power.effect;
    const amount = leader.power.amount || 0;
    let useLeader = false;
    if (effect === 'damage' || effect === 'drain') {
      useLeader = !!foe.active;
    } else if (effect === 'sweep') {
      useLeader = [foe.active, ...foe.bench].filter(Boolean).length > 0;
    } else if (effect === 'heal') {
      useLeader = !!(active && active.damage >= Math.min(amount, 10));
    } else if (effect === 'might') {
      useLeader = !!(active && activeCard && active.might < maxAttackCost(activeCard));
    } else if (effect === 'intimidate') {
      useLeader = !!(foe.active && foe.active.might > 0);
    } else if (effect === 'draw') {
      useLeader = ai.deck.length > 0 && ai.hand.length <= 4;
    }
    if (useLeader) return { type: 'leaderPower', side };
  }

  const affordable = activeCard.attacks
    .map((atk, index) => ({ ...atk, index }))
    .filter((atk) => atk.cost <= active.might)
    .map((atk) => ({ ...atk, ...previewAttack(state, side, atk.index) }));

  const foeActiveHp = foe.active ? effectiveHp(foe.active) : Infinity;
  const hasLethalOnActive = affordable.some((a) => a.damage >= foeActiveHp);

  const healthiestBench = [...ai.bench].sort((a, b) => effectiveHp(b) - effectiveHp(a))[0];
  const willRetreat =
    !ai.retreated &&
    !tauntBlocksSwitch(state, side) &&
    ai.bench.length > 0 &&
    active.might >= 1 &&
    effectiveHp(active) <= 25 &&
    !hasLethalOnActive &&
    healthiestBench &&
    effectiveHp(healthiestBench) >= 50 &&
    effectiveHp(healthiestBench) > effectiveHp(active) + 20;

  // 4. Cast one spell (Normal / Hard).
  if (diff !== 'easy' && !ai.spellPlayed && spellCards.length > 0) {
    const findSpell = (effect) =>
      spellCards.find((c) => getCard(c.cardId).effect === effect);

    // 4a. Heal the most damaged boss if it has taken serious damage.
    const potion = findSpell('heal');
    if (potion) {
      const own = teamBosses(ai)
        .map((b) => ({ b, card: getCard(b.cardId), dmg: b.damage }))
        .filter((x) => x.dmg >= 30)
        .sort((a, b) => b.dmg - a.dmg);
      if (own.length) {
        return { type: 'spell', side, uid: potion.uid, targetUid: own[0].b.uid };
      }
    }

    // 4a-2. Mend a damaged boss and attach Might with it.
    const mend = findSpell('mend');
    if (mend) {
      const own = teamBosses(ai)
        .map((b) => ({ b, card: getCard(b.cardId), dmg: b.damage }))
        .filter((x) => x.dmg >= 20)
        .sort((a, b) => b.dmg - a.dmg);
      if (own.length) {
        return { type: 'spell', side, uid: mend.uid, targetUid: own[0].b.uid };
      }
    }

    // 4b. Prayer of Healing when several of our bosses are hurt.
    const prayer = findSpell('healAll');
    if (prayer) {
      const amount = getCard(prayer.cardId).amount;
      const potential = teamBosses(ai).reduce((sum, b) => sum + Math.min(b.damage, amount), 0);
      if (potential >= 35) {
        return { type: 'spell', side, uid: prayer.uid };
      }
    }

    // 4c. Damage spells (Shadow Bolt / Pyroblast) to finish off an enemy boss.
    const damageSpells = spellCards
      .filter((c) => getCard(c.cardId).effect === 'damage')
      .sort((a, b) => getCard(b.cardId).amount - getCard(a.cardId).amount);
    for (const bolt of damageSpells) {
      const amount = getCard(bolt.cardId).amount;
      if (foe.active && !hasActiveShield(foe.active) && effectiveHp(foe.active) <= amount) {
        return { type: 'spell', side, uid: bolt.uid, targetUid: foe.active.uid };
      }
      const weakBench = foe.bench.find(
        (b) => !hasActiveShield(b) && effectiveHp(b) <= amount,
      );
      if (!willRetreat && weakBench) {
        return { type: 'spell', side, uid: bolt.uid, targetUid: weakBench.uid };
      }
    }

    // 4c-1. Execute a damaged enemy boss within its 40-damage range.
    const execute = findSpell('execute');
    if (execute) {
      const ex = getCard(execute.cardId);
      const range = ex.bonus || 40;
      const targets = [foe.active, ...foe.bench].filter(Boolean);
      const hit = targets.find((b) => b.damage > 0 && effectiveHp(b) <= range);
      if (hit) return { type: 'spell', side, uid: execute.uid, targetUid: hit.uid };
    }

    // 4c-1b. Shield Breaker on a Spell Shield boss it can finish (or open up).
    const shieldbreak = findSpell('shieldbreak');
    if (shieldbreak) {
      const amount = getCard(shieldbreak.cardId).amount;
      const shielded = [foe.active, ...foe.bench].filter(Boolean).filter(hasActiveShield);
      const lethal = shielded.find((b) => effectiveHp(b) <= amount);
      if (lethal) return { type: 'spell', side, uid: shieldbreak.uid, targetUid: lethal.uid };
      if (foe.active && hasActiveShield(foe.active) && foe.active.might >= 2) {
        return { type: 'spell', side, uid: shieldbreak.uid, targetUid: foe.active.uid };
      }
    }

    // 4c-1c. Overload a threatened enemy boss or finish with it.
    const overload = findSpell('overload');
    if (overload) {
      const oc = getCard(overload.cardId);
      const targets = [foe.active, ...foe.bench].filter(Boolean);
      const best = targets.find(
        (b) => !hasActiveShield(b) && (effectiveHp(b) <= oc.amount || (b.might > 0 && effectiveHp(b) <= oc.amount + 15)),
      );
      if (best) return { type: 'spell', side, uid: overload.uid, targetUid: best.uid };
    }

    // 4c-2. Drain Life to finish a boss or patch up our active boss.
    const drain = findSpell('drain');
    if (drain) {
      const amount = getCard(drain.cardId).amount;
      if (foe.active && !hasActiveShield(foe.active) && effectiveHp(foe.active) <= amount) {
        return { type: 'spell', side, uid: drain.uid, targetUid: foe.active.uid };
      }
      const weakBench = foe.bench.find((b) => !hasActiveShield(b) && effectiveHp(b) <= amount);
      if (!willRetreat && weakBench) {
        return { type: 'spell', side, uid: drain.uid, targetUid: weakBench.uid };
      }
      if (foe.active && !hasActiveShield(foe.active) && active.damage >= 25) {
        return { type: 'spell', side, uid: drain.uid, targetUid: foe.active.uid };
      }
    }

    // 4d. Frost Nova when it knocks out any enemy boss.
    const nova = findSpell('sweep');
    if (nova) {
      const amount = getCard(nova.cardId).amount;
      const targets = [foe.active, ...foe.bench].filter(Boolean);
      if (targets.some((b) => effectiveHp(b) <= amount)) {
        return { type: 'spell', side, uid: nova.uid };
      }
    }

    // 4d-2. Cleave when it knocks out the active boss or any benched boss.
    const cleave = findSpell('cleave');
    if (cleave) {
      const cleaveCard = getCard(cleave.cardId);
      const activeFalls = foe.active && effectiveHp(foe.active) <= cleaveCard.amount;
      const benchFalls = foe.bench.some((b) => effectiveHp(b) <= cleaveCard.splash);
      if (activeFalls || benchFalls) {
        return { type: 'spell', side, uid: cleave.uid };
      }
    }

    // 4d-3. Disarm an enemy boss whose best attack would be weakened.
    const disarm = findSpell('disarm');
    if (disarm) {
      const amount = getCard(disarm.cardId).amount;
      const ourActiveCard = active ? getCard(active.cardId) : null;
      const threat = (boss, might) => {
        const card = getCard(boss.cardId);
        const strong = ourActiveCard && TYPES[card.type].strong === ourActiveCard.type;
        let best = 0;
        for (const atk of card.attacks) {
          if (atk.cost <= might) best = Math.max(best, strong ? atk.damage * 2 : atk.damage);
        }
        return best;
      };
      let best = null;
      let bestReduction = 0;
      for (const b of [foe.active, ...foe.bench].filter(Boolean)) {
        if (b.might <= 0 || hasActiveShield(b)) continue;
        const before = threat(b, b.might);
        const after = threat(b, Math.max(0, b.might - amount));
        const reduction = before - after;
        if (reduction > bestReduction) {
          bestReduction = reduction;
          best = b;
        }
      }
      if (best) {
        return { type: 'spell', side, uid: disarm.uid, targetUid: best.uid };
      }
    }

    // 4e. Shadowstep out of danger.
    const step = findSpell('switch');
    if (step && willRetreat) {
      return { type: 'spell', side, uid: step.uid, targetUid: healthiestBench.uid };
    }

    // 4f. Innervate when it unlocks a stronger attack right now.
    const charge = findSpell('charge');
    if (charge) {
      const amount = getCard(charge.cardId).amount;
      const options = activeCard.attacks.map((atk, index) => ({
        ...atk,
        ...previewAttack(state, side, index),
      }));
      const currentBest = options
        .filter((atk) => atk.cost <= active.might)
        .reduce((best, atk) => Math.max(best, atk.damage), 0);
      const chargedBest = options
        .filter((atk) => atk.cost <= active.might + amount)
        .reduce((best, atk) => Math.max(best, atk.damage), 0);
      if (chargedBest > currentBest) {
        return { type: 'spell', side, uid: charge.uid, targetUid: active.uid };
      }
    }

    // 4f-2. Rallying Cry when it unlocks a stronger attack right now.
    const rally = findSpell('rally');
    if (rally) {
      const amount = getCard(rally.cardId).amount;
      const options = activeCard.attacks.map((atk, index) => ({
        ...atk,
        ...previewAttack(state, side, index),
      }));
      const currentBest = options
        .filter((atk) => atk.cost <= active.might)
        .reduce((best, atk) => Math.max(best, atk.damage), 0);
      const ralliedBest = options
        .filter((atk) => atk.cost <= active.might + amount)
        .reduce((best, atk) => Math.max(best, atk.damage), 0);
      if (ralliedBest > currentBest) {
        return { type: 'spell', side, uid: rally.uid };
      }
    }

    // 4g. Bloodlust before attacking.
    const lust = findSpell('buff');
    const canAtk = affordable.some((a) => canUseAttack(state, side, a.index));
    if (lust && canAtk && !willRetreat && affordable.length > 0) {
      return { type: 'spell', side, uid: lust.uid };
    }

    // 4h. Innervate a benched boss if the active one is already charged.
    if (charge) {
      const amount = getCard(charge.cardId).amount;
      const benchNeeding = ai.bench
        .filter((b) => b.might < maxAttackCost(getCard(b.cardId)))
        .map((b) => ({ b, card: getCard(b.cardId) }))
        .sort((a, b) => bestAttackDamage(b.card) - bestAttackDamage(a.card));
      if (benchNeeding.length) {
        return { type: 'spell', side, uid: charge.uid, targetUid: benchNeeding[0].b.uid };
      }
    }

    // 4h-2. Rallying Cry benched bosses if several still need Might.
    if (rally) {
      const amount = getCard(rally.cardId).amount;
      const needing = teamBosses(ai).filter(
        (b) => b.might < maxAttackCost(getCard(b.cardId)),
      );
      if (needing.length >= 2) {
        return { type: 'spell', side, uid: rally.uid };
      }
    }

    // 4h-3. Warhorn: attach Might to the active boss and draw a card.
    const warhorn = findSpell('inspire');
    if (warhorn) {
      const amount = getCard(warhorn.cardId).amount || 1;
      if (active && active.might < maxAttackCost(activeCard)) {
        return { type: 'spell', side, uid: warhorn.uid, targetUid: active.uid };
      }
      const benchNeeding = ai.bench
        .filter((b) => b.might < maxAttackCost(getCard(b.cardId)))
        .map((b) => ({ b, card: getCard(b.cardId) }))
        .sort((a, b) => bestAttackDamage(b.card) - bestAttackDamage(a.card));
      if (benchNeeding.length) {
        return { type: 'spell', side, uid: warhorn.uid, targetUid: benchNeeding[0].b.uid };
      }
    }

    // 4i. Resurrection when we are out of bosses in hand.
    const revive = findSpell('revive');
    if (
      revive &&
      bossCards.length === 0 &&
      ai.discard.some((c) => getCard(c.cardId).kind === 'boss')
    ) {
      return { type: 'spell', side, uid: revive.uid };
    }

    // 4j. Draw spell (Arcane Intellect / Sprint) — always fine if nothing better to do.
    const intellect = findSpell('draw');
    if (intellect) {
      return { type: 'spell', side, uid: intellect.uid };
    }
  }

  // 5. Retreat a wounded active boss (Normal / Hard).
  if (diff !== 'easy' && willRetreat) {
    return { type: 'retreat', side, benchUid: healthiestBench.uid };
  }

  // 6. Attack with the strongest legal affordable attack.
  const legalAttacks = affordable.filter((a) => canUseAttack(state, side, a.index));
  if (legalAttacks.length > 0) {
    const best = [...legalAttacks].sort((a, b) => b.damage - a.damage || a.cost - b.cost)[0];
    return { type: 'attack', side, attackIndex: best.index };
  }

  // 7. Nothing else to do.
  return { type: 'endTurn', side };
}

