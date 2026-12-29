import { useState } from 'react';
import { getCard, TYPES } from '../data/cards.js';
import {
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_CHAPTER_BY_ID,
  CAMPAIGN_MISSIONS_PER_CHAPTER,
} from '../data/campaign.js';
import {
  getCampaignProgress,
  isChapterUnlocked,
  isMissionUnlocked,
  getMissionRewardPreview,
  getCampaignTotals,
  getChapterDifficulty,
  setChapterDifficulty,
  getMissionRules,
  getMissionStars,
} from '../game/campaign.js';
import { KEYWORDS, bossKeywords } from '../data/keywords.js';
import { getValidDecks, deckToBattleDeck } from '../game/collection.js';
import { ruleChips } from '../game/rules.js';
import { CoinIcon, DustIcon, Emblem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import ModeDeckPicker from './ModeDeckPicker.jsx';
import { playSound } from '../audio.js';

function rewardText(preview) {
  const parts = [];
  if (preview.coins) parts.push(`+${preview.coins} coins`);
  if (preview.dust) parts.push(`+${preview.dust} dust`);
  if (preview.cardId) parts.push(`+ 1× ${getCard(preview.cardId).name}`);
  return parts.join(' · ');
}

export default function CampaignScreen({
  profile,
  setProfile,
  chapterId,
  onSelectChapter,
  onStartMission,
  onGoDecks,
}) {
  const [deckId, setDeckId] = useState(profile.activeDeckId || null);
  const [error, setError] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia('(min-width: 681px)').matches,
  );
  const [showLockedChapters, setShowLockedChapters] = useState(false);

  const validDecks = getValidDecks(profile);
  const selectedDeck =
    validDecks.find((d) => d.id === deckId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;

  const firstUnlocked =
    CAMPAIGN_CHAPTERS.find((c) => isChapterUnlocked(profile, c.id)) || CAMPAIGN_CHAPTERS[0];
  const requested = chapterId && CAMPAIGN_CHAPTER_BY_ID[chapterId];
  const chapter =
    requested && isChapterUnlocked(profile, requested.id) ? requested : firstUnlocked;
  const chapterIndex = CAMPAIGN_CHAPTERS.findIndex((c) => c.id === chapter.id);
  const progress = getCampaignProgress(profile, chapter.id);
  const totals = getCampaignTotals(profile);
  const difficulty = getChapterDifficulty(profile, chapter.id);
  const unlockedChapters = CAMPAIGN_CHAPTERS.filter((c) => isChapterUnlocked(profile, c.id));
  const lockedChapterCount = CAMPAIGN_CHAPTERS.length - unlockedChapters.length;
  const visibleChapters = showLockedChapters ? CAMPAIGN_CHAPTERS : unlockedChapters;
  const nextMission =
    chapter.missions.find(
      (m) => isMissionUnlocked(profile, m.id) && !progress.clearedIds.includes(m.id),
    ) ||
    [...chapter.missions].reverse().find((m) => isMissionUnlocked(profile, m.id)) ||
    chapter.missions[0];
  const nextMissionCleared = nextMission ? progress.clearedIds.includes(nextMission.id) : false;

  function startMission(mission) {
    if (!selectedDeck) {
      setError('Choose a battle-ready deck first.');
      return;
    }
    if (!isMissionUnlocked(profile, mission.id)) {
      setError('Clear the previous mission to unlock this one.');
      return;
    }
    setError(null);
    playSound('click');
    onStartMission(mission, deckToBattleDeck(selectedDeck), difficulty);
  }

  function changeDifficulty(value) {
    if (value === difficulty) return;
    setProfile((prev) => setChapterDifficulty(prev, chapter.id, value));
    playSound('click');
  }

  return (
    <div className="menu campaign-screen">
      <header className="page-head">
        <div className="section-label">Campaign</div>
        <h1 className="page-title">Twelve Chapters. One Legend.</h1>
        <p className="page-sub">
          Battle through four escalating encounters in each WoW expansion. First clears award
          coins, Arcane Dust and a <b>Legendary card</b> when you finish a chapter. Enemy decks
          are fixed — read their modifiers and pick the right deck.
        </p>
        <div className="reward-strip">
          <span className="reward-chip">
            {totals.missionsCleared} / {totals.totalMissions} missions cleared
          </span>
          <span className="reward-chip">
            {totals.chaptersComplete} / {CAMPAIGN_CHAPTERS.length} chapters complete
          </span>
        </div>
      </header>

      <section className="chapter-picker" aria-label="Campaign chapters">
        {visibleChapters.map((ch) => {
          const unlocked = isChapterUnlocked(profile, ch.id);
          const p = getCampaignProgress(profile, ch.id);
          const active = ch.id === chapter.id;
          const idx = CAMPAIGN_CHAPTERS.findIndex((c) => c.id === ch.id);
          return (
            <button
              key={ch.id}
              type="button"
              className={`chapter-card ${active ? 'is-active' : ''} ${
                p.complete ? 'is-complete' : ''
              } ${!unlocked ? 'is-locked' : ''}`}
              disabled={!unlocked}
              onClick={() => {
                playSound('click');
                onSelectChapter(ch.id);
              }}
              title={
                unlocked
                  ? `${ch.name} — ${p.clearedCount}/${p.total} missions cleared`
                  : 'Clear the previous chapter to unlock'
              }
            >
              <span className="chapter-card__index">{idx + 1}</span>
              <span className="chapter-card__short">{ch.short}</span>
              <span className="chapter-card__name">{ch.name}</span>
              <span className="chapter-card__pips" aria-hidden="true">
                {ch.missions.map((m) => (
                  <i key={m.id} className={p.clearedIds.includes(m.id) ? 'is-done' : ''} />
                ))}
              </span>
              <span className="chapter-card__status">
                {!unlocked ? 'Locked' : p.complete ? 'Complete' : `${p.clearedCount}/${p.total}`}
              </span>
            </button>
          );
        })}
        {lockedChapterCount > 0 && (
          <button
            type="button"
            className="chapter-more-btn"
            onClick={() => setShowLockedChapters((v) => !v)}
            aria-expanded={showLockedChapters}
          >
            {showLockedChapters
              ? 'Hide locked chapters'
              : `+ ${lockedChapterCount} locked chapter${lockedChapterCount === 1 ? '' : 's'}`}
          </button>
        )}
      </section>

      <section className="campaign-chapter">
        <div className="campaign-chapter__head">
          <div>
            <div className="section-label">
              Chapter {chapterIndex + 1} of {CAMPAIGN_CHAPTERS.length}
            </div>
            <h2 className="campaign-chapter__title">{chapter.name}</h2>
            <p className="campaign-chapter__blurb">{chapter.blurb}</p>
          </div>
          <div className="campaign-chapter__meta">
            <span className="reward-chip">
              Terrain · {chapter.terrainName}
            </span>
            <span className="reward-chip">
              <CoinIcon size={12} /> +{chapter.completionCoins}
            </span>
            <span className="reward-chip">
              <DustIcon size={12} /> +{chapter.completionDust}
            </span>
            <span className="chapter-reward-card">
              <span className="chapter-reward-card__art">
                <Emblem name={getCard(chapter.rewardCardId).emblem} />
                <Portrait id={chapter.rewardCardId} />
              </span>
              <span>
                Chapter reward: <b>{chapter.rewardCardName}</b>
              </span>
            </span>
          </div>
        </div>

        {nextMission && (
          <div className="campaign-next">
            <div className="campaign-next__copy">
              <span className="section-label">Next up</span>
              <b>
                Mission {nextMission.index} · {nextMission.name}
              </b>
              <span className="campaign-next__note">
                {nextMissionCleared
                  ? 'Chapter cleared — replay for practice or a better star rating.'
                  : 'Your deck and difficulty are ready below.'}
              </span>
            </div>
            <button
              type="button"
              className="btn btn--primary btn--big campaign-next__btn"
              disabled={!selectedDeck}
              onClick={() => startMission(nextMission)}
            >
              {nextMissionCleared ? 'Replay Mission' : 'Start Mission'} →
            </button>
          </div>
        )}
        {error && (
          <p className="arena-error" role="alert">
            {error}
          </p>
        )}

        <details
          className="campaign-difficulty-details"
          open={rulesOpen}
          onToggle={(e) => setRulesOpen(e.currentTarget.open)}
        >
          <summary>
            <span>Chapter Difficulty</span>
            <b>{difficulty === 'hard' ? 'Hard · +50% rewards' : 'Normal'}</b>
            <span className="campaign-difficulty-details__hint">Change ▾</span>
          </summary>
          <div className="campaign-difficulty">
            <div className="campaign-difficulty__label">
              <span>Chapter Difficulty</span>
              <small>
                {difficulty === 'hard'
                  ? 'Hard: enemy +10 HP and +5 attack per mission · first-clear coins & dust +50% · 3★ bonus still applies.'
                  : 'Normal: standard enemy modifiers and rewards. Hard adds +10 enemy HP and +5 attack but pays +50% coins & dust.'}
              </small>
            </div>
            <div className="campaign-difficulty__toggle" role="group" aria-label="Chapter difficulty">
              <button
                type="button"
                className={`btn ${difficulty === 'normal' ? 'btn--active' : ''}`}
                onClick={() => changeDifficulty('normal')}
              >
                Normal
              </button>
              <button
                type="button"
                className={`btn ${difficulty === 'hard' ? 'btn--active' : ''}`}
                onClick={() => changeDifficulty('hard')}
              >
                Hard · +50% rewards
              </button>
            </div>
          </div>
        </details>

        <ModeDeckPicker
          profile={profile}
          deckId={selectedDeck?.id}
          onChange={setDeckId}
          onGoDecks={onGoDecks}
          label="Choose Your Deck"
        />

        <div className="mission-grid">
          {chapter.missions.map((mission) => {
            const unlocked = isMissionUnlocked(profile, mission.id);
            const cleared = progress.clearedIds.includes(mission.id);
            const preview = getMissionRewardPreview(profile, mission.id, difficulty);
            const chips = ruleChips(getMissionRules(mission, difficulty));
            const enemyTerrain = getCard(mission.enemyDeck.terrain);
            const stars = getMissionStars(profile, mission.id);
            return (
              <article
                key={mission.id}
                className={`mission-card ${cleared ? 'is-cleared' : ''} ${
                  !unlocked ? 'is-locked' : ''
                }`}
              >
                <div className="mission-card__head">
                  <span className="mission-card__number">Mission {mission.index}</span>
                  <span className="mission-card__badges">
                    {cleared && (
                      <span className="mission-stars" title={`Best rating: ${stars} of 3 stars`}>
                        {[1, 2, 3].map((n) => (
                          <i key={n} className={n <= stars ? 'is-lit' : ''}>
                            ★
                          </i>
                        ))}
                      </span>
                    )}
                    <span
                      className={`mission-card__status ${
                        cleared ? 'is-cleared' : unlocked ? 'is-open' : 'is-locked'
                      }`}
                    >
                      {cleared ? 'Cleared ✓' : unlocked ? 'Available' : 'Locked'}
                    </span>
                  </span>
                </div>
                <h3 className="mission-card__name">{mission.name}</h3>
                <p className="mission-card__blurb">{mission.blurb}</p>

                <div className="mission-card__mods">
                  {chips.length ? (
                    chips.map((chip) => (
                      <span className="rule-chip rule-chip--danger" key={chip}>
                        {chip}
                      </span>
                    ))
                  ) : (
                    <span className="rule-chip">Standard encounter</span>
                  )}
                </div>

                <div className="mission-card__enemy">
                  <div className="mission-card__enemy-label">
                    <span>Enemy deck</span>
                    <span>Terrain · {enemyTerrain.name}</span>
                  </div>
                  <div className="mission-bosses">
                    {mission.enemyDeck.bosses.map((id) => {
                      const card = getCard(id);
                      const t = TYPES[card.type];
                      const kws = bossKeywords(card);
                      return (
                        <span
                          key={id}
                          className="mission-boss"
                          style={{ '--tc': t.color, '--tc2': t.color2 }}
                          title={`${card.name} — ${t.name}, ${card.hp} HP${
                            kws.length
                              ? ` · ${kws.map((k) => KEYWORDS[k].name).join(', ')}`
                              : ''
                          }`}
                        >
                          <Emblem name={card.emblem} />
                          <Portrait id={id} />
                          {kws.length > 0 && (
                            <span className="mission-boss__kw" aria-hidden="true">
                              {kws.map((k) => (
                                <i key={k}>{KEYWORDS[k].glyph}</i>
                              ))}
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                  <div className="mission-card__spells">
                    <span>Spells:</span>{' '}
                    {mission.enemyDeck.spells.map((id) => getCard(id).name).join(' · ')}
                  </div>
                </div>

                <div className="mission-card__foot">
                  <span className="mission-reward">
                    {preview.firstClear ? (
                      <>
                        First clear: <b>{rewardText(preview) || 'Practice'}</b>
                        {preview.starBonusCoins > 0 && (
                          <span className="mission-star-note">
                            {' '}
                            · 3★ bonus +{preview.starBonusCoins}c/+{preview.starBonusDust}d
                          </span>
                        )}
                      </>
                    ) : (
                      `Already cleared — replay for practice${stars ? ` · best ${stars}★` : ''}`
                    )}
                  </span>
                  <button
                    type="button"
                    className="btn btn--primary mission-card__btn"
                    disabled={!unlocked || !selectedDeck}
                    onClick={() => startMission(mission)}
                  >
                    {cleared ? 'Replay' : 'Start Mission'}
                  </button>
                </div>
                {!unlocked && (
                  <p className="mission-card__lock-note">
                    {mission.index > 1
                      ? `Clear Mission ${mission.index - 1} to unlock.`
                      : 'Clear the previous chapter to unlock.'}
                  </p>
                )}
              </article>
            );
          })}
        </div>

        <p className="campaign-note">
          Each chapter has {CAMPAIGN_MISSIONS_PER_CHAPTER} missions. Clearing all four grants the
          chapter reward card, coins and dust once.
        </p>
      </section>
    </div>
  );
}
