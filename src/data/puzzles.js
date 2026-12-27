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
  playerMightAttached = false,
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
        mightAttached: playerMightAttached,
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
    description:
      'Sindragosa is at full health behind a Spell Shield. Most of your spells are bait — find the one that still gets through 110 damage.',
    hint: "Pyroblast, Shadow Bolt and Execute are traps (targeted spells get eaten by Spell Shield). Channel Might, cast Bloodlust, then Sulfuras Smash deals (30 + 5 Ferocious + 20) × 2 frost weakness = 110 damage.",
    rewardCoins: 60,
    rewardDust: 10,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerLeader: 'malfurion',
      playerHand: ['bloodlust', 'pyroblast', 'shadowbolt', 'execute'],
      aiActive: { cardId: 'sindragosa' },
    }),
  },
  {
    id: 'cleave-the-pack',
    name: 'Cleave the Pack',
    difficulty: 'Easy',
    description:
      'Three weakened enemies stand in your way. Single-target spells can only kill one — find the play that clears them all.',
    hint: 'Cleave hits the active boss for 20 and every benched boss for 10 — enough for all three. Pyroblast, Shadow Bolt, Execute and Overload leave someone alive.',
    rewardCoins: 80,
    rewardDust: 15,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerLeader: 'ragnaros',
      playerHand: ['cleave', 'pyroblast', 'shadowbolt', 'execute', 'overload'],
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
    description:
      'Onyxia hides behind a Spell Shield at 35 HP. Several spells look close, but only one leaves her within Thorns range.',
    hint: 'Shield Breaker removes Spell Shield and deals 15; Cenarius then attacks for 20 with Thorns to finish. Pyroblast/Shadow Bolt get shielded, Silence does no damage and Frost Nova leaves her at 5 HP.',
    rewardCoins: 100,
    rewardDust: 20,
    state: makeState({
      playerActive: { cardId: 'cenarius' },
      playerMight: 1,
      playerMightAttached: true,
      playerHand: ['shieldbreak', 'pyroblast', 'silence', 'frostnova', 'shadowbolt'],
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
      'The Lich King clings to his Undying pact at full 140 HP. Strip it with Silence — and mind the order, because attacking ends your turn.',
    hint: 'Silence removes Taunt and Undying. Use Molten Blast first (140 -> 130 HP), then Wrath of Ragnaros deals 65 × 2 frost weakness = 130 — exact lethal. Attacking first leaves him at 10 HP and passes the turn.',
    rewardCoins: 110,
    rewardDust: 22,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerMight: 2,
      playerLeader: 'ragnaros',
      playerHand: ['silence', 'pyroblast', 'shadowbolt', 'execute'],
      aiActive: { cardId: 'lich-king' }, // 140 HP — exact lethal after Molten Blast + Wrath
    }),
  },
  {
    id: 'overload-finish',
    name: 'Overload Finish',
    difficulty: 'Medium',
    description:
      'Mannoroth sits at 45 HP with 3 Might. Two utility spells and a tempting leader power are all just short — pick the spell that actually deals damage.',
    hint: "Overload deals 10; with 1 Might channeled into Ragnaros, Sulfuras Smash deals 35 (30 + Ferocious 5). 10 + 35 = 45. Disarm, Silence and Jaina's Frostbolt (8) leave him alive.",
    rewardCoins: 110,
    rewardDust: 22,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerLeader: 'jaina',
      playerHand: ['overload', 'disarm', 'silence'],
      aiActive: { cardId: 'mannoroth' },
      aiMight: 3,
      aiDamage: 65, // 110 HP -> 45 left
    }),
  },
  {
    id: 'storm-of-the-betrayer',
    name: 'Storm of the Betrayer',
    difficulty: 'Hard',
    description:
      'Fyrakk has 79 HP and two 4-HP guards. Only one spell adds enough damage to your Barrage + Smash combo — and the guards must die before Fyrakk does.',
    hint: "Execute hits the damaged Fyrakk for 40. Illidan's Fel Barrage hits everything for 4 (killing both guards and leaving Fyrakk at 35), then channel Might and Sulfuras Smash for 35. Cleave, Pyroblast and Shadow Bolt fall short.",
    rewardCoins: 120,
    rewardDust: 25,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerLeader: 'illidan',
      playerHand: ['execute', 'cleave', 'pyroblast', 'shadowbolt', 'frostnova'],
      aiActive: { cardId: 'fyrakk' },
      aiDamage: 31, // 110 -> 79 left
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
      'Sapphiron is at full health with 100 HP. Several damage spells look tempting, but only Bloodlust pushes Tail Swipe to lethal.',
    hint: "Bloodlust adds +20 to your next attack; Tail Swipe then deals (25 + 5 Ferocious + 20) × 2 frost weakness = 100 damage. Pyroblast + Tail Swipe only reaches 90.",
    rewardCoins: 90,
    rewardDust: 16,
    state: makeState({
      playerActive: { cardId: 'onyxia' },
      playerMight: 1,
      playerLeader: 'malfurion',
      playerHand: ['bloodlust', 'pyroblast', 'execute', 'cleave', 'shadowbolt'],
      aiActive: { cardId: 'sapphiron' },
    }),
  },
  {
    id: 'switchblade',
    name: 'Switchblade',
    difficulty: 'Medium',
    description:
      'Cenarius is out of Might, but Ragnaros sits on the bench with 2 Might. One spell gets him in — the rest are one-spell-per-turn traps.',
    hint: "Shadowstep swaps in Ragnaros and Wrath of Ragnaros deals 60 + 5 Ferocious = 65. Execute (40) + Cenarius's 20-damage Thorns falls 5 short, and Pyroblast gets eaten by Onyxia's Spell Shield.",
    rewardCoins: 105,
    rewardDust: 21,
    state: makeState({
      playerActive: { cardId: 'cenarius' },
      playerLeader: 'malfurion',
      playerMightAttached: true,
      playerBench: [{ cardId: 'ragnaros', might: 2 }],
      playerHand: ['shadowstep', 'execute', 'pyroblast', 'bloodlust'],
      aiActive: { cardId: 'onyxia' },
      aiDamage: 45, // 110 HP -> 65 left
    }),
  },
  {
    id: 'draw-the-dragon',
    name: 'Draw the Dragon',
    difficulty: 'Hard',
    description:
      'Sindragosa clings to 55 HP behind Spell Shield. Medivh has one card in the deck for you, but your hand is full of spells that will waste your only spell slot.',
    hint: "Medivh's Arcane Insight draws Deathwing for 15 Battlecry damage. Cast Bloodlust, channel Might and attack with Cenarius's Thorns: (20 + 20 Bloodlust) = 40. 15 + 40 = 55. Shield Breaker falls 5 short and targeted nukes get shielded.",
    rewardCoins: 125,
    rewardDust: 26,
    state: makeState({
      playerActive: { cardId: 'cenarius' },
      playerLeader: 'medivh',
      playerHand: ['bloodlust', 'shieldbreak', 'pyroblast', 'shadowbolt', 'frostnova', 'silence'],
      playerDeck: ['deathwing'],
      aiActive: { cardId: 'sindragosa' },
      aiDamage: 55, // 110 HP -> 55 left
    }),
  },
  {
    id: 'betrayers-barrage',
    name: "Betrayer's Barrage",
    difficulty: 'Hard',
    description:
      'Mannoroth has 75 HP and a 4-HP guard on his bench. The guard must fall before Mannoroth, and only one of your spells does enough damage.',
    hint: "Execute hits the damaged Mannoroth for 40, Illidan's Fel Barrage kills the 4-HP guard and chunks Mannoroth (75 -> 35 -> 31), then channel Might and Sulfuras Smash for 35. Pyroblast + Smash leaves him at 6.",
    rewardCoins: 135,
    rewardDust: 28,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerLeader: 'illidan',
      playerHand: ['execute', 'pyroblast', 'shadowbolt', 'cleave', 'frostnova', 'bloodlust'],
      aiActive: { cardId: 'mannoroth' },
      aiDamage: 35, // 110 HP -> 75 left
      aiBench: [{ cardId: 'onyxia', damage: 106 }], // 110 HP -> 4 left
    }),
  },
  {
    id: 'blizzard-warning',
    name: 'Blizzard Warning',
    difficulty: 'Hard',
    description:
      'Onyxia hides behind Spell Shield with two wounded guards beside her. Targeted nukes get eaten by the shield — find the untargeted sweep that clears the bench before your finishing blow.',
    hint: "Blizzard's 15-point sweep hits through Spell Shield and kills both 15-HP guards while dropping Onyxia to 65. Wrath of Ragnaros then deals 60 + 5 Ferocious = 65. Meteor, Pyroblast and Shadow Bolt are absorbed by the shield; Frost Nova leaves the guards alive.",
    rewardCoins: 140,
    rewardDust: 30,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerMight: 2,
      playerLeader: 'malfurion',
      playerHand: ['blizzard', 'meteor', 'pyroblast', 'shadowbolt', 'silence', 'shieldbreak', 'frostnova'],
      aiActive: { cardId: 'onyxia' },
      aiDamage: 30, // 110 HP -> 80 left, Spell Shield intact
      aiBench: [
        { cardId: 'fyrakk', damage: 95 }, // 110 HP -> 15 left
        { cardId: 'mannoroth', damage: 95 }, // 110 HP -> 15 left
      ],
    }),
  },
  {
    id: 'meteor-deadline',
    name: 'Meteor Deadline',
    difficulty: 'Medium',
    description:
      'Cenarius stands at 75 HP. You have one Might locked in and one spell slot — only the heaviest spell in your hand finishes the job alongside Sulfuras Smash.',
    hint: "Meteor deals 40 damage, then Sulfuras Smash deals 30 + 5 Ferocious = 35. 40 + 35 = 75 exact. Pyroblast, Shadow Bolt, Soul Rend and Blizzard all leave Cenarius alive.",
    rewardCoins: 115,
    rewardDust: 23,
    state: makeState({
      playerActive: { cardId: 'ragnaros' },
      playerMight: 1,
      playerMightAttached: true,
      playerLeader: 'malfurion',
      playerHand: ['meteor', 'pyroblast', 'shadowbolt', 'soulrend', 'blizzard', 'silence'],
      aiActive: { cardId: 'cenarius' },
      aiDamage: 25, // 100 HP -> 75 left
    }),
  },
  {
    id: 'soulrend-gambit',
    name: 'Soul Rend Gambit',
    difficulty: 'Medium',
    description:
      'Mannoroth has 60 HP left while Ragnaros is wounded and out of Might to channel. Your old damage spells fall just short — the new blood magic spell closes the gap.',
    hint: "Soul Rend deals 25 and heals Ragnaros, leaving Mannoroth at 35. Sulfuras Smash deals 30 + 5 Ferocious = 35. Drain Life and Shadow Bolt only deal 20, and Blizzard/Frost Nova fall further short.",
    rewardCoins: 115,
    rewardDust: 23,
    state: makeState({
      playerActive: { cardId: 'ragnaros', damage: 80 },
      playerMight: 1,
      playerMightAttached: true,
      playerLeader: 'malfurion',
      playerHand: ['soulrend', 'shadowbolt', 'drain', 'blizzard', 'frostnova', 'silence'],
      aiActive: { cardId: 'mannoroth' },
      aiDamage: 50, // 110 HP -> 60 left
    }),
  },
];

export const PUZZLE_BY_ID = Object.fromEntries(PUZZLES.map((p) => [p.id, p]));

export function createPuzzleState(puzzleId) {
  const puzzle = PUZZLE_BY_ID[puzzleId];
  if (!puzzle) throw new Error('Unknown puzzle.');
  return structuredClone(puzzle.state);
}
