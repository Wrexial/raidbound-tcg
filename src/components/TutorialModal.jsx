import { useState } from 'react';
import { KEYWORDS, KEYWORD_IDS } from '../data/keywords.js';

const STEPS = [
  {
    title: 'Welcome to Raidbound TCG!',
    kicker: 'Step 1 of 7 · The Basics',
    body: 'Raidbound is a fast, simple card battler. You and your opponent each control a raid deck of 6 bosses, 5 spells and 1 terrain card. Knock out every enemy boss to win — if all of yours fall, you lose.',
    bullets: [
      'Each boss has a type, HP, and two attacks that cost Might.',
      'Strong attacks deal double damage on the 8-type wheel.',
      'Battles are quick — most finish in 5–10 turns.',
      'Turn 1 rule: the first player cannot use 1-Might attacks, but a 2+ Might attack works if you can afford it.',
    ],
  },
  {
    title: 'Your Turn, Step by Step',
    kicker: 'Step 2 of 7 · Turn Flow',
    body: 'On your turn, do these in any order until you attack or end your turn:',
    bullets: [
      'Draw 1 card automatically.',
      'Channel Might once per turn — attach 1 Might to a boss.',
      'Play bosses from your hand onto your bench (max 3).',
      'Cast one spell per turn.',
      'Retreat once per turn (costs 1 Might from your active boss).',
      'Attack with your active boss — attacking ends your turn.',
    ],
  },
  {
    title: 'The 8-Type Wheel',
    kicker: 'Step 3 of 7 · Matchups',
    body: 'Every boss has a type. Attacks are super effective (×2 damage) against one type, and weak to another:',
    wheel: 'Fire ▸ Frost ▸ Nature ▸ Shadow ▸ Arcane ▸ Fel ▸ Holy ▸ Physical ▸ Fire',
    bullets: [
      'Bench bosses show ▲ Strong or ▼ Weak against the opposing active boss.',
      'Boss cards in your hand show the same matchup badge while you plan.',
      'Live attack damage previews include ×2 weakness automatically.',
    ],
  },
  {
    title: 'Boss Keywords',
    kicker: 'Step 4 of 7 · Signatures',
    body: 'Roughly a quarter of all bosses have a signature keyword printed on the card. They are automatic — no extra actions needed:',
    keywords: true,
  },
  {
    title: 'Raid Leaders',
    kicker: 'Step 5 of 7 · Commander Powers',
    body: 'Each deck has its own Raid Leader, picked per deck in the Deck Builder (and per Arena draft deck). Each leader has a free once-per-game power — for example, Ragnaros blasts the enemy active boss for 10 damage, while Malfurion heals your active boss 15 HP.',
    bullets: [
      'Your deck\'s leader power button sits next to Channel Might in battle.',
      'The enemy commander has their own once-per-game power too — watch for it.',
      'Leader powers are free but high-impact: each one can only be used once per game, so pick the right moment.',
    ],
  },
  {
    title: 'Grow Your Collection',
    kicker: 'Step 6 of 7 · Packs & Dust',
    body: 'Win battles and complete modes to earn coins for expansion packs. Packs contain 5 boss cards — 4 from your chosen expansion + 1 wildcard Rare or better. Duplicates become extra copies beyond 2 that you can dust for Arcane Dust to craft cards.',
    bullets: [
      'Use the nav sections — Battle, Collection, Packs, Challenges and Multiplayer — to jump straight to any mode or screen.',
      'Campaign has 12 chapters × 4 missions and rewards Legendary cards.',
      'Boss Rush pays per wave; Daily Challenge has a seeded encounter every day.',
    ],
  },
  {
    title: 'Awards, Levels & More',
    kicker: 'Step 7 of 7 · Long-Term Goals',
    body: 'You are ready to raid! Track achievements, equip cosmetic titles, earn XP and level up to unlock card backs and menu themes.',
    bullets: [
      'Claim completed achievements in the Awards tab for coins, dust and titles.',
      'Level up from battles, packs, crafting and modes.',
      'Export/import your save data from the Awards > Stats & Save tab.',
      'Use How to Play any time for the full rules reference.',
    ],
  },
];

export default function TutorialModal({ onClose, onStartBattle = null }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <div className="modal tutorial-modal" role="dialog" aria-modal="true" aria-label="Tutorial">
      <div className="modal__panel tutorial-panel">
        <div className="modal__head">
          <div>
            <div className="section-label">{current.kicker}</div>
            <h2 className="modal__title">{current.title}</h2>
          </div>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Skip
          </button>
        </div>

        <p className="tutorial-body">{current.body}</p>

        {current.wheel && <div className="tutorial-wheel">{current.wheel}</div>}

        {current.bullets && (
          <ul className="tutorial-list">
            {current.bullets.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}

        {current.keywords && (
          <div className="tutorial-keywords">
            {KEYWORD_IDS.map((id) => (
              <div className="tutorial-keyword" key={id}>
                <span className={`keyword-chip keyword-chip--${id}`}>
                  {KEYWORDS[id].glyph} {KEYWORDS[id].name}
                </span>
                <span>{KEYWORDS[id].description}</span>
              </div>
            ))}
          </div>
        )}

        <div className="tutorial-progress" aria-hidden="true">
          {STEPS.map((_, i) => (
            <span key={i} className={i === step ? 'is-active' : i < step ? 'is-done' : ''} />
          ))}
        </div>

        <div className="overlay__actions tutorial-actions">
          {step > 0 ? (
            <button type="button" className="btn" onClick={() => setStep((s) => s - 1)}>
              ← Back
            </button>
          ) : (
            <span />
          )}
          <div className="tutorial-actions__right">
            {last && onStartBattle && (
              <button type="button" className="btn" onClick={onStartBattle}>
                ⚔ Try Guided Battle
              </button>
            )}
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => (last ? onClose() : setStep((s) => s + 1))}
            >
              {last ? 'Start Raiding!' : 'Next →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
