import { useState } from 'react';
import { DECKS } from '../data/decks.js';
import { CARDS, getCard, TYPES } from '../data/cards.js';
import {
  validateDeck,
  deckToBattleDeck,
  presetToBattleDeck,
  WIN_REWARD,
  LOSS_REWARD,
  PACK_COST,
  CRAFT_COST,
  masteredBossIds,
  masteryProgress,
} from '../game/collection.js';
import { HandCard } from './CardView.jsx';
import { Emblem, TypeIcon, CoinIcon } from './icons.jsx';
import { getLeader } from '../data/leaders.js';
import { AI_DIFFICULTIES, normalizeAiDifficulty } from '../game/ai.js';
import { setAiDifficulty } from '../game/collection.js';
import { levelInfo } from '../game/level.js';
import { getWeeklyState } from '../game/collection.js';
import { playSound } from '../audio.js';
import { buildAiOpponentDeck } from '../game/aiDecks.js';
import { BRAWL_MODIFIERS } from '../game/brawl.js';
import {
  filterAndSortDecks,
  getDeckCategoryCounts,
  DECK_CATEGORIES,
  DECK_SORT_OPTIONS,
} from '../game/deckFilters.js';
import { Portrait } from './Portrait.jsx';

export default function PlayScreen({
  profile,
  setProfile,
  onStart,
  onEditDeck,
  onGoDecks,
  onGoCollection,
  onTutorial,
  onTutorialBattle,
}) {
  const [randomModifier, setRandomModifier] = useState(false);
  const mastered = new Set(masteredBossIds(profile));
  const wishlistCards = (profile.wishlist || [])
    .map((id) => {
      try {
        return getCard(id);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  const wishlistDust = wishlistCards.reduce((sum, card) => {
    const owned = profile.collection[card.id] || 0;
    const missing = Math.max(0, 2 - Math.min(owned, 2));
    return sum + (CRAFT_COST[card.rarity] || 0) * missing;
  }, 0);
  const level = levelInfo(profile.xp || 0).level;
  const weekly = getWeeklyState(profile);
  const weeklyReady = weekly.quests.filter((q) => q.complete && !q.claimed).length;
  const difficulty = normalizeAiDifficulty(profile.settings?.aiDifficulty);
  const [selectedId, setSelectedId] = useState(
    () => profile.activeDeckId || profile.decks[0]?.id || null,
  );
  const [deckCategory, setDeckCategory] = useState('all');
  const [deckQuery, setDeckQuery] = useState('');
  const [deckSort, setDeckSort] = useState('default');
  const [showUnfinished, setShowUnfinished] = useState(false);
  const [previewBossId, setPreviewBossId] = useState(null);
  const isReturningPlayer = (() => {
    try {
      return localStorage.getItem('raidbound-tutorial-v1') === '1';
    } catch {
      return false;
    }
  })();

  const validDecks = profile.decks.filter(
    (d) => validateDeck(d.cards, profile.collection).valid,
  );
  const invalidCount = profile.decks.length - validDecks.length;
  const deckCategoryCounts = getDeckCategoryCounts(profile.decks, profile.favoriteDecks);
  const visibleDeckItems = filterAndSortDecks(profile.decks, profile, {
    category: deckCategory,
    query: deckQuery,
    showUnfinished,
    sortBy: deckSort,
    activeDeckId: profile.activeDeckId,
  });
  const selected =
    validDecks.find((d) => d.id === selectedId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;

  const selectedBattle = selected ? deckToBattleDeck(selected) : null;
  const selectedLeader = selectedBattle ? getLeader(selectedBattle.leaderId) : null;
  const selectedSpells = selectedBattle ? selectedBattle.spells : [];
  const spellCounts = {};
  for (const id of selectedSpells) spellCounts[id] = (spellCounts[id] || 0) + 1;
  const featured =
    selectedBattle && selectedBattle.bosses.length
      ? getCard(selectedBattle.bosses[0])
      : null;
  const previewBoss =
    previewBossId && selectedBattle?.bosses.includes(previewBossId)
      ? getCard(previewBossId)
      : featured;

  function start() {
    if (!selected) return;
    const aiDeck = buildAiOpponentDeck(difficulty, Math.random);
    let rules = null;
    let modifierName = null;
    if (randomModifier) {
      const mod = BRAWL_MODIFIERS[Math.floor(Math.random() * BRAWL_MODIFIERS.length)];
      rules = { ...mod.rules };
      modifierName = mod.name;
    }
    onStart({
      playerDeck: deckToBattleDeck(selected),
      aiDeck,
      rules,
      modifierName,
    });
  }

  return (
    <div className="menu play-screen">
      <header className={`menu__hero menu__hero--compact ${isReturningPlayer ? 'menu__hero--returning' : ''}`}>
        <div className="menu__kicker">Raid bosses · Simple card battles · Pack openings</div>
        <h1 className="menu__title">
          Raidbound <span>TCG</span>
        </h1>
        <p className="menu__tagline">
          Battle random raid decks to earn coins, open packs to grow your collection, and
          build the perfect 6-boss deck.
        </p>
        <div className="reward-strip">
          <span className="reward-chip">
            <CoinIcon size={13} /> Win +{WIN_REWARD}
          </span>
          <span className="reward-chip">Loss +{LOSS_REWARD}</span>
          <span className="reward-chip">Pack {PACK_COST} coins</span>
          <span className="reward-chip">Lv {level}</span>
          {profile.activeTitle && (
            <span className="reward-chip reward-chip--title">🏆 {profile.activeTitle}</span>
          )}
          {mastered.size > 0 && (
            <span className="reward-chip">✦ {mastered.size} bosses mastered</span>
          )}
          <span className="reward-chip">🔥 {profile.login?.streak || 0}-day login</span>
          <span className="reward-chip">
            {weeklyReady > 0
              ? `${weeklyReady} weekly quest${weeklyReady === 1 ? '' : 's'} ready`
              : `Weekly quests ${weekly.claimed.length}/${weekly.quests.length}`}
          </span>
        </div>
        <p className="discord-cta">
          <a
            className="discord-cta__link"
            href="https://discord.gg/as4nU8eVaw"
            target="_blank"
            rel="noopener noreferrer"
          >
            💬 Playtesting new builds? Join the Discord →
          </a>
        </p>
      </header>

      <section className="play-config">
        <div className="play-config__side">
          <div className="play-config__block">
            <div className="play-config__head">
              <h3>AI Difficulty</h3>
            </div>
            <div className="difficulty-toggle" role="group" aria-label="AI difficulty">
              {AI_DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`btn ${difficulty === d.id ? 'btn--active' : ''}`}
                  onClick={() => {
                    setProfile((prev) => setAiDifficulty(prev, d.id));
                    playSound('click');
                  }}
                >
                  {d.name}
                </button>
              ))}
            </div>
            <p className="play-config__note">
              {difficulty === 'easy'
                ? 'Easy: common-only AI deck — the AI attacks and plays bosses, but skips spells, leader powers and retreats.'
                : difficulty === 'hard'
                  ? 'Hard: epic & legendary AI deck — the AI uses every spell, leader power and retreat in its arsenal.'
                  : 'Normal: preset raid decks — the AI uses spells, leader powers and smart retreats.'}
            </p>
            <button
              type="button"
              className={`play-modifier-btn ${randomModifier ? 'is-on' : ''}`}
              onClick={() => {
                setRandomModifier((v) => !v);
                playSound('click');
              }}
              aria-pressed={randomModifier}
              title="Apply a random Tavern Brawl modifier to both players for this casual battle."
            >
              <span className="play-modifier-btn__label">
                <span aria-hidden="true">🎲</span>
                <span>
                  <b>Random Modifier</b>
                  <small>Surprise rules for this casual battle</small>
                </span>
              </span>
              <span className="switch-pill" aria-hidden="true">
                <i />
              </span>
            </button>
          </div>

          {wishlistCards.length === 0 ? (
            <div className="play-config__block play-config__block--compact">
              <div className="play-config__head">
                <h3>Wishlist</h3>
                <span>0 cards</span>
              </div>
              <div className="play-wishlist-empty">
                <span>Star missing cards in Collection to track crafting costs.</span>
                {onGoCollection && (
                  <button type="button" className="link-btn" onClick={onGoCollection}>
                    Browse Collection →
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="play-config__block">
              <div className="play-config__head">
                <h3>Wishlist</h3>
                <span>
                  {wishlistCards.length} card{wishlistCards.length === 1 ? '' : 's'}
                </span>
              </div>
              <p className="play-config__note">
                {wishlistCards
                  .slice(0, 4)
                  .map((c) => c.name)
                  .join(', ')}
                {wishlistCards.length > 4 ? ` +${wishlistCards.length - 4} more` : ''} —{' '}
                <b>{wishlistDust} dust</b> to finish missing copies.
              </p>
              {onGoCollection && (
                <button type="button" className="link-btn" onClick={onGoCollection}>
                  Open Collection →
                </button>
              )}
            </div>
          )}
          <div className="play-config__tutorials">
            {onTutorial && (
              <button type="button" className="btn play-tutorial-btn" onClick={onTutorial}>
                🎓 Quick Guide
              </button>
            )}
            {onTutorialBattle && (
              <button
                type="button"
                className="btn play-tutorial-btn"
                onClick={onTutorialBattle}
              >
                ⚔ Guided Tutorial Battle
              </button>
            )}
          </div>
        </div>
      </section>

      {validDecks.length === 0 ? (
        <section className="empty-panel">
          <h2 className="overlay__title">No Battle-Ready Deck Yet</h2>
          <p className="overlay__sub">
            Decks need exactly 6 bosses, 5 spells and 1 terrain. Head to the deck builder to finish one.
          </p>
          <button type="button" className="btn btn--primary" onClick={onGoDecks}>
            Open Deck Builder
          </button>
        </section>
      ) : (
        <>
          <div className="screen-head">
            <div className="section-label">Choose Your Deck</div>
            <div className="screen-head__meta">
              <span className="screen-head__record">
                {(profile.stats.wins || 0).toLocaleString()}W ·{' '}
                {(profile.stats.losses || 0).toLocaleString()}L
              </span>
              {invalidCount > 0 && (
                <button type="button" className="link-btn" onClick={onGoDecks}>
                  {invalidCount} unfinished deck{invalidCount === 1 ? '' : 's'} — finish in Deck
                  Builder
                </button>
              )}
            </div>
            {selected && (
              <button type="button" className="btn btn--primary play-quick-start" onClick={start}>
                Enter the Raid →
              </button>
            )}
          </div>

          <div className="deck-browser-toolbar">
            <input
              type="search"
              className="collection-search"
              placeholder="Search decks, bosses, leaders…"
              value={deckQuery}
              onChange={(e) => setDeckQuery(e.target.value)}
              aria-label="Search decks"
            />
            <div className="filter-chips" role="group" aria-label="Filter deck category">
              {DECK_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`filter-chip ${deckCategory === cat.id ? 'is-active' : ''}`}
                  onClick={() => setDeckCategory(cat.id)}
                >
                  {cat.label} ({deckCategoryCounts[cat.id] || 0})
                </button>
              ))}
            </div>
            <select
              className="collection-select"
              value={deckSort}
              onChange={(e) => setDeckSort(e.target.value)}
              aria-label="Sort decks"
            >
              {DECK_SORT_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={`btn deck-unfinished-toggle ${showUnfinished ? 'btn--active' : ''}`}
              onClick={() => setShowUnfinished((v) => !v)}
              aria-pressed={showUnfinished}
              title="Include decks that are missing cards or slots"
            >
              {showUnfinished ? 'Hide unfinished' : 'Show unfinished'}
            </button>
          </div>

          <div className="play-decks">
            <aside className="play-decks__picker" aria-label="Your decks">
              {visibleDeckItems.length === 0 ? (
                <p className="collection-empty">No decks match your search or filters.</p>
              ) : (
                <div className="deck-grid">
                  {visibleDeckItems.map(({ deck, meta, valid }) => {
                  const battle = deckToBattleDeck(deck);
                  const isSelected = valid && !!selected && deck.id === selected.id;
                  const bossIds = battle.bosses.filter((id) => CARDS[id]);
                  const accent = bossIds.length
                    ? TYPES[getCard(bossIds[0]).type]
                    : TYPES.arcane;
                  return (
                    <button
                      type="button"
                      key={deck.id}
                      className={`deck-tile ${isSelected ? 'deck-tile--selected' : ''} ${
                        valid ? '' : 'deck-tile--unfinished'
                      }`}
                      style={{ '--accent': accent.glow }}
                      onClick={() => {
                        if (!valid) {
                          if (onEditDeck) onEditDeck(deck.id);
                          return;
                        }
                        setSelectedId(deck.id);
                      }}
                      aria-pressed={isSelected}
                      title={valid ? undefined : 'Unfinished deck — open in Deck Builder'}
                    >
                      <div className="deck-tile__glow" aria-hidden="true" />
                      <div className="deck-tile__emblems">
                        {bossIds.map((id, idx) => {
                          const card = getCard(id);
                          const t = TYPES[card.type];
                          const m = masteryProgress(profile, id);
                          return (
                            <span
                              key={`${id}-${idx}`}
                              className={`deck-emblem ${m.tier > 0 ? `is-mastered mastery-${m.key}` : ''}`}
                              style={{ '--tc': t.color, '--tc2': t.color2 }}
                              title={`${card.name} (${t.name})${m.tier > 0 ? ` · ${m.label} mastery (${m.wins} wins)` : ''}`}
                              onMouseEnter={() => setPreviewBossId(id)}
                              onMouseLeave={() => setPreviewBossId(null)}
                            >
                              <Emblem name={card.emblem} />
                              <Portrait id={id} className="deck-emblem__img" />
                            </span>
                          );
                        })}
                  </div>
                  <div className="deck-tile__info">
                    <div className="deck-tile__top">
                      <span className="deck-tile__name">
                        {(profile.favoriteDecks || []).includes(deck.id) ? '★ ' : ''}
                        {deck.name || 'Untitled Deck'}
                      </span>
                      <span className="deck-tile__badge">{meta.badgeLabel}</span>
                    </div>
                    <p className="deck-tile__tag">
                      {bossIds.length
                        ? `${bossIds
                            .slice(0, 2)
                            .map((id) => getCard(id).name)
                            .join(' · ')}${bossIds.length > 2 ? ` +${bossIds.length - 2} more` : ''}`
                        : 'Empty deck — add cards in the Deck Builder'}
                    </p>
                    <div className="deck-tile__leader">
                      <TypeIcon type={getLeader(battle.leaderId).type} size={9} /> Leader ·{' '}
                      {getLeader(battle.leaderId).name}
                    </div>
                  </div>
                  <div className="deck-tile__status">
                    {isSelected && <span className="deck-tile__check">Selected</span>}
                    {!valid && (
                      <span className="deck-tile__check deck-tile__check--warn">
                        Finish in builder
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
                </div>
              )}
            </aside>

            {selected && selectedBattle && (
              <section className="deck-detail">
                <div className="deck-detail__main">
                  <div className="deck-detail__head">
                    <h2>{selected.name || 'Untitled Deck'}</h2>
                    <p>
                      Your raid deck — 6 bosses, 5 spells and 1 terrain. Raid Leader:{' '}
                      <b>{selectedLeader?.name}</b> — {selectedLeader?.power.name}. Win battles to
                      earn coins for packs.
                    </p>
                  </div>
  
                  <h3 className="detail-label">
                    Bosses <span>{selectedBattle.bosses.length}</span>
                  </h3>
                  <div className="roster-grid">
                    {selectedBattle.bosses.map((id, idx) => {
                      const card = getCard(id);
                      const t = TYPES[card.type];
                      return (
                        <div
                          className={`roster-item ${mastered.has(id) ? 'is-mastered' : ''} ${previewBossId === id ? 'is-previewed' : ''}`}
                          key={`${id}-${idx}`}
                          style={{ '--tc': t.color, '--tc2': t.color2 }}
                          title={`${card.name} — ${card.title}. ${card.hp} HP. Strong against ${TYPES[t.strong].name}, weak to ${TYPES[t.weak].name}.`}
                          tabIndex={0}
                          onMouseEnter={() => setPreviewBossId(id)}
                          onMouseLeave={() => setPreviewBossId(null)}
                          onFocus={() => setPreviewBossId(id)}
                          onBlur={() => setPreviewBossId(null)}
                        >
                          <div className="roster-item__art">
                            <Emblem name={card.emblem} />
                            <Portrait id={id} className="roster-item__portrait" />
                          </div>
                          <div className="roster-item__info">
                            <div className="roster-item__name">{card.name}</div>
                            <div className="roster-item__meta">
                              <span style={{ color: t.color }}>
                                <TypeIcon type={card.type} size={10} /> {t.name}
                              </span>
                              <span>· {card.hp} HP</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
  
                  <h3 className="detail-label">
                    Spells <span>{selectedSpells.length}</span>
                  </h3>
                  <div className="spell-list">
                    {Object.entries(spellCounts).map(([id, count]) => {
                      const spell = getCard(id);
                      return (
                        <div className="spell-chip" key={id} title={spell.text}>
                          <b>{spell.name}</b>
                          <span>×{count}</span>
                        </div>
                      );
                    })}
                  </div>
  
                  {selectedBattle.terrain && (() => {
                    const terrain = getCard(selectedBattle.terrain);
                    return (
                      <>
                        <h3 className="detail-label">
                          Terrain <span>1</span>
                        </h3>
                        <div className="spell-list">
                          <div className="spell-chip" title={terrain.text}>
                            <b>{terrain.name}</b>
                            <span>{TYPES[terrain.type].name}</span>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
  
                <aside className="deck-side">
                  <div className="featured-card" aria-hidden="true">
                    {previewBoss && <HandCard card={previewBoss} />}
                  </div>
                  {previewBossId && selectedBattle.bosses.includes(previewBossId) && (
                    <div className="deck-side__preview-note">
                      Previewing <b>{previewBoss?.name}</b>
                    </div>
                  )}
                  <div className="deck-side__meta">
                    <b>{selected.cards.length} cards</b> · 6 bosses · 5 spells · 1 terrain
                  </div>
                  {selectedLeader && (
                    <div className="deck-side__leader">
                      Raid Leader · <b>{selectedLeader.name}</b> ({selectedLeader.power.name})
                    </div>
                  )}
                  <button type="button" className="btn" onClick={() => onEditDeck(selected.id)}>
                    Edit Deck
                  </button>
                  <p className="deck-side__note">
                    The enemy picks from five classic raid presets or twelve expansion theme decks
                    at random — each comes with its own Raid Leader. This deck brings{' '}
                    {selectedLeader?.name}. Both terrain cards shape the battlefield for both sides.
                  </p>
                </aside>
              </section>
            )}
          </div>
        </>
      )}
    </div>
  );
}
