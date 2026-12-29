import { useState } from 'react';
import { DECKS } from '../data/decks.js';
import { TERRAIN_LIST, getCard } from '../data/cards.js';
import { LEADERS, getLeader } from '../data/leaders.js';
import { AI_DIFFICULTIES, normalizeAiDifficulty } from '../game/ai.js';
import {
  deckToBattleDeck,
  presetToBattleDeck,
  getValidDecks,
} from '../game/collection.js';
import ModeDeckPicker from './ModeDeckPicker.jsx';
import { playSound } from '../audio.js';

function NumberSlider({ label, value, min, max, step = 5, onChange }) {
  return (
    <label className="sandbox-slider">
      <span>
        {label} <b>{value}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export default function SandboxScreen({ profile, onStartSandbox, onGoDecks }) {
  const [deckId, setDeckId] = useState(profile.activeDeckId || null);
  const [aiPresetId, setAiPresetId] = useState(DECKS[1]?.id || DECKS[0].id);
  const [playerLeader, setPlayerLeader] = useState('');
  const [aiLeader, setAiLeader] = useState('');
  const [playerTerrain, setPlayerTerrain] = useState('');
  const [aiTerrain, setAiTerrain] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState(
    () => profile.settings?.aiDifficulty || 'normal',
  );
  const [rules, setRules] = useState({
    playerHpBonus: 0,
    aiHpBonus: 0,
    playerAttackBonus: 0,
    aiAttackBonus: 0,
    playerStartMight: 0,
    aiStartMight: 0,
  });

  const validDecks = getValidDecks(profile);
  const p1Deck =
    validDecks.find((d) => d.id === deckId) ||
    validDecks.find((d) => d.id === profile.activeDeckId) ||
    validDecks[0] ||
    null;
  const aiPreset = DECKS.find((d) => d.id === aiPresetId) || DECKS[0];
  const pDeck = p1Deck ? deckToBattleDeck(p1Deck) : null;
  const aDeck = presetToBattleDeck(aiPreset);
  const effectivePLeader = playerLeader || pDeck?.leaderId || 'ragnaros';
  const effectiveALeader = aiLeader || aDeck.leaderId || 'ragnaros';

  function setRule(key, value) {
    setRules((r) => ({ ...r, [key]: value }));
  }

  function resetAll() {
    setRules({
      playerHpBonus: 0,
      aiHpBonus: 0,
      playerAttackBonus: 0,
      aiAttackBonus: 0,
      playerStartMight: 0,
      aiStartMight: 0,
    });
    setPlayerLeader('');
    setAiLeader('');
    setPlayerTerrain('');
    setAiTerrain('');
    playSound('click');
  }

  function start() {
    if (!p1Deck) return;
    playSound('click');
    onStartSandbox({
      playerDeck: {
        ...pDeck,
        leaderId: effectivePLeader,
        terrain: playerTerrain || pDeck.terrain || null,
      },
      aiDeck: {
        ...aDeck,
        leaderId: effectiveALeader,
        terrain: aiTerrain || aDeck.terrain || null,
      },
      aiDifficulty: normalizeAiDifficulty(aiDifficulty),
      rules,
    });
  }

  return (
    <div className="menu sandbox-screen">
      <header className="page-head">
        <div className="section-label">Sandbox · Custom Game Lab</div>
        <h1 className="page-title">Build Your Own Battle</h1>
        <p className="page-sub">
          Pick both decks, leaders and terrains, dial in stat modifiers for either side, and choose
          the AI difficulty. No rewards — just a testing ground to experiment with rules and decks.
        </p>
      </header>

      <div className="sandbox-grid">
        <section className="rush-panel sandbox-matchup">
          <div className="rush-panel__label">Matchup</div>
          <h2 className="rush-panel__title">Decks, Leaders &amp; Terrain</h2>
          <ModeDeckPicker
            profile={profile}
            deckId={p1Deck?.id}
            onChange={setDeckId}
            onGoDecks={onGoDecks}
            label="Your Deck"
          />
          <div className="sandbox-field-grid">
            <label className="sandbox-field">
              <span>Your Raid Leader</span>
              <select
                className="collection-select"
                value={playerLeader}
                onChange={(e) => setPlayerLeader(e.target.value)}
              >
                <option value="">Deck leader ({getLeader(effectivePLeader).name})</option>
                {LEADERS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} — {l.power.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="sandbox-field">
              <span>Your Terrain</span>
              <select
                className="collection-select"
                value={playerTerrain}
                onChange={(e) => setPlayerTerrain(e.target.value)}
              >
                <option value="">
                  Deck terrain ({pDeck?.terrain ? getCard(pDeck.terrain).name : 'None'})
                </option>
                {TERRAIN_LIST.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="sandbox-field-grid">
            <label className="sandbox-field">
              <span>Enemy Deck (Preset)</span>
              <select
                className="collection-select"
                value={aiPreset.id}
                onChange={(e) => setAiPresetId(e.target.value)}
              >
                {DECKS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="sandbox-field">
              <span>Enemy Raid Leader</span>
              <select
                className="collection-select"
                value={aiLeader}
                onChange={(e) => setAiLeader(e.target.value)}
              >
                <option value="">Deck leader ({getLeader(effectiveALeader).name})</option>
                {LEADERS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} — {l.power.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="sandbox-field">
              <span>Enemy Terrain</span>
              <select
                className="collection-select"
                value={aiTerrain}
                onChange={(e) => setAiTerrain(e.target.value)}
              >
                <option value="">
                  Deck terrain ({aDeck.terrain ? getCard(aDeck.terrain).name : 'None'})
                </option>
                {TERRAIN_LIST.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="sandbox-enemy-summary">
            Preset contains <b>{aDeck.bosses.length} bosses</b> · <b>{aDeck.spells.length} spells</b>{' '}
            · Terrain: <b>{aDeck.terrain ? getCard(aDeck.terrain).name : 'None'}</b>
          </p>
        </section>

        <section className="rush-panel sandbox-rules">
          <div className="rush-panel__label">Rules Lab</div>
          <h2 className="rush-panel__title">Stat Modifiers</h2>
          <div className="sandbox-sliders">
            <NumberSlider label="Your bosses HP" value={rules.playerHpBonus} min={0} max={60} onChange={(v) => setRule('playerHpBonus', v)} />
            <NumberSlider label="Enemy bosses HP" value={rules.aiHpBonus} min={0} max={60} onChange={(v) => setRule('aiHpBonus', v)} />
            <NumberSlider label="Your attack bonus" value={rules.playerAttackBonus} min={0} max={30} onChange={(v) => setRule('playerAttackBonus', v)} />
            <NumberSlider label="Enemy attack bonus" value={rules.aiAttackBonus} min={0} max={30} onChange={(v) => setRule('aiAttackBonus', v)} />
            <NumberSlider label="Your starting Might" value={rules.playerStartMight} min={0} max={3} step={1} onChange={(v) => setRule('playerStartMight', v)} />
            <NumberSlider label="Enemy starting Might" value={rules.aiStartMight} min={0} max={3} step={1} onChange={(v) => setRule('aiStartMight', v)} />
          </div>
          <div className="sandbox-field sandbox-field--difficulty">
            <span>AI Difficulty</span>
            <div className="difficulty-toggle">
              {AI_DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`btn ${aiDifficulty === d.id ? 'btn--active' : ''}`}
                  onClick={() => setAiDifficulty(d.id)}
                >
                  {d.name}
                </button>
              ))}
            </div>
          </div>
          <div className="sandbox-actions">
            <button type="button" className="btn btn--primary btn--big" onClick={start} disabled={!p1Deck}>
              ⚔ Start Sandbox Battle
            </button>
            <button type="button" className="btn" onClick={resetAll}>
              Reset Modifiers
            </button>
          </div>
          <p className="pack-note">
            Sandbox battles don't grant coins, dust or quest progress. Both sides use the chosen
            deck leaders/terrains and stat bonuses stacked on top.
          </p>
        </section>
      </div>
    </div>
  );
}
