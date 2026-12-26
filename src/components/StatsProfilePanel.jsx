import { useRef } from 'react';
import { CAMPAIGN_CHAPTERS } from '../data/campaign.js';
import {
  CARD_BACKS,
  THEMES,
  unlockedCardBacks,
  unlockedThemes,
} from '../data/cosmetics.js';
import { getCampaignProgress } from '../game/campaign.js';
import { levelInfo } from '../game/level.js';
import {
  normalizeProfile,
  setCardBack,
  setTheme,
} from '../game/collection.js';
import { playSound } from '../audio.js';

const MODE_LABELS = {
  casual: 'Battle',
  arena: 'Arena',
  campaign: 'Campaign',
  rush: 'Boss Rush',
  daily: 'Daily',
};

function exportSave(profile) {
  try {
    const blob = new Blob([JSON.stringify(profile, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `raidbound-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export default function StatsProfilePanel({ profile, setProfile, setToast }) {
  const fileRef = useRef(null);
  const level = levelInfo(profile.xp || 0);
  const unlockedBacks = unlockedCardBacks(level.level);
  const unlockedThemeList = unlockedThemes(level.level);
  const stats = profile.stats || {};
  const history = [...(profile.history || [])].reverse();
  const totalGames = (stats.wins || 0) + (stats.losses || 0);
  const winRate = totalGames > 0 ? Math.round(((stats.wins || 0) / totalGames) * 100) : 0;

  function handleExport() {
    if (exportSave(profile)) {
      setToast('Save exported as JSON.');
      playSound('coin');
    } else {
      setToast('Could not export save data.');
    }
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result || ''));
        const normalized = normalizeProfile(raw);
        if (!raw || typeof raw !== 'object' || normalized.version !== 5) {
          throw new Error('Not a valid Raidbound save file.');
        }
        if (typeof window !== 'undefined' && !window.confirm('Importing replaces your current save. Continue?')) {
          return;
        }
        setProfile(normalized);
        setToast('Save imported successfully!');
        playSound('daily');
      } catch (err) {
        setToast(err.message || 'Could not import that save file.');
        playSound('click');
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="stats-profile">
      <section className="profile-level-card">
        <div className="profile-level-card__head">
          <div>
            <div className="section-label">Account</div>
            <h2>Level {level.level}</h2>
          </div>
          <div className="profile-level-card__xp">
            {level.maxLevel ? (
              <b>Max level!</b>
            ) : (
              <>
                <b>{level.levelXp}</b> / {level.nextLevelXp} XP to Level {level.level + 1}
              </>
            )}
          </div>
        </div>
        <div className="ach-progress__bar profile-xp-bar">
          <span style={{ width: `${Math.round(level.progress * 100)}%` }} />
        </div>
        <p className="pack-note">
          Total XP: <b>{level.xp}</b> · Earn XP from battles, packs, crafting, Campaign, Boss Rush
          and Daily Challenges.
        </p>
      </section>

      <section className="stats-grid">
        <div className="stat-box">
          <span className="stat-box__label">Battles</span>
          <span className="stat-box__value">{totalGames}</span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Win rate</span>
          <span className="stat-box__value">{winRate}%</span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Wins / Losses</span>
          <span className="stat-box__value">
            {stats.wins || 0} <small>/ {stats.losses || 0}</small>
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Best single hit</span>
          <span className="stat-box__value">{stats.bestHit || 0}</span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Packs opened</span>
          <span className="stat-box__value">{stats.packsOpened || 0}</span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Arena championships</span>
          <span className="stat-box__value">{stats.arenaChampions || 0}</span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Rush best streak</span>
          <span className="stat-box__value">{stats.rushBest || 0}</span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Daily clears</span>
          <span className="stat-box__value">{stats.dailyClears || 0}</span>
        </div>
      </section>

      <div className="stats-two-col">
        <section className="awards-titles">
          <div className="awards-titles__head">
            <h2>Campaign Progress</h2>
            <span className="builder-section-note">4 missions per chapter</span>
          </div>
          <div className="stats-bars">
            {CAMPAIGN_CHAPTERS.map((ch) => {
              const p = getCampaignProgress(profile, ch.id);
              const pct = Math.round((p.clearedCount / p.total) * 100);
              return (
                <div className="stats-bar-row" key={ch.id}>
                  <span className="stats-bar-row__name">{ch.short}</span>
                  <div className="ach-progress__bar">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <span className="stats-bar-row__value">
                    {p.clearedCount}/{p.total}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="awards-titles">
          <div className="awards-titles__head">
            <h2>Match History</h2>
            <span className="builder-section-note">Last {Math.min(history.length, 25)} games</span>
          </div>
          {history.length === 0 ? (
            <p className="pack-note">No battles recorded yet — play a battle to start your history.</p>
          ) : (
            <div className="history-list">
              {history.slice(0, 12).map((entry, i) => (
                <div
                  key={`${entry.timestamp}-${i}`}
                  className={`history-row ${entry.won ? 'is-win' : 'is-loss'}`}
                >
                  <span className="history-row__mode">{MODE_LABELS[entry.mode] || entry.mode}</span>
                  <span className="history-row__deck">
                    {entry.deckName || 'Deck'}
                    {entry.opponentName ? ` vs ${entry.opponentName}` : ''}
                  </span>
                  <span className="history-row__result">{entry.won ? 'Win' : 'Loss'}</span>
                  <span className="history-row__meta">
                    {entry.turns}t{entry.maxHit ? ` · ${entry.maxHit} hit` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="awards-titles">
        <div className="awards-titles__head">
          <h2>Cosmetics · Level Unlocks</h2>
          <span className="builder-section-note">
            Purely visual — unlocked automatically as you level up.
          </span>
        </div>
        <div className="cosmetic-groups">
          <div>
            <div className="cosmetic-group__label">Card Backs</div>
            <div className="cosmetic-list">
              {CARD_BACKS.map((cb) => {
                const unlocked = unlockedBacks.some((x) => x.id === cb.id);
                const active = profile.cardBack === cb.id;
                return (
                  <button
                    key={cb.id}
                    type="button"
                    className={`cosmetic-chip ${active ? 'is-active' : ''} ${
                      !unlocked ? 'is-locked' : ''
                    }`}
                    disabled={!unlocked}
                    onClick={() => {
                      setProfile((prev) => setCardBack(prev, cb.id));
                      playSound('click');
                    }}
                    title={unlocked ? cb.description : `Unlocks at Level ${cb.minLevel}`}
                  >
                    <span className={`cosmetic-swatch cosmetic-swatch--${cb.id}`} />
                    {cb.name}
                    {!unlocked ? ` · Lv ${cb.minLevel}` : active ? ' ✓' : ''}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <div className="cosmetic-group__label">Menu Themes</div>
            <div className="cosmetic-list">
              {THEMES.map((th) => {
                const unlocked = unlockedThemeList.some((x) => x.id === th.id);
                const active = (profile.theme || 'default') === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    className={`cosmetic-chip ${active ? 'is-active' : ''} ${
                      !unlocked ? 'is-locked' : ''
                    }`}
                    disabled={!unlocked}
                    onClick={() => {
                      setProfile((prev) => setTheme(prev, th.id));
                      playSound('click');
                    }}
                    title={unlocked ? th.name : `Unlocks at Level ${th.minLevel}`}
                  >
                    <span className={`cosmetic-swatch cosmetic-swatch--theme-${th.id}`} />
                    {th.name}
                    {!unlocked ? ` · Lv ${th.minLevel}` : active ? ' ✓' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="awards-titles save-panel">
        <div className="awards-titles__head">
          <h2>Save Data</h2>
          <span className="builder-section-note">
            Everything is stored locally in this browser. Back it up or move devices.
          </span>
        </div>
        <div className="save-actions">
          <button type="button" className="btn btn--primary" onClick={handleExport}>
            ⬇ Export Save
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => fileRef.current?.click()}
          >
            ⬆ Import Save
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={handleImportFile}
          />
        </div>
        <p className="pack-note">
          Export downloads a JSON backup of your profile. Import replaces your current save with
          the backup file (it is validated and migrated automatically).
        </p>
      </section>
    </div>
  );
}
