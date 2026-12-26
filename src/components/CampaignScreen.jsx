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
} from '../game/campaign.js';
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
  chapterId,
  onSelectChapter,
  onStartMission,
  onGoDecks,
}) {
  const [deckId, setDeckId] = useState(profile.activeDeckId || null);
  const [error, setError] = useState(null);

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
    onStartMission(mission, deckToBattleDeck(selectedDeck));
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
        {CAMPAIGN_CHAPTERS.map((ch, idx) => {
          const unlocked = isChapterUnlocked(profile, ch.id);
          const p = getCampaignProgress(profile, ch.id);
          const active = ch.id === chapter.id;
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
              <span className="chapter-card__index">{unlocked ? idx + 1 : '🔒'}</span>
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
            const preview = getMissionRewardPreview(profile, mission.id);
            const chips = ruleChips(mission.rules);
            const enemyTerrain = getCard(mission.enemyDeck.terrain);
            return (
              <article
                key={mission.id}
                className={`mission-card ${cleared ? 'is-cleared' : ''} ${
                  !unlocked ? 'is-locked' : ''
                }`}
              >
                <div className="mission-card__head">
                  <span className="mission-card__number">Mission {mission.index}</span>
                  <span
                    className={`mission-card__status ${
                      cleared ? 'is-cleared' : unlocked ? 'is-open' : 'is-locked'
                    }`}
                  >
                    {cleared ? 'Cleared ✓' : unlocked ? 'Available' : 'Locked'}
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
                      return (
                        <span
                          key={id}
                          className="mission-boss"
                          style={{ '--tc': t.color, '--tc2': t.color2 }}
                          title={`${card.name} — ${t.name}, ${card.hp} HP`}
                        >
                          <Emblem name={card.emblem} />
                          <Portrait id={id} />
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="mission-card__foot">
                  <span className="mission-reward">
                    {preview.firstClear ? (
                      <>
                        First clear: <b>{rewardText(preview) || 'Practice'}</b>
                      </>
                    ) : (
                      'Already cleared — replay for practice'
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

        {error && (
          <p className="arena-error" role="alert">
            {error}
          </p>
        )}
        <p className="campaign-note">
          Each chapter has {CAMPAIGN_MISSIONS_PER_CHAPTER} missions. Clearing all four grants the
          chapter reward card, coins and dust once.
        </p>
      </section>
    </div>
  );
}
