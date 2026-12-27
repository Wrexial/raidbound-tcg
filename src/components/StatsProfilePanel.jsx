import { useEffect, useRef, useState } from 'react';
import { CAMPAIGN_CHAPTERS } from '../data/campaign.js';
import { TYPE_ORDER, TYPES } from '../data/cards.js';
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
  buyCosmetic,
} from '../game/collection.js';
import { playSound } from '../audio.js';
import ReplayViewer from './ReplayViewer.jsx';
import CloudSyncPanel from './CloudSyncPanel.jsx';
import {
  LEADERBOARD_MODES,
  fetchLeaderboard,
  submitLeaderboard,
} from '../game/online.js';

const MODE_LABELS = {
  casual: 'Battle',
  arena: 'Arena',
  campaign: 'Campaign',
  rush: 'Boss Rush',
  daily: 'Daily',
  brawl: 'Tavern Brawl',
  crawl: 'Raid Crawl',
  raidBoss: 'Raid Boss',
  pvp: 'PvP Duel',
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

export default function StatsProfilePanel({ profile, setProfile, setToast, cloudSync }) {
  const fileRef = useRef(null);
  const [openHistory, setOpenHistory] = useState(null);
  const [historyMode, setHistoryMode] = useState('all');
  const [historyResult, setHistoryResult] = useState('all');
  const [historyQuery, setHistoryQuery] = useState('');
  const [showReplay, setShowReplay] = useState(false);
  const [lbMode, setLbMode] = useState('rush');
  const [lbEntries, setLbEntries] = useState([]);
  const [lbStatus, setLbStatus] = useState('idle');
  const [lbError, setLbError] = useState(null);
  const level = levelInfo(profile.xp || 0);
  const unlockedBacks = [
    ...unlockedCardBacks(level.level),
    ...CARD_BACKS.filter((cb) => (profile.bonusCardBacks || []).includes(cb.id)),
  ];
  const unlockedThemeList = [
    ...unlockedThemes(level.level),
    ...THEMES.filter((t) => (profile.bonusThemes || []).includes(t.id)),
  ];
  const stats = profile.stats || {};
  const history = [...(profile.history || [])].reverse();
  const totalGames = (stats.wins || 0) + (stats.losses || 0);
  const winRate = totalGames > 0 ? Math.round(((stats.wins || 0) / totalGames) * 100) : 0;
  const turnEntries = history.filter((h) => h.turns > 0);
  const avgTurns = turnEntries.length
    ? Math.round(
        (turnEntries.reduce((sum, h) => sum + h.turns, 0) / turnEntries.length) * 10,
      ) / 10
    : 0;

  // Win rate by deck (uses deckId when available, otherwise deck name).
  const deckMap = new Map();
  for (const entry of history) {
    const key = entry.deckId || `name:${entry.deckName || 'Unknown Deck'}`;
    const currentDeck = entry.deckId
      ? profile.decks?.find((d) => d.id === entry.deckId)
      : null;
    const name = currentDeck?.name || entry.deckName || 'Unknown Deck';
    const row = deckMap.get(key) || { name, games: 0, wins: 0, turns: 0 };
    row.games += 1;
    row.wins += entry.won ? 1 : 0;
    row.turns += entry.turns || 0;
    deckMap.set(key, row);
  }
  const deckStats = [...deckMap.values()]
    .map((row) => ({
      ...row,
      winRate: row.games ? Math.round((row.wins / row.games) * 100) : 0,
      avgTurns: row.games ? Math.round((row.turns / row.games) * 10) / 10 : 0,
    }))
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate);

  // Type matchup heatmap from history entries that recorded lead boss types.
  const matchupMap = new Map();
  for (const entry of history) {
    if (!TYPES[entry.playerType] || !TYPES[entry.opponentType]) continue;
    const key = `${entry.playerType}|${entry.opponentType}`;
    const row = matchupMap.get(key) || { games: 0, wins: 0 };
    row.games += 1;
    row.wins += entry.won ? 1 : 0;
    matchupMap.set(key, row);
  }
  const hasMatchupData = matchupMap.size > 0;

  const hq = historyQuery.trim().toLowerCase();
  const filteredHistory = history.filter((entry) => {
    if (historyMode !== 'all' && entry.mode !== historyMode) return false;
    if (historyResult === 'win' && !entry.won) return false;
    if (historyResult === 'loss' && entry.won) return false;
    if (!hq) return true;
    return `${entry.deckName || ''} ${entry.opponentName || ''}`.toLowerCase().includes(hq);
  });

  const activeLbMode = LEADERBOARD_MODES.find((m) => m.id === lbMode) || LEADERBOARD_MODES[0];
  const leaderboardName = (profile.onlineName || '').trim() || 'Raidbound Fan';
  const myLbIndex = lbEntries.findIndex(
    (entry) => String(entry.name || '').trim().toLowerCase() === leaderboardName.toLowerCase(),
  );
  const recentForm = history.slice(0, 10);
  let currentWinStreak = 0;
  for (const entry of history) {
    if (!entry.won) break;
    currentWinStreak += 1;
  }

  function handleCosmeticBuy(item) {
    try {
      const res = buyCosmetic(profile, item.id);
      setProfile(res.profile);
      setToast?.(`Unlocked ${res.item.name}!`);
      playSound('coin');
    } catch (err) {
      setToast?.(err.message || 'Could not buy that cosmetic.');
      playSound('click');
    }
  }

  async function loadLeaderboard(mode = lbMode) {
    setLbStatus('loading');
    setLbError(null);
    try {
      const entries = await fetchLeaderboard(mode);
      setLbEntries(entries);
      setLbStatus('ready');
    } catch (err) {
      setLbStatus('error');
      setLbError(
        'Cloud leaderboard is unavailable right now (static/offline preview, or deploy functions on Netlify).',
      );
    }
  }

  useEffect(() => {
    loadLeaderboard(lbMode);
  }, [lbMode]);

  async function handleSubmitScore() {
    const name = (profile.onlineName || '').trim() || 'Raidbound Fan';
    setLbStatus('loading');
    setLbError(null);
    try {
      const entries = await submitLeaderboard(lbMode, {
        name,
        score: activeLbMode.getScore(profile),
        detail: activeLbMode.getDetail(profile),
      });
      setLbEntries(entries);
      setLbStatus('ready');
      setToast(`Submitted ${activeLbMode.scoreLabel}: ${activeLbMode.getScore(profile)} as ${name}!`);
      playSound('daily');
    } catch (err) {
      setLbStatus('error');
      setLbError(
        'Could not submit to the cloud leaderboard right now (static/offline preview).',
      );
    }
  }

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
        <div className="stat-box">
          <span className="stat-box__label">Avg battle length</span>
          <span className="stat-box__value">
            {avgTurns || '—'} {avgTurns ? <small>turns</small> : null}
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Login streak</span>
          <span className="stat-box__value">
            {profile.login?.streak || 0} <small>days</small>
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">PvP record</span>
          <span className="stat-box__value">
            {stats.pvpWins || 0} <small>/ {stats.pvpLosses || 0}</small>
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">PvP best streak</span>
          <span className="stat-box__value">{stats.pvpBestStreak || 0}</span>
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
            <span className="builder-section-note">
              {filteredHistory.length} of {history.length} games
            </span>
          </div>
          <div className="recent-form">
            <span className="builder-section-note">Recent form</span>
            {recentForm.length === 0 ? (
              <span className="pack-note">No games yet</span>
            ) : (
              recentForm.map((entry, i) => (
                <span
                  key={`${entry.timestamp}-${i}`}
                  className={`form-dot ${entry.won ? 'is-win' : 'is-loss'}`}
                  title={`${MODE_LABELS[entry.mode] || entry.mode} · ${entry.won ? 'Win' : 'Loss'}${entry.turns ? ` · ${entry.turns} turns` : ''}`}
                >
                  {entry.won ? 'W' : 'L'}
                </span>
              ))
            )}
            <span className="form-streak">
              {currentWinStreak > 0 ? `🔥 ${currentWinStreak} win streak` : 'No active win streak'}
            </span>
          </div>
          {history.length > 0 && (
            <div className="history-filters">
              <select
                className="collection-select"
                value={historyMode}
                onChange={(e) => setHistoryMode(e.target.value)}
                aria-label="Filter match history by mode"
              >
                <option value="all">All modes</option>
                {Object.entries(MODE_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                className="collection-select"
                value={historyResult}
                onChange={(e) => setHistoryResult(e.target.value)}
                aria-label="Filter match history by result"
              >
                <option value="all">All results</option>
                <option value="win">Wins</option>
                <option value="loss">Losses</option>
              </select>
              <input
                type="search"
                className="collection-search"
                placeholder="Search deck or opponent…"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                aria-label="Search match history"
              />
            </div>
          )}
          {history.length === 0 ? (
            <p className="pack-note">No battles recorded yet — play a battle to start your history.</p>
          ) : filteredHistory.length === 0 ? (
            <p className="pack-note">No matches fit these filters.</p>
          ) : (
            <div className="history-list">
              {filteredHistory.slice(0, 12).map((entry, i) => (
                <div className="history-item" key={`${entry.timestamp}-${i}`}>
                  <button
                    type="button"
                    className={`history-row ${entry.won ? 'is-win' : 'is-loss'}`}
                    onClick={() => setOpenHistory(openHistory === i ? null : i)}
                    aria-expanded={openHistory === i}
                    title="Click to view match details and battle log"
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
                  </button>
                  {openHistory === i && (
                    <div className="history-detail">
                      <div className="history-detail__meta">
                        {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : 'Recorded match'}
                        {entry.playerType && entry.opponentType
                          ? ` · ${entry.playerType} vs ${entry.opponentType}`
                          : ''}
                      </div>
                      {entry.log && entry.log.length > 0 ? (
                        <div className="history-detail__log">
                          {entry.log.map((line, n) => (
                            <div key={n} className="log-entry">{line}</div>
                          ))}
                        </div>
                      ) : (
                        <p className="pack-note">No battle log recorded for this match.</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="stats-two-col">
        <section className="awards-titles">
          <div className="awards-titles__head">
            <h2>Win Rate by Deck</h2>
            <span className="builder-section-note">From recorded match history</span>
          </div>
          {deckStats.length === 0 ? (
            <p className="pack-note">Play battles to build deck win-rate stats.</p>
          ) : (
            <div className="deck-stat-list">
              {deckStats.map((row) => (
                <div className="deck-stat-row" key={row.name}>
                  <div className="deck-stat-row__head">
                    <b>{row.name}</b>
                    <span>
                      {row.wins}W / {row.games - row.wins}L · {row.winRate}% · {row.avgTurns}t avg
                    </span>
                  </div>
                  <div className="ach-progress__bar">
                    <span style={{ width: `${row.winRate}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="awards-titles">
          <div className="awards-titles__head">
            <h2>Type Matchup Heatmap</h2>
            <span className="builder-section-note">
              Your lead boss type (rows) vs enemy lead type (columns)
            </span>
          </div>
          {!hasMatchupData ? (
            <p className="pack-note">
              Play battles to record lead-type matchups — the heatmap fills in as you fight
              different enemy types.
            </p>
          ) : (
            <div className="matchup-heatmap-wrap">
              <table className="matchup-heatmap">
                <thead>
                  <tr>
                    <th aria-label="Player type vs enemy type" />
                    {TYPE_ORDER.map((t) => (
                      <th key={t} title={TYPES[t].name}>
                        {TYPES[t].name.slice(0, 3)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TYPE_ORDER.map((pt) => (
                    <tr key={pt}>
                      <th title={TYPES[pt].name}>{TYPES[pt].name.slice(0, 3)}</th>
                      {TYPE_ORDER.map((ot) => {
                        const cell = matchupMap.get(`${pt}|${ot}`);
                        const pct = cell ? Math.round((cell.wins / cell.games) * 100) : null;
                        const alpha = cell ? 0.16 + (pct / 100) * 0.55 : 0;
                        return (
                          <td
                            key={ot}
                            title={
                              cell
                                ? `${TYPES[pt].name} vs ${TYPES[ot].name}: ${cell.wins}/${cell.games} wins (${pct}%)`
                                : `${TYPES[pt].name} vs ${TYPES[ot].name}: no games`
                            }
                            style={
                              cell
                                ? {
                                    backgroundColor: `rgba(80, 200, 130, ${alpha})`,
                                    color: '#f4fff8',
                                  }
                                : undefined
                            }
                          >
                            {cell ? `${pct}` : '·'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="awards-titles">
        <div className="awards-titles__head">
          <h2>Cosmetics · Level Unlocks</h2>
          <span className="builder-section-note">
            Purely visual — level unlocks plus coin-only shop cosmetics.
          </span>
        </div>
        <div className="cosmetic-groups">
          <div>
            <div className="cosmetic-group__label">Card Backs</div>
            <div className="cosmetic-list">
              {CARD_BACKS.map((cb) => {
                const unlocked = unlockedBacks.some((x) => x.id === cb.id);
                const active = profile.cardBack === cb.id;
                const shop = !!cb.cost;
                const canBuy = shop && !unlocked && (profile.coins || 0) >= cb.cost;
                return (
                  <button
                    key={cb.id}
                    type="button"
                    className={`cosmetic-chip ${active ? 'is-active' : ''} ${
                      !unlocked && !shop ? 'is-locked' : ''
                    }`}
                    disabled={!unlocked && !canBuy}
                    onClick={() => {
                      if (!unlocked) {
                        handleCosmeticBuy(cb);
                        return;
                      }
                      setProfile((prev) => setCardBack(prev, cb.id));
                      playSound('click');
                    }}
                    title={
                      unlocked
                        ? cb.description
                        : shop
                          ? `${cb.description} Buy for ${cb.cost} coins.`
                          : cb.minLevel >= 999
                            ? cb.description
                            : `Unlocks at Level ${cb.minLevel}`
                    }
                  >
                    <span className={`cosmetic-swatch cosmetic-swatch--${cb.id}`} />
                    {cb.name}
                    {!unlocked
                      ? shop
                        ? ` · ${cb.cost} coins${canBuy ? '' : ' (need more)'}`
                        : cb.minLevel >= 999
                          ? ' · Locked'
                          : ` · Lv ${cb.minLevel}`
                      : active
                        ? ' ✓'
                        : ''}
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
                const shop = !!th.cost;
                const canBuy = shop && !unlocked && (profile.coins || 0) >= th.cost;
                return (
                  <button
                    key={th.id}
                    type="button"
                    className={`cosmetic-chip ${active ? 'is-active' : ''} ${
                      !unlocked && !shop ? 'is-locked' : ''
                    }`}
                    disabled={!unlocked && !canBuy}
                    onClick={() => {
                      if (!unlocked) {
                        handleCosmeticBuy(th);
                        return;
                      }
                      setProfile((prev) => setTheme(prev, th.id));
                      playSound('click');
                    }}
                    title={
                      unlocked
                        ? th.name
                        : shop
                          ? `${th.description} Buy for ${th.cost} coins.`
                          : `Unlocks at Level ${th.minLevel}`
                    }
                  >
                    <span className={`cosmetic-swatch cosmetic-swatch--theme-${th.id}`} />
                    {th.name}
                    {!unlocked
                      ? shop
                        ? ` · ${th.cost} coins${canBuy ? '' : ' (need more)'}`
                        : ` · Lv ${th.minLevel}`
                      : active
                        ? ' ✓'
                        : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <CloudSyncPanel sync={cloudSync} />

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
        {profile.lastReplay && (
          <div className="save-actions">
            <button type="button" className="btn" onClick={() => setShowReplay(true)}>
              🎬 Watch Last Replay
            </button>
          </div>
        )}
      </section>

      <section className="awards-titles cloud-leaderboard">
        <div className="awards-titles__head">
          <h2>Cloud Leaderboard</h2>
          <span className="builder-section-note">
            Optional online rankings via Netlify Blobs — local stats always work offline.
            {myLbIndex >= 0 ? ` · Your rank: #${myLbIndex + 1}` : ''}
          </span>
        </div>
        <div className="cloud-lb-controls">
          <div className="cloud-lb-modes">
            {LEADERBOARD_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`btn ${lbMode === m.id ? 'btn--active' : ''}`}
                onClick={() => setLbMode(m.id)}
              >
                {m.name}
              </button>
            ))}
          </div>
          <label className="cloud-lb-name">
            <span>Display name</span>
            <input
              type="text"
              maxLength={20}
              value={profile.onlineName || ''}
              placeholder="Raidbound Fan"
              onChange={(e) =>
                setProfile((prev) => ({ ...prev, onlineName: e.target.value.slice(0, 20) }))
              }
              aria-label="Leaderboard display name"
            />
          </label>
          <div className="cloud-lb-actions">
            <button type="button" className="btn" onClick={() => loadLeaderboard(lbMode)}>
              ↻ Refresh
            </button>
            <button type="button" className="btn btn--primary" onClick={handleSubmitScore}>
              Submit {activeLbMode.name} — {activeLbMode.scoreLabel}:{' '}
              {activeLbMode.getScore(profile)}
            </button>
          </div>
        </div>
        {lbError ? (
          <p className="pack-note cloud-lb-error">{lbError}</p>
        ) : lbStatus === 'loading' && lbEntries.length === 0 ? (
          <p className="pack-note">Loading leaderboard…</p>
        ) : lbEntries.length === 0 ? (
          <p className="pack-note">No scores submitted yet — be the first!</p>
        ) : (
          <div className="cloud-lb-table" role="table" aria-label={`${activeLbMode.name} leaderboard`}>
            <div className="cloud-lb-row cloud-lb-row--head" role="row">
              <span>#</span>
              <span>Name</span>
              <span>{activeLbMode.scoreLabel}</span>
              <span>Detail</span>
            </div>
            {lbEntries.slice(0, 15).map((entry, i) => {
              const isYou =
                String(entry.name || '').trim().toLowerCase() === leaderboardName.toLowerCase();
              return (
                <div
                  className={`cloud-lb-row ${isYou ? 'is-you' : ''}`}
                  role="row"
                  key={`${entry.ts}-${i}`}
                >
                  <span>{i + 1}</span>
                  <span>
                    {entry.name}
                    {isYou ? ' (you)' : ''}
                  </span>
                  <b>{entry.score}</b>
                  <span>{entry.detail || '—'}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="awards-titles">
        <div className="awards-titles__head">
          <h2>Display &amp; Accessibility</h2>
          <span className="builder-section-note">Saved on this device</span>
        </div>
        <div className="save-actions">
          <button
            type="button"
            className={`btn ${profile.settings?.highContrast ? 'btn--active' : ''}`}
            onClick={() => {
              setProfile((prev) => ({
                ...prev,
                settings: {
                  ...(prev.settings || {}),
                  highContrast: !prev.settings?.highContrast,
                },
              }));
              playSound('click');
            }}
            aria-pressed={!!profile.settings?.highContrast}
          >
            ◐ High Contrast: {profile.settings?.highContrast ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            className={`btn ${profile.settings?.largeText ? 'btn--active' : ''}`}
            onClick={() => {
              setProfile((prev) => ({
                ...prev,
                settings: {
                  ...(prev.settings || {}),
                  largeText: !prev.settings?.largeText,
                },
              }));
              playSound('click');
            }}
            aria-pressed={!!profile.settings?.largeText}
          >
            A+ Larger Text: {profile.settings?.largeText ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            className={`btn ${profile.settings?.reducedMotion ? 'btn--active' : ''}`}
            onClick={() => {
              setProfile((prev) => ({
                ...prev,
                settings: {
                  ...(prev.settings || {}),
                  reducedMotion: !prev.settings?.reducedMotion,
                },
              }));
              playSound('click');
            }}
            aria-pressed={!!profile.settings?.reducedMotion}
            title="Reduce animations and motion effects across the game"
          >
            ◌ Reduced Motion: {profile.settings?.reducedMotion ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            className={`btn ${profile.settings?.foilEffects !== false ? 'btn--active' : ''}`}
            onClick={() => {
              setProfile((prev) => ({
                ...prev,
                settings: {
                  ...(prev.settings || {}),
                  foilEffects: !(prev.settings?.foilEffects !== false),
                },
              }));
              playSound('click');
            }}
            aria-pressed={profile.settings?.foilEffects !== false}
            title="Toggle animated legendary foil effects"
          >
            ✦ Legendary Foils: {profile.settings?.foilEffects !== false ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            className={`btn ${profile.settings?.duplicateProtection !== false ? 'btn--active' : ''}`}
            onClick={() => {
              setProfile((prev) => ({
                ...prev,
                settings: {
                  ...(prev.settings || {}),
                  duplicateProtection: !(prev.settings?.duplicateProtection !== false),
                },
              }));
              playSound('click');
            }}
            aria-pressed={profile.settings?.duplicateProtection !== false}
          >
            ♻ Duplicate Protection: {profile.settings?.duplicateProtection !== false ? 'On' : 'Off'}
          </button>
        </div>
      </section>

      {showReplay && profile.lastReplay && (
        <ReplayViewer replay={profile.lastReplay} onClose={() => setShowReplay(false)} />
      )}
    </div>
  );
}
