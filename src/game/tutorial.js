// ---------------------------------------------------------------------------
// Raidbound TCG — Guided Tutorial Battle (scripted first fight)
// ---------------------------------------------------------------------------

import { getCard } from '../data/cards.js';
import { applyAction } from './engine.js';

export function createTutorialState() {
  return {
    phase: 'battle',
    turn: 1,
    activePlayer: 'player',
    firstPlayer: 'player',
    winner: null,
    pending: null,
    lastHit: null,
    hitSeq: 0,
    logSeq: 0,
    log: [],
    rules: {
      player: { hpBonus: 0, attackBonus: 0, startMight: 0 },
      ai: { hpBonus: 0, attackBonus: 0, startMight: 0 },
    },
    terrain: { player: null, ai: null },
    leaders: { player: 'anduin', ai: 'jaina' },
    players: {
      player: {
        hand: [{ uid: 30, cardId: 'cenarius' }],
        deck: [],
        discard: [],
        active: { uid: 1, cardId: 'ragnaros', damage: 0, might: 0 },
        bench: [],
        mightAttached: false,
        attacked: false,
        spellPlayed: false,
        retreated: false,
        bloodlust: false,
        leaderUsed: false,
      },
      ai: {
        hand: [],
        deck: [],
        discard: [],
        active: { uid: 2, cardId: 'sindragosa', damage: 0, might: 0 },
        bench: [],
        mightAttached: false,
        attacked: false,
        spellPlayed: false,
        retreated: false,
        bloodlust: false,
        leaderUsed: false,
      },
    },
  };
}

export function getTutorialGuide(state) {
  const p = state.players.player;
  if (state.winner === 'player') {
    return {
      step: 5,
      total: 4,
      text: 'Tutorial complete! You channelled Might, played a boss, used your Raid Leader and landed a super-effective 2-Might attack.',
      allowed: () => false,
    };
  }
  if (!p.mightAttached) {
    return {
      step: 1,
      total: 4,
      text: 'Click “Channel Might”, then click Ragnaros to attach 1 Might to him.',
      allowed: (action) => action.type === 'attach',
    };
  }
  if (p.bench.length === 0) {
    return {
      step: 2,
      total: 4,
      text: 'Click Cenarius in your hand to play him onto your bench. (You can have up to 3 benched bosses.)',
      allowed: (action) => action.type === 'playBoss',
    };
  }
  if (!p.leaderUsed) {
    return {
      step: 3,
      total: 4,
      text: 'Click “✦ Power Word: Fortitude” to use Anduin’s leader power and give Ragnaros +1 Might — 2 Might total!',
      allowed: (action) => action.type === 'leaderPower',
    };
  }
  if (!p.attacked) {
    return {
      step: 4,
      total: 4,
      text: 'Click “Wrath of Ragnaros” (2 Might). Fire is strong against Frost, so it deals 130 damage and defeats Sindragosa!',
      allowed: (action) => action.type === 'attack' && action.attackIndex === 1,
    };
  }
  return {
    step: 4,
    total: 4,
    text: 'The tutorial battle is wrapping up…',
    allowed: () => false,
  };
}

/** Apply the step-by-step scripted solution (used by tests and hints). */
export function solveTutorial() {
  let s = createTutorialState();
  const p = () => s.players.player;
  s = applyAction(s, { type: 'attach', side: 'player', bossUid: p().active.uid });
  s = applyAction(s, { type: 'playBoss', side: 'player', uid: p().hand[0].uid });
  s = applyAction(s, { type: 'leaderPower', side: 'player' });
  s = applyAction(s, { type: 'attack', side: 'player', attackIndex: 1 });
  return s;
}

export function tutorialBossNames() {
  return {
    player: getCard('ragnaros').name,
    bench: getCard('cenarius').name,
    enemy: getCard('sindragosa').name,
  };
}
