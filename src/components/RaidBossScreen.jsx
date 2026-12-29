import { useState } from 'react';
import { getCard, TYPES } from '../data/cards.js';
import {
  RAID_BOSSES,
  RAID_BOSS_BY_ID,
  raidEnrageText,
} from '../data/raidBosses.js';
import {
  getRaidBossDeck,
  isRaidBossCleared,
  getRaidBossClearedCount,
  getRaidBossBestTurns,
  RAID_BOSS_COUNT,
  RAID_BOSS_ALL_CLEAR_COINS,
  RAID_BOSS_ALL_CLEAR_DUST,
} from '../game/raidBosses.js';
import { keywordTextList } from '../data/keywords.js';
import { passiveOf } from '../data/passives.js';
import { deckToBattleDeck, getValidDecks } from '../game/collection.js';
import { CoinIcon, DustIcon, Emblem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import ModeDeckPicker from './ModeDeckPicker.jsx';
import { playSound } from '../audio.js';

export default function RaidBossScreen({ profile, onStartBattle, onGoDecks }) {
  const [bossId, setBossId] = useState(
    () => RAID_BOSSES.find((r) => !isRaidBossCleared(profile, r.id))?.id || RAID_BOSSES[0].id,
  );
  const [deckId, setDeckId] = useState(profile.activeDeckId || null);
  const [error, setError] = useState(null);

  const selected = RAID_BOSS_BY_ID[bossId] || RAID_BOSSES[0];
  const card = getCard(selected.cardId);
  const type = TYPES[card.type];
  const terrain = selected.terrain ? getCard(selected.terrain) : null;
  const cleared = isRaidBossCleared(profile, selected.id);
  const bestTurns = getRaidBossBestTurns(profile, selected.id);
  const clearedCount = getRaidBossClearedCount(profile);
  const keywordLines = keywordTextList(card);
  const passive = passiveOf(card);

  const validDecks = getValidDecks(profile);
  const selectedDeck =
    validDecks.find((d) => d.id === deckId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;

  function start() {
    if (!selectedDeck) {
      setError('Choose a battle-ready deck first.');
      return;
    }
    setError(null);
    playSound('click');
    onStartBattle({
      playerDeck: deckToBattleDeck(selectedDeck),
      aiDeck: getRaidBossDeck(selected),
      raidBoss: selected,
    });
  }

  return (
    <div className="menu raidboss-screen">
      <header className="page-head">
        <div className="section-label">Raid Boss · One Boss vs Your Full Deck</div>
        <h1 className="page-title">Raid Boss</h1>
        <p className="page-sub">
          Bring a full 6-boss deck against a single raid boss with colossal HP and heavy attacks.
          The boss starts alone with no spells; at 50% HP it enters <b>Phase 2</b>, unleashing a
          signature effect (including summoned adds). Let the fight drag or drop the boss low and
          it will <b>Enrage</b> for huge extra attack damage. Defeat the boss and every add to end
          the raid. First clear of each boss pays <b><CoinIcon size={12} /> coins</b>,{' '}
          <b><DustIcon size={12} /> dust</b> and XP.
        </p>
        <div className="reward-strip">
          <span className="reward-chip">Single boss · Phase 2 at 50% HP · Enrage timer</span>
          {bestTurns > 0 && (
            <span className="reward-chip">Fastest {selected.name} clear: {bestTurns} turns</span>
          )}
        </div>
      </header>

      <div className="raidboss-progress">
        <div className="raidboss-progress__bar" role="progressbar" aria-valuemin={0} aria-valuemax={RAID_BOSS_COUNT} aria-valuenow={clearedCount}>
          <span style={{ width: `${(clearedCount / RAID_BOSS_COUNT) * 100}%` }} />
        </div>
        <div className="raidboss-progress__text">
          <b>
            {clearedCount} / {RAID_BOSS_COUNT} Raid Bosses defeated
          </b>
          <span>
            {clearedCount >= RAID_BOSS_COUNT
              ? 'All-clear bonus claimed — Raid Breaker card back unlocked!'
              : `Clear all ${RAID_BOSS_COUNT} for an all-clear bonus: +${RAID_BOSS_ALL_CLEAR_COINS} coins, +${RAID_BOSS_ALL_CLEAR_DUST} dust and the Raid Breaker card back.`}
          </span>
        </div>
      </div>

      <div className="raidboss-layout">
        <section className="raidboss-list">
          <div className="raidboss-list__head">
            <div className="section-label">Choose Your Raid Boss</div>
            <span className="raidboss-list__legend">Reward shown = first clear</span>
          </div>
          <label className="raidboss-select-mobile">
            <span className="visually-hidden">Choose a raid boss</span>
            <select
              className="collection-select"
              value={selected.id}
              onChange={(e) => {
                setBossId(e.target.value);
                setError(null);
                playSound('click');
              }}
            >
              {RAID_BOSSES.map((raid) => {
                const raidCard = getCard(raid.cardId);
                const raidType = TYPES[raidCard.type];
                const done = isRaidBossCleared(profile, raid.id);
                return (
                  <option key={raid.id} value={raid.id}>
                    {raid.name} — {raidType.name} · {raidCard.hp} HP{done ? ' ✓' : ''}
                  </option>
                );
              })}
            </select>
          </label>
          <div className="raidboss-grid" role="listbox" aria-label="Raid bosses">
            {RAID_BOSSES.map((raid) => {
              const raidCard = getCard(raid.cardId);
              const raidType = TYPES[raidCard.type];
              const done = isRaidBossCleared(profile, raid.id);
              const active = raid.id === selected.id;
              return (
                <button
                  key={raid.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`raidboss-card raidboss-card--legendary ${active ? 'is-selected' : ''} ${done ? 'is-cleared' : ''}`}
                  onClick={() => {
                    setBossId(raid.id);
                    setError(null);
                    playSound('click');
                  }}
                  style={{ '--tc': raidType.color, '--tc2': raidType.color2 }}
                >
                  <span className="raidboss-card__portrait">
                    <Emblem name={raidCard.emblem} />
                    <Portrait id={raid.cardId} />
                  </span>
                  <span className="raidboss-card__body">
                    <b>{raid.name}</b>
                    <span>
                      {raidType.name} · {raidCard.hp} HP
                    </span>
                    <span className="raidboss-card__status">
                      {done
                        ? `Defeated ✓${getRaidBossBestTurns(profile, raid.id) ? ` · Best ${getRaidBossBestTurns(profile, raid.id)} turns` : ''}`
                        : `+${raid.rewardCoins} coins`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rush-panel raidboss-detail">
          <div className="rush-panel__label">{cleared ? 'Defeated Raid Boss' : 'Raid Boss'}</div>
          <h2 className="rush-panel__title">{selected.name}</h2>
          <p className="rush-panel__note">{selected.blurb}</p>
          <div className="mission-card__mods">
            <span
              className="rule-chip"
              style={{ borderColor: type.color, color: type.color }}
            >
              {type.name} · {card.hp} HP
            </span>
            {keywordLines.map((line) => (
              <span className="rule-chip rule-chip--danger" key={line}>
                {line}
              </span>
            ))}
            {passive && (
              <span className="rule-chip rule-chip--title" title={passive.description}>
                {passive.glyph} {passive.name} — {passive.description}
              </span>
            )}
          </div>
          <ModeDeckPicker
            profile={profile}
            deckId={selectedDeck?.id}
            onChange={setDeckId}
            onGoDecks={onGoDecks}
            label="Choose Your Raid Deck"
          />
          <div className="rush-actions raidboss-challenge-row">
            <button
              type="button"
              className="btn btn--primary btn--big"
              onClick={start}
              disabled={!selectedDeck}
            >
              {cleared ? 'Challenge Again' : `Challenge ${selected.name}`}
            </button>
          </div>
          {error && (
            <p className="arena-error" role="alert">
              {error}
            </p>
          )}
          {selected.phase && (
            <div className="raidboss-phase">
              <b>
                ◆ Phase 2 ({Math.round((selected.phase.threshold || 0.5) * 100)}% HP) ·{' '}
                {selected.phase.name}
              </b>
              <span>{selected.phase.text}</span>
            </div>
          )}
          {selected.enrage && (
            <div className="raidboss-enrage">
              <b>☠ {raidEnrageText(selected.enrage)}</b>
              <span>
                Triggers once at {Math.round((selected.enrage.hpThreshold || 0.2) * 100)}% HP or from
                turn {selected.enrage.turnLimit} — whichever comes first.
              </span>
            </div>
          )}
          <p className="rush-panel__note">
            Terrain · {terrain ? terrain.name : 'None'} · Starts with no bench · No spells
          </p>
          <ul className="raidboss-attacks">
            {card.attacks.map((atk) => (
              <li key={atk.name}>
                <b>{atk.name}</b>
                <span>
                  {atk.cost} Might · {atk.damage} dmg
                </span>
              </li>
            ))}
          </ul>
          <p className="pack-note">
            First clear reward:{' '}
            <b><CoinIcon size={11} /> {selected.rewardCoins} coins</b> ·{' '}
            <b><DustIcon size={11} /> {selected.rewardDust} dust</b> ·{' '}
            <b>+{selected.rewardXp} XP</b>. Replays pay practice XP only.
          </p>
          <p className="pack-note">
            Raid bosses hit hard and some have Taunt, Spell Shield, Thorns, Regenerate, Lifesteal,
            Enrage or Momentum. Build a deck that counters their type and mechanics — and bring
            Silence if you see Undying or a Spell Shield. Watch the 50% Phase 2 trigger and the
            Enrage timer before the fight drags too long!
          </p>
        </section>
      </div>
    </div>
  );
}
