// ---------------------------------------------------------------------------
// Raidbound TCG — Puzzle boards ("Win this turn" challenges)
// Each puzzle starts mid-battle with fixed hands/boards; solve it in one turn.
// States use the same shape as the game engine's state.
// ---------------------------------------------------------------------------

function boss(uid, cardId, extra = {}) {
  return { uid, cardId, damage: 0, might: 0, ...extra };
}

function player(overrides = {}) {
  return {
    hand: [],
    deck: [],
    discard: [],
    active: null,
    bench: [],
    mightAttached: false,
    attacked: false,
    spellPlayed: false,
    retreated: false,
    bloodlust: false,
    leaderUsed: false,
    ...overrides,
  };
}

const EMPTY_RULES = {
  player: { hpBonus: 0, attackBonus: 0, startMight: 0 },
  ai: { hpBonus: 0, attackBonus: 0, startMight: 0 },
};

function makeState({
  playerActive,
  playerMight = 0,
  playerBench = [],
  playerHand = [],
  playerDeck = [],
  playerDiscard = [],
  playerLeader = 'anduin',
  aiActive,
  aiDamage = 0,
  aiMight = 0,
  aiBench = [],
  aiLeader = 'jaina',
  terrain = null,
}) {
  return {
    phase: 'battle',
    turn: 2,
    activePlayer: 'player',
    firstPlayer: 'player',
    winner: null,
    pending: null,
    lastHit: null,
    hitSeq: 0,
    logSeq: 0,
    log: [],
    rules: structuredClone(EMPTY_RULES),
    terrain: { player: terrain || null, ai: null },
    leaders: { player: playerLeader, ai: aiLeader },
    players: {
      player: player({
        active: playerActive
          ? boss(1, playerActive.cardId, {
              damage: playerActive.damage || 0,
              might: playerMight,
            })
          : null,
        bench: playerBench.map((b, i) =>
          boss(10 + i, b.cardId, {
            damage: b.damage || 0,
            might: b.might || 0,
          }),
        ),
        hand: playerHand.map((id, i) => ({ uid: 30 + i, cardId: id })),
        deck: playerDeck.map((id, i) => ({ uid: 60 + i, cardId: id })),
        discard: playerDiscard.map((id, i) => ({ uid: 80 + i, cardId: id })),
      }),
      ai: player({
        active: aiActive ? boss(2, aiActive.cardId, { damage: aiDamage, might: aiMight }) : null,
        bench: aiBench.map((b, i) =>
          boss(20 + i, b.cardId, {
            damage: b.damage || 0,
            might: b.might || 0,
          }),
        ),
      }),
    },
  };
}

export const PUZZLES = [
  {
    id: 'first-strike',
    name: 'First Strike',
    difficulty: 'Easy',
    description: 'Ragnaros has the firepower to one-shot Sindragosa — if you can reach 2 Might.',
    hint: 'Channel Might + Power Word: Fortitude = 2 Might, then Wrath of Ragnaros deals 130 damage to a Frost boss.',
    rewardCoins: 60,
    rewardDust: 10,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerLeader: 'anduin',
      aiActive: { cardId: 'sindragosa' },
    }),
  },
  {
    id: 'cleave-the-pack',
    name: 'Cleave the Pack',
    difficulty: 'Easy',
    description: 'Three weakened enemies stand in your way. One well-placed Cleave ends them all.',
    hint: 'Cleave hits the active boss for 20 and every benched boss for 10 — enough for all three.',
    rewardCoins: 80,
    rewardDust: 15,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerLeader: 'ragnaros',
      playerHand: ['cleave'],
      aiActive: { cardId: 'onyxia' },
      aiDamage: 95, // Onyxia 110 HP -> 15 left
      aiBench: [
        { cardId: 'fyrakk', damage: 105 }, // 110 HP -> 5 left
        { cardId: 'mannoroth', damage: 105 }, // 110 HP -> 5 left
      ],
    }),
  },
  {
    id: 'break-the-ward',
    name: 'Break the Ward',
    difficulty: 'Medium',
    description: 'Onyxia hides behind a Spell Shield. Shatter it, then finish her with Thorns.',
    hint: 'Shield Breaker removes Spell Shield and deals 15; Cenarius then attacks for 20 with Thorns to finish the 35 HP left.',
    rewardCoins: 100,
    rewardDust: 20,
    state: makeState({
      playerActive: { cardId: 'cenarius' },
      playerMight: 1,
      playerHand: ['shieldbreak'],
      playerLeader: 'medivh',
      aiActive: { cardId: 'onyxia' },
      aiDamage: 75, // 110 HP -> 35 left
    }),
  },
  {
    id: 'silence-the-undying',
    name: 'Silence the Undying',
    difficulty: 'Medium',
    description:
      'The Lich King clings to his Undying pact. Strip it with Silence, then finish him this turn.',
    hint: 'Silence removes Taunt and Undying. Then use Ragnaros\'s Molten Blast (10) and Wrath of Ragnaros (65): 10 + 65 = 75 > 60 HP.',
    rewardCoins: 110,
    rewardDust: 22,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerMight: 2,
      playerLeader: 'ragnaros',
      playerHand: ['silence'],
      aiActive: { cardId: 'lich-king' },
      aiDamage: 80, // 140 HP -> 60 left
    }),
  },
  {
    id: 'overload-finish',
    name: 'Overload Finish',
    difficulty: 'Medium',
    description:
      'Mannoroth has 45 HP left and is surging with Might. Overload him, then finish with Sulfuras Smash.',
    hint: 'Overload deals 10 and strips 2 Might; Sulfuras Smash deals 35 (30 + Ferocious 5). 10 + 35 = 45.',
    rewardCoins: 110,
    rewardDust: 22,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerMight: 1,
      playerLeader: 'medivh',
      playerHand: ['overload'],
      aiActive: { cardId: 'mannoroth' },
      aiMight: 3,
      aiDamage: 65, // 110 HP -> 45 left
    }),
  },
  {
    id: 'storm-of-the-betrayer',
    name: 'Storm of the Betrayer',
    difficulty: 'Hard',
    description: 'Fyrakk hides behind two low-HP guards. Clear the bench first, then strike the leader.',
    hint: 'Fel Barrage hits every enemy for 4 (killing both guards and softening Fyrakk), then Sulfuras Smash finishes him.',
    rewardCoins: 120,
    rewardDust: 25,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerMight: 1,
      playerLeader: 'illidan',
      aiActive: { cardId: 'fyrakk' },
      aiDamage: 90, // 110 -> 20 left
      aiBench: [
        { cardId: 'onyxia', damage: 106 }, // 110 HP -> 4 left
        { cardId: 'mannoroth', damage: 106 }, // 110 HP -> 4 left
      ],
    }),
  },
  {
    id: 'bloodlust-gambit',
    name: 'Bloodlust Gambit',
    difficulty: 'Easy',
    description:
      'Sapphiron is at full health and Onyxia only has 1 Might to work with. Make this attack count.',
    hint: "Bloodlust adds +20 to your next attack; Tail Swipe then deals (25 + 5 Ferocious + 20) × 2 weakness = 100 damage.",
    rewardCoins: 90,
    rewardDust: 16,
    state: makeState({
      playerActive: { cardId: 'onyxia' },
      playerMight: 1,
      playerLeader: 'malfurion',
      playerHand: ['bloodlust'],
      aiActive: { cardId: 'sapphiron' },
    }),
  },
  {
    id: 'switchblade',
    name: 'Switchblade',
    difficulty: 'Medium',
    description:
      'Cenarius is out of Might, but Ragnaros is waiting on the bench with 2 Might ready. Bring him in.',
    hint: 'Shadowstep ignores the retreat cost — swap in Ragnaros and use Wrath of Ragnaros (60 + 5 Ferocious = 65).',
    rewardCoins: 105,
    rewardDust: 21,
    state: makeState({
      playerActive: { cardId: 'cenarius' },
      playerLeader: 'malfurion',
      playerBench: [{ cardId: 'ragnaros', might: 2 }],
      playerHand: ['shadowstep'],
      aiActive: { cardId: 'onyxia' },
      aiDamage: 45, // 110 HP -> 65 left
    }),
  },
  {
    id: 'draw-the-dragon',
    name: 'Draw the Dragon',
    difficulty: 'Hard',
    description:
      'Your hand is empty and Sindragosa clings to 35 HP. Medivh has one card in the deck for you.',
    hint: "Use Medivh's Arcane Insight to draw Deathwing, play him for his 15-damage Battlecry, channel Might and attack with Cenarius's Thorns (20). 15 + 20 = 35.",
    rewardCoins: 125,
    rewardDust: 26,
    state: makeState({
      playerActive: { cardId: 'cenarius' },
      playerLeader: 'medivh',
      playerDeck: ['deathwing'],
      aiActive: { cardId: 'sindragosa' },
      aiDamage: 75, // 110 HP -> 35 left
    }),
  },
  {
    id: 'betrayers-barrage',
    name: "Betrayer's Barrage",
    difficulty: 'Hard',
    description:
      'Mannoroth has a wounded guard on his bench. Clear the guard first, then finish the demon with Ragnaros.',
    hint: "Execute hits the damaged Mannoroth for 40, Illidan's Fel Barrage kills the 4-HP guard and chunks Mannoroth, then channel Might and Sulfuras Smash for 35.",
    rewardCoins: 135,
    rewardDust: 28,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerLeader: 'illidan',
      playerHand: ['execute'],
      aiActive: { cardId: 'mannoroth' },
      aiDamage: 60, // 110 HP -> 50 left
      aiBench: [{ cardId: 'onyxia', damage: 106 }], // 110 HP -> 4 left
    }),
  },
];

export const PUZZLE_BY_ID = Object.fromEntries(PUZZLES.map((p) => [p.id, p]));

export function createPuzzleState(puzzleId) {
  const puzzle = PUZZLE_BY_ID[puzzleId];
  if (!puzzle) throw new Error('Unknown puzzle.');
  return structuredClone(puzzle.state);
}
