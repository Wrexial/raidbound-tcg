import { useEffect, useRef, useState } from 'react';
import { BOSS_LIST, SPELL_LIST, TERRAIN_LIST, CARDS, RARITIES, getCard } from '../data/cards.js';
import {
  EXPANSIONS,
  EXPANSION_BY_ID,
  EXPANSION_BOSS_COUNTS,
  EXPANSION_BOSS_POOLS,
} from '../data/expansions.js';
import {
  MAX_COPIES,
  PACK_SIZE,
  PACK_EXPANSION_SLOTS,
  RANDOM_PACK_ID,
  RANDOM_PACK_SIZE,
  RANDOM_PACK_SLOTS,
  PACK_COST,
  WIN_REWARD,
  LOSS_REWARD,
  LEGENDARY_PITY,
  openPack,
  claimDailyPack,
  claimQuestReward,
  claimWeeklyQuestReward,
  getWeeklyState,
  getDailyLoginReward,
  rerollDailyQuest,
  getDailyState,
  getExpansionCompletion,
  claimExpansionReward,
  getDailyShopOffer,
  buyDailyShopOffer,
} from '../game/collection.js';
import { HandCard } from './CardView.jsx';
import { Emblem, CoinIcon } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import { playSound, flipSoundForRarity } from '../audio.js';

const TOTAL_CARDS = BOSS_LIST.length + SPELL_LIST.length + TERRAIN_LIST.length;
const PACK_EXPANSION_KEY = 'raidbound-pack-expansion-v1';
const SKIP_REVEAL_KEY = 'raidbound-skip-reveal-v1';
// Shared timing for the CSS card-flip animation and the per-card flip sound.
const FLIP_START_S = 0.3;
const FLIP_STAGGER_S = 0.34;
const FLIP_START_MS = FLIP_START_S * 1000;
const FLIP_STAGGER_MS = FLIP_STAGGER_S * 1000;

function readAutoSkip() {
  try {
    return localStorage.getItem(SKIP_REVEAL_KEY) === '1';
  } catch {
    return false;
  }
}

function readSavedExpansion() {
  try {
    const saved = localStorage.getItem(PACK_EXPANSION_KEY);
    return EXPANSION_BY_ID[saved] || saved === RANDOM_PACK_ID ? saved : 'classic';
  } catch {
    return 'classic';
  }
}

export default function PacksScreen({ profile, setProfile, onGoPlay, onGoCollection }) {
  const [reveal, setReveal] = useState(null);
  const [revealKey, setRevealKey] = useState(0);
  const [skipReveal, setSkipReveal] = useState(false);
  const [autoSkip, setAutoSkip] = useState(readAutoSkip);
  const [revealCount, setRevealCount] = useState(0);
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
  const weekly = getWeeklyState(profile);
  const loginInfo = getDailyLoginReward(profile);
  const nextLoginGift = 20 + Math.min((profile.login?.streak || 0) + 1, 7) * 5;
  const loginStreak = profile.login?.streak || 0;
  const loginDayInCycle = loginStreak > 0 ? ((loginStreak - 1) % 7) + 1 : 0;
  const dailyReady = daily.quests.filter((q) => q.complete && !q.claimed).length;
  const weeklyReady = weekly.quests.filter((q) => q.complete && !q.claimed).length;
  const isRandomPack = expansionId === RANDOM_PACK_ID;
  const packSize = isRandomPack ? RANDOM_PACK_SIZE : PACK_SIZE;
  const selectedExpansion = isRandomPack
    ? null
    : (EXPANSION_BY_ID[expansionId] || EXPANSION_BY_ID.classic);
  const selectedExpansionCount = isRandomPack
    ? BOSS_LIST.length
    : (EXPANSION_BOSS_COUNTS[expansionId] || 0);
  const expansionBossIds = isRandomPack
    ? BOSS_LIST.map((b) => b.id)
    : Object.values(EXPANSION_BOSS_POOLS[expansionId] || {}).flat();
  const expansionOwned = expansionBossIds.filter((id) => (profile.collection[id] || 0) > 0).length;
  const expansionPct = selectedExpansionCount
    ? Math.round((expansionOwned / selectedExpansionCount) * 100)
    : 0;
  const expansionCompletion = isRandomPack
    ? { total: 0, owned: 0, complete: false, claimed: false }
    : getExpansionCompletion(profile, expansionId);
  const revealOffsets = [];
  let revealOffset = 0;
  for (const packCards of reveal || []) {
    revealOffsets.push(revealOffset);
    revealOffset += packCards.length;
  }
  const shopOffer = getDailyShopOffer(new Date());
  const shopCard = getCard(shopOffer.cardId);
  const shopBought =
    profile.shop?.date === shopOffer.dateKey && profile.shop?.cardId === shopOffer.cardId;
  const shopOwned = profile.collection[shopOffer.cardId] || 0;
  const duplicateProtection = profile.settings?.duplicateProtection !== false;
  const canAffordFive = profile.coins >= PACK_COST * 5;
  const canAffordTen = profile.coins >= PACK_COST * 10;

  function handleSelectExpansion(id) {
    if ((id !== RANDOM_PACK_ID && !EXPANSION_BY_ID[id]) || id === expansionId) return;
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
    if (autoSkip) return;
    clearSoundTimers();
    playSound(free ? 'daily' : 'pack');
    // Match the CSS pack-flip animation delay exactly so each tick lands on its card,
    // and let the sound scale with the revealed card's rarity.
    cards.forEach((result, i) => {
      const rarity = getCard(result.id)?.rarity;
      const timer = setTimeout(
        () => playSound(flipSoundForRarity(rarity)),
        Math.round(FLIP_START_MS + i * FLIP_STAGGER_MS),
      );
      soundTimersRef.current.push(timer);
    });
  }

  function setAutoSkipPref(value) {
    setAutoSkip(value);
    try {
      localStorage.setItem(SKIP_REVEAL_KEY, value ? '1' : '0');
    } catch {
      // ignore storage failures
    }
  }

  useEffect(() => () => clearSoundTimers(), []);

  function handleSkipReveal() {
    clearSoundTimers();
    setSkipReveal(true);
    setAutoSkipPref(true);
    playSound('click');
  }

  function toggleAutoSkip() {
    const next = !autoSkip;
    setAutoSkipPref(next);
    playSound('click');
  }

  function handleOpen() {
    try {
      const result = openPack(profile, expansionId, Math.random);
      setProfile(result.profile);
      setReveal([result.cards]);
      setRevealCount(1);
      setRevealKey((k) => k + 1);
      setSkipReveal(autoSkip);
      setToast(null);
      playPackSounds(result.cards);
    } catch (err) {
      setToast(err.message);
    }
  }

  function handleOpenMany(count) {
    try {
      let current = profile;
      const packs = [];
      for (let i = 0; i < count; i += 1) {
        if (current.coins < PACK_COST) break;
        const result = openPack(current, expansionId, Math.random);
        current = result.profile;
        packs.push(result.cards);
      }
      if (packs.length === 0) {
        setToast(`You need ${PACK_COST} coins to open a pack.`);
        return;
      }
      setProfile(current);
      setReveal(packs);
      setRevealCount(packs.length);
      setRevealKey((k) => k + 1);
      setSkipReveal(autoSkip);
      setToast(null);
      playPackSounds(packs.flat());
    } catch (err) {
      setToast(err.message);
    }
  }

  function handleClaimExpansionReward() {
    try {
      const res = claimExpansionReward(profile, expansionId);
      setProfile(res.profile);
      setToast(
        `Set complete! +${res.reward.coins} coins, +${res.reward.dust} dust, ${getCard(res.reward.cardId).name} and the Set Collector card back!`,
      );
      playSound('daily');
    } catch (err) {
      setToast(err.message);
    }
  }

  function handleBuyShopOffer() {
    try {
      const res = buyDailyShopOffer(profile, new Date());
      setProfile(res.profile);
      setToast(`Bought ${getCard(res.offer.cardId).name} for ${res.offer.price} coins!`);
      playSound('coin');
    } catch (err) {
      setToast(err.message);
    }
  }

  function toggleDuplicateProtection() {
    setProfile((prev) => ({
      ...prev,
      settings: {
        ...(prev.settings || {}),
        duplicateProtection: !(prev.settings?.duplicateProtection !== false),
      },
    }));
    playSound('click');
  }

  function handleDailyPack() {
    try {
      const result = claimDailyPack(profile, expansionId, Math.random);
      setProfile(result.profile);
      setReveal([result.cards]);
      setRevealCount(1);
      setRevealKey((k) => k + 1);
      setSkipReveal(autoSkip);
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

  function handleClaimAllDaily() {
    const ready = daily.quests.filter((q) => q.complete && !q.claimed);
    if (!ready.length) return;
    let next = profile;
    for (const quest of ready) next = claimQuestReward(next, quest.id);
    setProfile(next);
    playSound('coin');
    setToast(`Claimed ${ready.length} daily quest${ready.length === 1 ? '' : 's'}!`);
  }

  function handleClaimAllWeekly() {
    const ready = weekly.quests.filter((q) => q.complete && !q.claimed);
    if (!ready.length) return;
    let next = profile;
    for (const quest of ready) next = claimWeeklyQuestReward(next, quest.id);
    setProfile(next);
    playSound('coin');
    setToast(`Claimed ${ready.length} weekly quest${ready.length === 1 ? '' : 's'}!`);
  }

  function handleClaimWeeklyQuest(questId) {
    try {
      const quest = weekly.quests.find((q) => q.id === questId);
      const next = claimWeeklyQuestReward(profile, questId);
      setProfile(next);
      playSound('coin');
      if (quest) {
        setToast(
          `+${quest.coins} coins${quest.dust ? `, +${quest.dust} dust` : ''} — weekly quest complete!`,
        );
      }
    } catch (err) {
      setToast(err.message);
    }
  }

  function handleRerollQuest(questId) {
    try {
      const res = rerollDailyQuest(profile, questId, new Date(), Math.random);
      setProfile(res.profile);
      playSound('flip');
      setToast(`Quest rerolled — ${res.quest.label}!`);
    } catch (err) {
      setToast(err.message);
    }
  }

  return (
    <div className="menu packs-screen">
      <header className="page-head packs-head">
        <div className="packs-head__copy">
          <div className="section-label">Packs &amp; Rewards</div>
          <h1 className="page-title">Pack Shop</h1>
          <p className="page-sub">
            Open booster packs, claim your free daily pack and finish quests for more coins and
            dust.
          </p>
        </div>
        <div className="packs-summary" aria-label="Pack and collection summary">
          <span className="packs-summary__chip packs-summary__chip--coins" title="Coins">
            <CoinIcon size={15} /> <b>{profile.coins}</b> coins
          </span>
          <span className="packs-summary__chip" title="Packs opened">
            {packsOpened} packs opened
          </span>
          <span className="packs-summary__chip" title="Cards discovered">
            {uniqueOwned}/{TOTAL_CARDS} cards
          </span>
          <span className="packs-summary__chip" title="Playsets collected">
            {playsetProgress}/{TOTAL_CARDS * MAX_COPIES} playsets
          </span>
        </div>
      </header>

      <div className="packs-layout">
        <section className="pack-shop-card" aria-label="Choose and open packs">
          <div className="pack-shop-card__head">
            <div>
              <span className="section-label">Booster Packs</span>
              <h2 className="pack-shop-card__title">Choose Your Pack</h2>
            </div>
            <span className="builder-section-note">
              {EXPANSIONS.length} expansions + Random Pack · {PACK_COST} coins each
            </span>
          </div>

          <div className="expansion-tabs" role="tablist" aria-label="Pack types">
            <button
              type="button"
              role="tab"
              aria-selected={isRandomPack}
              className={`expansion-tab expansion-tab--random ${isRandomPack ? 'is-active' : ''}`}
              onClick={() => handleSelectExpansion(RANDOM_PACK_ID)}
              title={`Random Pack — any of ${BOSS_LIST.length} bosses, ${RANDOM_PACK_SIZE} cards`}
            >
              <span className="expansion-tab__short">Random</span>
              <span className="expansion-tab__count">{BOSS_LIST.length}</span>
            </button>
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

          {isRandomPack ? (
            <p className="expansion-picker__note">
              <b>Random Pack</b> — any of the {BOSS_LIST.length} bosses across all{' '}
              {EXPANSIONS.length} expansions. Each pack has {RANDOM_PACK_SLOTS} bosses from any
              expansion + 1 wildcard boss (Rare or better) —{' '}
              <b>{RANDOM_PACK_SIZE} cards for {PACK_COST} coins</b>.
            </p>
          ) : (
            <p className="expansion-picker__note">
              <b>{selectedExpansion.name}</b> — {selectedExpansionCount} bosses in this expansion's
              pool. Each pack has {PACK_EXPANSION_SLOTS} bosses from {selectedExpansion.name} + 1
              wildcard boss (Rare or better) from any expansion.
            </p>
          )}

          {!isRandomPack && (
            <div className="expansion-progress">
              <div className="expansion-progress__head">
                <span>{selectedExpansion.name} completion</span>
                <span>
                  {expansionOwned} / {selectedExpansionCount} bosses discovered · {expansionPct}%
                </span>
              </div>
              <div className="ach-progress__bar">
                <span style={{ width: `${expansionPct}%` }} />
              </div>
              {expansionCompletion.complete && !expansionCompletion.claimed && (
                <button
                  type="button"
                  className="btn btn--primary expansion-claim-btn"
                  onClick={handleClaimExpansionReward}
                >
                  🎁 Claim {selectedExpansion.name} Set Reward (+300 coins, +50 dust, Legendary + Set Collector card back)
                </button>
              )}
              {expansionCompletion.claimed && (
                <span className="expansion-claimed">✓ Set reward claimed · Set Collector card back unlocked</span>
              )}
            </div>
          )}

          {reveal ? (
            <section
              className={`pack-open ${skipReveal ? 'pack-open--skipped' : ''}`}
              key={revealKey}
            >
              <div className="pack-open__head">
                <span className="pack-open__label">
                  {reveal.flat().length} cards added to your collection
                  {revealCount > 1 ? ` · ${revealCount} packs opened` : ''}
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
              {reveal.map((packCards, packIdx) => (
                <div className="pack-reveal-group" key={packIdx}>
                  {reveal.length > 1 && (
                    <div className="pack-reveal-group__label">
                      Pack {packIdx + 1} of {reveal.length}
                    </div>
                  )}
                  <div className="pack-reveal">
                    {packCards.map((result, i) => {
                      const card = getCard(result.id);
                      const rarity = RARITIES[card.rarity];
                      const globalIndex = (revealOffsets[packIdx] || 0) + i;
                      return (
                        <div
                          className="pack-slot"
                          key={`${result.id}-${packIdx}-${i}`}
                          style={{
                            '--rc': rarity.color,
                            '--rglow': rarity.glow,
                            '--delay': `${FLIP_START_S + globalIndex * FLIP_STAGGER_S}s`,
                          }}
                        >
                          <div className={`pack-card pack-card--${card.rarity}`}>
                            <div className="pack-card__inner">
                              <div className={`pack-card__face pack-card__back pack-card__back--${profile.cardBack || 'default'}`} aria-hidden="true">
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
                </div>
              ))}

              <div className="pack-actions">
                <button
                  type="button"
                  className="btn btn--primary btn--big"
                  onClick={handleOpen}
                  disabled={!canAfford}
                >
                  <CoinIcon size={15} /> Open Another — {PACK_COST} coins
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleOpenMany(5)}
                  disabled={!canAffordFive}
                >
                  <CoinIcon size={14} /> Open 5 Packs — {PACK_COST * 5} coins
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleOpenMany(10)}
                  disabled={!canAffordTen}
                >
                  <CoinIcon size={14} /> Open 10 Packs — {PACK_COST * 10}
                </button>
                <button type="button" className="btn" onClick={() => setReveal(null)}>
                  Done
                </button>
              </div>
              {!canAfford && (
                <p className="pack-note">
                  Not enough coins — win battles to earn more (+{WIN_REWARD} per win, +{LOSS_REWARD}{' '}
                  per loss).{' '}
                  <button type="button" className="link-btn" onClick={onGoPlay}>
                    Go to Battle
                  </button>
                </p>
              )}
            </section>
          ) : (
            <section className="pack-zone">
              <div className={`booster ${isRandomPack ? 'booster--random' : ''}`} aria-hidden="true">
                <div className="booster__art">
                  <Emblem name="flame" />
                </div>
                <div className="booster__brand">RAIDBOUND</div>
                <div className="booster__sub">
                  TCG · {isRandomPack ? 'Random' : selectedExpansion.short} Pack
                </div>
                <div className="booster__seal">{packSize} cards</div>
              </div>

              <div className="pack-zone__controls">
                <div className="pack-zone__buttons">
                  <button
                    type="button"
                    className="btn btn--primary btn--big"
                    onClick={handleOpen}
                    disabled={!canAfford}
                  >
                    <CoinIcon size={15} /> Open Pack — {PACK_COST} coins
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleOpenMany(5)}
                    disabled={!canAffordFive}
                    title={`Open 5 packs at once (${packSize * 5} cards)`}
                  >
                    <CoinIcon size={13} /> Open 5 Packs — {PACK_COST * 5} coins
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleOpenMany(10)}
                    disabled={!canAffordTen}
                    title={`Open 10 packs at once (${packSize * 10} cards)`}
                  >
                    <CoinIcon size={13} /> Open 10 Packs — {PACK_COST * 10}
                  </button>
                </div>
                <div className="pack-pref-row">
                  <button
                    type="button"
                    className={`btn pack-pref-btn ${autoSkip ? 'btn--active' : ''}`}
                    onClick={toggleAutoSkip}
                    aria-pressed={autoSkip}
                    title="When on, packs open with no flip animation and reveal all cards immediately."
                  >
                    {autoSkip ? '⏭ Reveal animations: Off' : '⏭ Reveal animations: On'}
                  </button>
                  <button
                    type="button"
                    className={`btn pack-pref-btn ${duplicateProtection ? 'btn--active' : ''}`}
                    onClick={toggleDuplicateProtection}
                    aria-pressed={duplicateProtection}
                    title="When on, packs prefer cards you own fewer than 2 copies of."
                  >
                    ♻ Duplicate protection: {duplicateProtection ? 'On' : 'Off'}
                  </button>
                </div>
                <div
                  className="pity-meter"
                  title={`Legendary pity: ${sinceLegendary}/${LEGENDARY_PITY} packs since the last Legendary`}
                >
                  <div className="pity-meter__head">
                    <span>Legendary pity · {pityLeft} pack{pityLeft === 1 ? '' : 's'} left</span>
                    <span>{sinceLegendary} / {LEGENDARY_PITY}</span>
                  </div>
                  <div className="ach-progress__bar">
                    <span
                      style={{
                        width: `${Math.min(100, (sinceLegendary / LEGENDARY_PITY) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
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
                    You have {profile.coins} coins. Duplicates become extra copies (max 2 per deck)
                    and new cards are added to your collection automatically.
                  </p>
                )}
                <p className="pack-note">
                  Spells and terrain cards don't drop from packs — craft them with Arcane Dust in
                  the{' '}
                  <button type="button" className="link-btn" onClick={onGoCollection}>
                    Collection
                  </button>{' '}
                  tab.
                </p>
              </div>
            </section>
          )}
        </section>

        <aside className="packs-sidebar" aria-label="Daily rewards and shop">
          <div className="daily-card daily-card--free">
            <div className="daily-card__head">
              <span className="daily-label">Daily Reward</span>
              <span className={`daily-status ${daily.packAvailable ? 'is-ready' : ''}`}>
                {daily.packAvailable ? 'Available now' : 'Claimed today'}
              </span>
            </div>
            <h2 className="daily-title">Free Booster Pack</h2>
            <p className="daily-streak-line">
              🔥 Login streak: <b>{profile.login?.streak || 0}</b> day
              {(profile.login?.streak || 0) === 1 ? '' : 's'} (best {profile.login?.best || 0}) —
              {loginInfo.alreadyClaimed
                ? `today's gift claimed · tomorrow +${nextLoginGift} coins`
                : `today's gift +${loginInfo.reward} coins is added automatically`}.
            </p>
            <div className="login-calendar" aria-label="7-day login streak rewards">
              {Array.from({ length: 7 }, (_, i) => {
                const day = i + 1;
                const done = day <= loginDayInCycle;
                const next = day === loginDayInCycle + 1;
                return (
                  <span
                    key={day}
                    className={`login-day ${done ? 'is-done' : ''} ${next ? 'is-next' : ''}`}
                    title={`Day ${day}: +${20 + day * 5} coins`}
                  >
                    {day}
                  </span>
                );
              })}
            </div>
            <p className="daily-text">
              Opens your selected <b>{isRandomPack ? 'Random Pack' : `${selectedExpansion.name} pack`}</b>{' '}
              ({packSize} cards) with the same odds and pity timer as bought packs.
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

          <section className="daily-shop-card daily-shop-card--compact" aria-label="Daily shop">
            <div className="daily-shop-card__info">
              <div className="section-label">Daily Shop · {shopOffer.dateKey}</div>
              <div className="daily-shop-card__row">
                <span className="daily-shop-card__art">
                  <Emblem name={shopCard.emblem} />
                  <Portrait id={shopCard.id} />
                </span>
                <div>
                  <b>
                    {shopCard.name}
                    {(profile.wishlist || []).includes(shopOffer.cardId) && (
                      <span className="wishlist-badge" title="On your wishlist"> ★ Wishlist</span>
                    )}
                  </b>
                  <span>
                    {shopCard.rarity} {shopCard.type} boss · {shopOwned}/2 owned
                  </span>
                </div>
              </div>
              <p className="pack-note">
                {shopOffer.discountPct}% off today only ({shopOffer.basePrice} → {shopOffer.price}{' '}
                coins).
              </p>
            </div>
            <button
              type="button"
              className="btn btn--primary daily-shop-card__btn"
              onClick={handleBuyShopOffer}
              disabled={shopBought || shopOwned >= 2 || profile.coins < shopOffer.price}
            >
              {shopBought
                ? 'Bought today ✓'
                : shopOwned >= 2
                  ? 'Max copies owned'
                  : `Buy — ${shopOffer.price} coins`}
            </button>
          </section>
        </aside>
      </div>

      <section className="packs-quests" aria-label="Daily and weekly quests">
        <div className="packs-section-head">
          <div>
            <span className="section-label">Quests</span>
            <h2 className="packs-section-title">Earn Coins &amp; Dust</h2>
          </div>
          <span className="builder-section-note">
            Daily quests reset each day · weekly quests reset each week
          </span>
        </div>

        <div className="packs-quests__grid">
          <div className="daily-card daily-card--quests">
            <div className="daily-card__head">
              <span className="daily-label">Daily Quests</span>
              <span className="daily-status">Resets daily · 1 reroll/day</span>
            </div>
            <div className="quest-list">
              {daily.quests.map((quest) => (
                <div
                  key={quest.id}
                  className={`quest-row ${quest.complete ? 'is-complete' : ''} ${quest.claimed ? 'is-claimed' : ''}`}
                >
                  <div className="quest-row__info">
                    <span className="quest-row__title">{quest.label}</span>
                    <span className="quest-row__actions">
                      {!daily.rerollUsed && !quest.claimed && (
                        <button
                          type="button"
                          className="quest-reroll"
                          title="Reroll this quest (once per day)"
                          aria-label={`Reroll quest: ${quest.label}`}
                          onClick={() => handleRerollQuest(quest.id)}
                        >
                          ↻
                        </button>
                      )}
                      <span className="quest-row__progress">
                        {quest.progress} / {quest.target}
                      </span>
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
            <button
              type="button"
              className="btn btn--primary quest-claim-all"
              onClick={handleClaimAllDaily}
              disabled={dailyReady === 0}
            >
              Claim All Daily ({dailyReady})
            </button>
          </div>

          <div className="daily-card daily-card--quests weekly-panel">
            <div className="daily-card__head">
              <span className="daily-label">Weekly Quests</span>
              <span className="daily-status">Resets weekly · {weekly.weekKey}</span>
            </div>
            <div className="quest-list">
              {weekly.quests.map((quest) => (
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
                    onClick={() => handleClaimWeeklyQuest(quest.id)}
                  >
                    {quest.claimed ? (
                      'Claimed'
                    ) : (
                      <>
                        <CoinIcon size={11} /> +{quest.coins}
                        {quest.dust ? ` · +${quest.dust} dust` : ''}
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn btn--primary quest-claim-all"
              onClick={handleClaimAllWeekly}
              disabled={weeklyReady === 0}
            >
              Claim All Weekly ({weeklyReady})
            </button>
          </div>
        </div>
      </section>

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
