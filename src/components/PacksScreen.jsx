import { useEffect, useRef, useState } from 'react';
import { BOSS_LIST, SPELL_LIST, TERRAIN_LIST, CARDS, RARITIES, getCard } from '../data/cards.js';
import { EXPANSIONS, EXPANSION_BY_ID, EXPANSION_BOSS_COUNTS } from '../data/expansions.js';
import {
  MAX_COPIES,
  PACK_SIZE,
  PACK_COST,
  WIN_REWARD,
  LOSS_REWARD,
  LEGENDARY_PITY,
  openPack,
  claimDailyPack,
  claimQuestReward,
  getDailyState,
} from '../game/collection.js';
import { HandCard } from './CardView.jsx';
import { Emblem, CoinIcon } from './icons.jsx';
import { playSound } from '../audio.js';

const TOTAL_CARDS = BOSS_LIST.length + SPELL_LIST.length + TERRAIN_LIST.length;
const PACK_EXPANSION_KEY = 'raidbound-pack-expansion-v1';

function readSavedExpansion() {
  try {
    const saved = localStorage.getItem(PACK_EXPANSION_KEY);
    return EXPANSION_BY_ID[saved] ? saved : 'classic';
  } catch {
    return 'classic';
  }
}

export default function PacksScreen({ profile, setProfile, onGoPlay, onGoCollection }) {
  const [reveal, setReveal] = useState(null);
  const [revealKey, setRevealKey] = useState(0);
  const [skipReveal, setSkipReveal] = useState(false);
  const soundTimersRef = useRef([]);
  const [toast, setToast] = useState(null);
  const [expansionId, setExpansionId] = useState(readSavedExpansion);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  const packsOpened = profile.stats.packsOpened || 0;
  const sinceLegendary = profile.stats.packsSinceLegendary || 0;
  const pityLeft = Math.max(1, LEGENDARY_PITY - sinceLegendary);

  const uniqueOwned = Object.keys(CARDS).filter(
    (id) => (profile.collection[id] || 0) > 0,
  ).length;
  const playsetProgress = Object.entries(profile.collection).reduce(
    (sum, [id, n]) => (CARDS[id] ? sum + Math.min(n, MAX_COPIES) : sum),
    0,
  );
  const canAfford = profile.coins >= PACK_COST;
  const daily = getDailyState(profile);
  const selectedExpansion = EXPANSION_BY_ID[expansionId] || EXPANSION_BY_ID.classic;
  const selectedExpansionCount = EXPANSION_BOSS_COUNTS[expansionId] || 0;

  function handleSelectExpansion(id) {
    if (!EXPANSION_BY_ID[id] || id === expansionId) return;
    setExpansionId(id);
    try {
      localStorage.setItem(PACK_EXPANSION_KEY, id);
    } catch {
      // ignore storage failures
    }
    playSound('click');
  }

  function clearSoundTimers() {
    soundTimersRef.current.forEach((timer) => clearTimeout(timer));
    soundTimersRef.current = [];
  }

  function playPackSounds(cards, free = false) {
    clearSoundTimers();
    playSound(free ? 'daily' : 'pack');
    cards.forEach((_, i) => {
      const timer = setTimeout(() => playSound('flip'), 620 + i * 340);
      soundTimersRef.current.push(timer);
    });
  }

  useEffect(() => () => clearSoundTimers(), []);

  function handleSkipReveal() {
    clearSoundTimers();
    setSkipReveal(true);
    playSound('click');
  }

  function handleOpen() {
    try {
      const result = openPack(profile, expansionId, Math.random);
      setProfile(result.profile);
      setReveal(result.cards);
      setRevealKey((k) => k + 1);
      setSkipReveal(false);
      setToast(null);
      playPackSounds(result.cards);
    } catch (err) {
      setToast(err.message);
    }
  }

  function handleDailyPack() {
    try {
      const result = claimDailyPack(profile, expansionId, Math.random);
      setProfile(result.profile);
      setReveal(result.cards);
      setRevealKey((k) => k + 1);
      setSkipReveal(false);
      setToast(null);
      playPackSounds(result.cards, true);
    } catch (err) {
      setToast(err.message);
    }
  }

  function handleClaimQuest(questId) {
    try {
      const quest = daily.quests.find((q) => q.id === questId);
      const next = claimQuestReward(profile, questId);
      setProfile(next);
      playSound('coin');
      if (quest) setToast(`+${quest.reward} coins — quest complete!`);
    } catch (err) {
      setToast(err.message);
    }
  }

  return (
    <div className="menu packs-screen">
      <header className="page-head">
        <div className="section-label">Booster Packs</div>
        <h1 className="page-title">Open Expansion Packs</h1>
        <p className="page-sub">
          Each pack contains <b>{PACK_SIZE} boss cards</b> — 4 from your selected expansion and 1{' '}
          <b>wildcard</b> boss (Rare or better) from any expansion. A <b>Legendary</b> is guaranteed
          within {LEGENDARY_PITY} packs. Spells and terrain cards are crafted only in the Collection tab.
        </p>
      </header>

      <section className="expansion-picker" aria-label="Choose expansion pack">
        <div className="expansion-picker__head">
          <h2 className="expansion-picker__title">Choose Your Expansion Pack</h2>
          <span className="builder-section-note">
            {EXPANSIONS.length} expansions · {PACK_COST} coins per {PACK_SIZE}-boss pack
          </span>
        </div>
        <div className="expansion-tabs" role="tablist" aria-label="Expansion packs">
          {EXPANSIONS.map((exp) => (
            <button
              key={exp.id}
              type="button"
              role="tab"
              aria-selected={expansionId === exp.id}
              className={`expansion-tab ${expansionId === exp.id ? 'is-active' : ''}`}
              onClick={() => handleSelectExpansion(exp.id)}
              title={`${exp.name} — ${EXPANSION_BOSS_COUNTS[exp.id]} bosses`}
            >
              <span className="expansion-tab__short">{exp.short}</span>
              <span className="expansion-tab__count">{EXPANSION_BOSS_COUNTS[exp.id]}</span>
            </button>
          ))}
        </div>
        <p className="expansion-picker__note">
          <b>{selectedExpansion.name}</b> — {selectedExpansionCount} bosses in this expansion's
          pool. Each pack has 4 bosses from {selectedExpansion.name} + 1 wildcard boss (Rare or
          better) from any expansion.
        </p>
      </section>

      <div className="packs-stats">
        <div className="stat-box">
          <span className="stat-box__label">Coins</span>
          <span className="stat-box__value coin-value">
            <CoinIcon size={20} /> {profile.coins}
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Packs opened</span>
          <span className="stat-box__value">{packsOpened}</span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Cards discovered</span>
          <span className="stat-box__value">
            {uniqueOwned} <small>/ {TOTAL_CARDS}</small>
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Playsets (×2)</span>
          <span className="stat-box__value">
            {playsetProgress} <small>/ {TOTAL_CARDS * MAX_COPIES}</small>
          </span>
        </div>
      </div>

      <section className="daily-panel" aria-label="Daily rewards and quests">
        <div className="daily-card">
          <div className="daily-card__head">
            <span className="daily-label">Daily Reward</span>
            <span className={`daily-status ${daily.packAvailable ? 'is-ready' : ''}`}>
              {daily.packAvailable ? 'Available now' : 'Claimed today'}
            </span>
          </div>
          <h2 className="daily-title">Free Booster Pack</h2>
          <p className="daily-text">
            Claim one free pack every day — it opens your selected <b>{selectedExpansion.name}</b>{' '}
            pack with the same odds and Legendary pity timer as bought packs.
          </p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleDailyPack}
            disabled={!daily.packAvailable}
          >
            {daily.packAvailable ? 'Claim Free Pack' : 'Come back tomorrow'}
          </button>
        </div>

        <div className="daily-card daily-card--quests">
          <div className="daily-card__head">
            <span className="daily-label">Daily Quests</span>
            <span className="daily-status">Resets daily</span>
          </div>
          <div className="quest-list">
            {daily.quests.map((quest) => (
              <div
                key={quest.id}
                className={`quest-row ${quest.complete ? 'is-complete' : ''} ${quest.claimed ? 'is-claimed' : ''}`}
              >
                <div className="quest-row__info">
                  <span className="quest-row__title">{quest.label}</span>
                  <span className="quest-row__progress">
                    {quest.progress} / {quest.target}
                  </span>
                </div>
                <div className="quest-bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${Math.min(100, (quest.progress / quest.target) * 100)}%`,
                    }}
                  />
                </div>
                <button
                  type="button"
                  className={`btn quest-row__claim ${quest.complete && !quest.claimed ? 'btn--primary' : ''}`}
                  disabled={!quest.complete || quest.claimed}
                  onClick={() => handleClaimQuest(quest.id)}
                >
                  {quest.claimed ? (
                    'Claimed'
                  ) : (
                    <>
                      <CoinIcon size={11} /> +{quest.reward}
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {reveal ? (
        <section
          className={`pack-open ${skipReveal ? 'pack-open--skipped' : ''}`}
          key={revealKey}
        >
          <div className="pack-open__head">
            <span className="pack-open__label">
              {reveal.length} cards added to your collection
            </span>
            {!skipReveal && (
              <button
                type="button"
                className="btn btn--ghost pack-skip-btn"
                onClick={handleSkipReveal}
              >
                Skip Reveal ⏭
              </button>
            )}
          </div>
          <div className="pack-reveal">
            {reveal.map((result, i) => {
              const card = getCard(result.id);
              const rarity = RARITIES[card.rarity];
              return (
                <div
                  className="pack-slot"
                  key={`${result.id}-${i}`}
                  style={{
                    '--rc': rarity.color,
                    '--rglow': rarity.glow,
                    '--delay': `${0.3 + i * 0.34}s`,
                  }}
                >
                  <div className={`pack-card pack-card--${card.rarity}`}>
                    <div className="pack-card__inner">
                      <div className="pack-card__face pack-card__back" aria-hidden="true">
                        <div className="pack-back__sigil">
                          <Emblem name="flame" />
                        </div>
                        <span>RAIDBOUND</span>
                      </div>
                      <div className="pack-card__face pack-card__front">
                        <HandCard card={card} />
                        {result.isNew && <span className="pack-new">New!</span>}
                      </div>
                    </div>
                  </div>
                  <div className="pack-caption">
                    <span className={`pack-rarity pack-rarity--${card.rarity}`}>
                      {rarity.name}
                    </span>
                    {result.isNew ? (
                      <span className="pack-dup">Added to collection</span>
                    ) : (
                      <span className="pack-dup">×{result.copiesAfter} owned</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pack-actions">
            <button
              type="button"
              className="btn btn--primary btn--big"
              onClick={handleOpen}
              disabled={!canAfford}
            >
              <CoinIcon size={15} /> Open Another — {PACK_COST} coins
            </button>
            <button type="button" className="btn" onClick={() => setReveal(null)}>
              Done
            </button>
          </div>
          {!canAfford && (
            <p className="pack-note">
              Not enough coins — win battles to earn more (+{WIN_REWARD} per win, +{LOSS_REWARD} per
              loss).{' '}
              <button type="button" className="link-btn" onClick={onGoPlay}>
                Go to Battle
              </button>
            </p>
          )}
        </section>
      ) : (
        <section className="pack-zone">
          <div className="booster" aria-hidden="true">
            <div className="booster__art">
              <Emblem name="flame" />
            </div>
            <div className="booster__brand">RAIDBOUND</div>
            <div className="booster__sub">TCG · {selectedExpansion.short} Pack</div>
            <div className="booster__seal">{PACK_SIZE} cards</div>
          </div>

          <div className="pack-zone__controls">
            <button
              type="button"
              className="btn btn--primary btn--big"
              onClick={handleOpen}
              disabled={!canAfford}
            >
              <CoinIcon size={15} /> Open Pack — {PACK_COST} coins
            </button>
            {!canAfford ? (
              <p className="pack-note">
                Not enough coins — win battles to earn more (+{WIN_REWARD} per win, +{LOSS_REWARD}{' '}
                per loss).{' '}
                <button type="button" className="link-btn" onClick={onGoPlay}>
                  Go to Battle
                </button>
              </p>
            ) : (
              <p className="pack-note">
                You have {profile.coins} coins. Next Legendary guaranteed within {pityLeft} pack
                {pityLeft === 1 ? '' : 's'}.
              </p>
            )}
            <p className="pack-odds">
              4 bosses from {selectedExpansion.name} + 1 wildcard boss (Rare or better) · duplicates
              become extra copies (max 2 per deck) · new cards are added to your collection
              automatically.
            </p>
            <p className="pack-note">
              Spells and terrain cards no longer appear in packs — craft them with Arcane Dust in
              the{' '}
              <button type="button" className="link-btn" onClick={onGoCollection}>
                Collection
              </button>{' '}
              tab.
            </p>
          </div>
        </section>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
