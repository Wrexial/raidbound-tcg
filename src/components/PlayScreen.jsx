import { useState } from 'react';
import { DECKS } from '../data/decks.js';
import { getCard, TYPES } from '../data/cards.js';
import {
  validateDeck,
  deckToBattleDeck,
  presetToBattleDeck,
  WIN_REWARD,
  LOSS_REWARD,
  PACK_COST,
} from '../game/collection.js';
import { HandCard } from './CardView.jsx';
import { Emblem, TypeIcon, CoinIcon } from './icons.jsx';
import { getLeader } from '../data/leaders.js';
import { AI_DIFFICULTIES, normalizeAiDifficulty } from '../game/ai.js';
import { setAiDifficulty } from '../game/collection.js';
import { levelInfo } from '../game/level.js';
import { playSound } from '../audio.js';
import { Portrait } from './Portrait.jsx';

export default function PlayScreen({
  profile,
  setProfile,
  onStart,
  onEditDeck,
  onGoDecks,
  onTutorial,
  onTutorialBattle,
}) {
  const level = levelInfo(profile.xp || 0).level;
  const difficulty = normalizeAiDifficulty(profile.settings?.aiDifficulty);
  const [selectedId, setSelectedId] = useState(
    () => profile.activeDeckId || profile.decks[0]?.id || null,
  );

  const validDecks = profile.decks.filter(
    (d) => validateDeck(d.cards, profile.collection).valid,
  );
  const invalidCount = profile.decks.length - validDecks.length;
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

  function start() {
    if (!selected) return;
    const aiPreset = DECKS[Math.floor(Math.random() * DECKS.length)];
    onStart({
      playerDeck: deckToBattleDeck(selected),
      aiDeck: presetToBattleDeck(aiPreset),
    });
  }

  return (
    <div className="menu">
      <header className="menu__hero menu__hero--compact">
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
        </div>
      </header>

      <section className="play-config">
        <div className="play-config__block play-config__block--leader">
          <div className="play-config__head">
            <h3>Raid Leaders</h3>
            <span>Picked per deck</span>
          </div>
          {selectedLeader ? (
            <div className="selected-leader-preview">
              <span
                className="leader-option__top"
                style={{ color: TYPES[selectedLeader.type].color }}
              >
                <TypeIcon type={selectedLeader.type} size={12} />
                <b>{selectedLeader.name}</b>
              </span>
              <span className="leader-option__power">{selectedLeader.power.name}</span>
              <span className="play-config__note">
                {selectedLeader.power.text} (once per game). Each deck keeps its own Raid Leader
                — change it for this deck in the Deck Builder.
              </span>
            </div>
          ) : (
            <p className="play-config__note">
              Each deck carries its own Raid Leader with a once-per-game commander power. Open the
              Deck Builder to choose a leader for a deck.
            </p>
          )}
        </div>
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
                ? 'Easy: the AI attacks and plays bosses, but skips spells, leader powers and retreats.'
                : difficulty === 'hard'
                  ? 'Hard: the AI uses every spell, leader power and retreat in its arsenal.'
                  : 'Normal: the AI uses spells, leader powers and smart retreats.'}
            </p>
          </div>
          <div className="play-config__tutorials">
            {onTutorial && (
              <button type="button" className="btn play-tutorial-btn" onClick={onTutorial}>
                🎓 Quick Tutorial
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
              <span>
                {profile.stats.wins || 0}W · {profile.stats.losses || 0}L
              </span>
              {invalidCount > 0 && (
                <button type="button" className="link-btn" onClick={onGoDecks}>
                  {invalidCount} unfinished deck{invalidCount === 1 ? '' : 's'} — finish in Deck
                  Builder
                </button>
              )}
            </div>
          </div>

          <div className="deck-grid">
            {validDecks.map((deck) => {
              const battle = deckToBattleDeck(deck);
              const isSelected = !!selected && deck.id === selected.id;
              const accent = TYPES[getCard(battle.bosses[0]).type];
              return (
                <button
                  type="button"
                  key={deck.id}
                  className={`deck-tile ${isSelected ? 'deck-tile--selected' : ''}`}
                  style={{ '--accent': accent.glow }}
                  onClick={() => setSelectedId(deck.id)}
                  aria-pressed={isSelected}
                >
                  <div className="deck-tile__glow" aria-hidden="true" />
                  <div className="deck-tile__top">
                    <span className="deck-tile__name">{deck.name || 'Untitled Deck'}</span>
                    {isSelected && <span className="deck-tile__check">Selected</span>}
                  </div>
                  <p className="deck-tile__tag">
                    {battle.bosses
                      .slice(0, 2)
                      .map((id) => getCard(id).name)
                      .join(' · ')}
                    {battle.bosses.length > 2 ? ` +${battle.bosses.length - 2} more` : ''}
                  </p>
                  <div className="deck-tile__leader">
                    <TypeIcon type={getLeader(battle.leaderId).type} size={9} /> Leader ·{' '}
                    {getLeader(battle.leaderId).name}
                  </div>
                  <div className="deck-tile__emblems">
                    {battle.bosses.map((id, idx) => {
                      const card = getCard(id);
                      const t = TYPES[card.type];
                      return (
                        <span
                          key={`${id}-${idx}`}
                          className="deck-emblem"
                          style={{ '--tc': t.color, '--tc2': t.color2 }}
                          title={`${card.name} (${t.name})`}
                        >
                          <Emblem name={card.emblem} />
                          <Portrait id={id} className="deck-emblem__img" />
                        </span>
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>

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
                        className="roster-item"
                        key={`${id}-${idx}`}
                        style={{ '--tc': t.color, '--tc2': t.color2 }}
                        title={`${card.name} — ${card.title}. ${card.hp} HP. Strong against ${TYPES[t.strong].name}, weak to ${TYPES[t.weak].name}.`}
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
                  {featured && <HandCard card={featured} />}
                </div>
                <div className="deck-side__meta">
                  <b>{selected.cards.length} cards</b> · 6 bosses · 5 spells · 1 terrain
                </div>
                {selectedLeader && (
                  <div className="deck-side__leader">
                    Raid Leader · <b>{selectedLeader.name}</b> ({selectedLeader.power.name})
                  </div>
                )}
                <button type="button" className="btn btn--primary btn--big" onClick={start}>
                  Enter the Raid
                </button>
                <button type="button" className="btn" onClick={() => onEditDeck(selected.id)}>
                  Edit Deck
                </button>
                <p className="deck-side__note">
                  The enemy picks one of five preset raid decks at random — each preset also has
                  its own Raid Leader. This deck brings {selectedLeader?.name}. Both terrain cards shape the
                  battlefield for both sides.
                </p>
              </aside>
            </section>
          )}
        </>
      )}
    </div>
  );
}
