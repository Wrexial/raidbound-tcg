import { useEffect, useState } from 'react';
import {
  getAchievementsState,
  claimAchievement,
  claimAllReadyAchievements,
  getUnlockedTitles,
  equipTitle,
} from '../game/achievements.js';
import { getCampaignTotals } from '../game/campaign.js';
import { CoinIcon, DustIcon } from './icons.jsx';
import { playSound } from '../audio.js';
import StatsProfilePanel from './StatsProfilePanel.jsx';

function rewardParts(achievement) {
  const parts = [];
  if (achievement.coins) parts.push(`+${achievement.coins} coins`);
  if (achievement.dust) parts.push(`+${achievement.dust} dust`);
  if (achievement.title) parts.push(`Title: ${achievement.title}`);
  return parts;
}

export default function AchievementsScreen({ profile, setProfile, cloudSync }) {
  const [toast, setToast] = useState(null);
  const [section, setSection] = useState('achievements');
  const [achFilter, setAchFilter] = useState(() =>
    getAchievementsState(profile).some((a) => a.complete && !a.claimed) ? 'ready' : 'all',
  );
  const [achCategory, setAchCategory] = useState('all');
  const [achQuery, setAchQuery] = useState('');

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  const achievements = getAchievementsState(profile);
  const unlockedTitles = getUnlockedTitles(profile);
  const activeTitle = profile.activeTitle || '';
  const completed = achievements.filter((a) => a.complete).length;
  const claimed = achievements.filter((a) => a.claimed).length;
  const campaignTotals = getCampaignTotals(profile);
  const aq = achQuery.trim().toLowerCase();
  const CATEGORY_BY_METRIC = {
    packsOpened: 'collection',
    uniqueCards: 'collection',
    legendaryBosses: 'collection',
    spellsOwned: 'collection',
    terrainsOwned: 'collection',
    crafted: 'collection',
    dusted: 'collection',
    pvpWins: 'multiplayer',
    pvpBestStreak: 'multiplayer',
    tradesCompleted: 'multiplayer',
  };
  const categoryOf = (achievement) => CATEGORY_BY_METRIC[achievement.metric] || 'combat';
  const filteredAchievements = achievements
    .filter((a) => {
      if (achFilter === 'ready' && !(a.complete && !a.claimed)) return false;
      if (achFilter === 'progress' && a.complete) return false;
      if (achFilter === 'claimed' && !a.claimed) return false;
      if (achCategory !== 'all' && categoryOf(a) !== achCategory) return false;
      if (!aq) return true;
      return `${a.name} ${a.desc} ${a.title || ''}`.toLowerCase().includes(aq);
    })
    .sort((a, b) => {
      const readyDiff = Number(b.complete && !b.claimed) - Number(a.complete && !a.claimed);
      return readyDiff !== 0 ? readyDiff : a.name.localeCompare(b.name);
    });
  const readyAchievements = achievements.filter((a) => a.complete && !a.claimed);

  function handleClaim(achievement) {
    try {
      const res = claimAchievement(profile, achievement.id);
      setProfile(res.profile);
      if (achFilter === 'ready' && readyAchievements.length <= 1) setAchFilter('all');
      playSound('coin');
      const bits = rewardParts(res.reward);
      setToast(`${achievement.name} claimed! ${bits.join(' · ')}`);
    } catch (err) {
      setToast(err.message);
    }
  }

  function handleClaimAll() {
    if (readyAchievements.length === 0) return;
    const res = claimAllReadyAchievements(profile);
    if (!res.claimed.length) return;
    setProfile(res.profile);
    if (achFilter === 'ready') setAchFilter('all');
    playSound('coin');
    setToast(
      `Claimed ${res.claimed.length} achievement${res.claimed.length === 1 ? '' : 's'}! +${res.reward.coins} coins${res.reward.dust ? ` · +${res.reward.dust} dust` : ''}`,
    );
  }

  function handleEquip(title) {
    try {
      setProfile(equipTitle(profile, title));
      playSound('click');
    } catch (err) {
      setToast(err.message);
    }
  }

  const stats = [
    { label: 'Battles won', value: profile.stats.wins || 0 },
    { label: 'Packs opened', value: profile.stats.packsOpened || 0 },
    {
      label: 'Unique cards',
      value: Object.keys(profile.collection || {}).filter(
        (id) => (profile.collection[id] || 0) > 0,
      ).length,
    },
    { label: 'Campaign cleared', value: campaignTotals.missionsCleared },
    { label: 'Best Rush streak', value: profile.stats.rushBest || 0 },
    { label: 'Arena titles', value: profile.stats.arenaChampions || 0 },
  ];

  return (
    <div className="menu awards-screen">
      <header className="page-head">
        <div className="section-label">Awards</div>
        <h1 className="page-title">Awards & Profile</h1>
        <p className="page-sub">
          Complete long-term goals across battles, packs, crafting and the special modes. Claim
          coins, Arcane Dust and cosmetic titles to show off on the Battle screen.
        </p>
        <div className="reward-strip">
          <span className="reward-chip">
            {completed} / {achievements.length} unlocked
          </span>
          <span className="reward-chip">
            {claimed} / {achievements.length} claimed
          </span>
          {activeTitle && (
            <span className="reward-chip reward-chip--title">
              🏆 {activeTitle}
            </span>
          )}
        </div>
      </header>

      <nav className="profile-tabs" aria-label="Awards sections">
        <button
          type="button"
          className={`profile-tab ${section === 'achievements' ? 'is-active' : ''}`}
          onClick={() => {
            setSection('achievements');
            playSound('click');
          }}
        >
          🏆 Achievements
        </button>
        <button
          type="button"
          className={`profile-tab ${section === 'stats' ? 'is-active' : ''}`}
          onClick={() => {
            setSection('stats');
            playSound('click');
          }}
        >
          📊 Stats, Cosmetics & Save
        </button>
      </nav>

      {section === 'stats' ? (
        <StatsProfilePanel
          profile={profile}
          setProfile={setProfile}
          setToast={setToast}
          cloudSync={cloudSync}
        />
      ) : (
      <>
      <div className="awards-stats">
        {stats.map((s) => (
          <div className="stat-box" key={s.label}>
            <span className="stat-box__label">{s.label}</span>
            <span className="stat-box__value">{s.value}</span>
          </div>
        ))}
      </div>

      <section className={`awards-titles ${unlockedTitles.length === 0 ? 'awards-titles--empty' : ''}`}>
        <div className="awards-titles__head">
          <h2>Equipped Title</h2>
          {unlockedTitles.length > 0 && (
            <span className="builder-section-note">Cosmetic — earned from achievements.</span>
          )}
        </div>
        <div className="awards-title-list">
          {unlockedTitles.length === 0 ? (
            <span className="awards-empty-note">
              No titles yet — unlock an achievement with a title reward to equip one here.
            </span>
          ) : (
            <>
              <button
                type="button"
                className={`title-chip ${!activeTitle ? 'is-active' : ''}`}
                onClick={() => handleEquip('')}
              >
                No title
              </button>
              {unlockedTitles.map((title) => (
                <button
                  key={title}
                  type="button"
                  className={`title-chip ${activeTitle === title ? 'is-active' : ''}`}
                  onClick={() => handleEquip(title === activeTitle ? '' : title)}
                >
                  🏆 {title}
                </button>
              ))}
            </>
          )}
        </div>
      </section>

      <div className="ach-toolbar">
        <div className="filter-chips" role="group" aria-label="Filter achievements">
          {[
            ['all', `All (${achievements.length})`],
            ['ready', `Ready (${readyAchievements.length})`],
            ['progress', `In progress (${achievements.filter((a) => !a.complete).length})`],
            ['claimed', `Claimed (${claimed})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`filter-chip ${achFilter === id ? 'is-active' : ''}`}
              onClick={() => setAchFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="collection-search"
          placeholder="Search achievements…"
          value={achQuery}
          onChange={(e) => setAchQuery(e.target.value)}
          aria-label="Search achievements"
        />
        <select
          className="collection-select"
          value={achCategory}
          onChange={(e) => setAchCategory(e.target.value)}
          aria-label="Filter achievements by category"
        >
          <option value="all">All categories</option>
          <option value="combat">Combat &amp; modes</option>
          <option value="collection">Collection</option>
          <option value="multiplayer">PvP &amp; trading</option>
        </select>
        <button
          type="button"
          className="btn btn--primary"
          onClick={handleClaimAll}
          disabled={readyAchievements.length === 0}
          title="Claim every completed achievement reward"
        >
          Claim All Ready ({readyAchievements.length})
        </button>
      </div>

      {filteredAchievements.length === 0 ? (
        <p className="collection-empty">No achievements match these filters.</p>
      ) : (
      <section className="ach-grid">
        {filteredAchievements.map((achievement) => {
          const pct = Math.min(100, (achievement.value / achievement.goal) * 100);
          const rewards = rewardParts(achievement);
          return (
            <article
              key={achievement.id}
              className={`ach-card ${achievement.complete ? 'is-complete' : ''} ${
                achievement.claimed ? 'is-claimed' : ''
              }`}
            >
              <div className="ach-card__head">
                <h3 className="ach-card__name">{achievement.name}</h3>
                {(!achievement.complete || achievement.claimed) && (
                  <span
                    className={`ach-card__status ${
                      achievement.claimed ? 'is-claimed' : ''
                    }`}
                  >
                    {achievement.claimed ? 'Claimed ✓' : 'In progress'}
                  </span>
                )}
              </div>
              <p className="ach-card__desc">{achievement.desc}</p>
              <div className="ach-progress">
                <div className="ach-progress__bar" aria-hidden="true">
                  <span style={{ width: `${pct}%` }} />
                </div>
                <span className="ach-progress__label">
                  {achievement.value} / {achievement.goal}
                </span>
              </div>
              <div className="ach-card__foot">
                <div className="ach-rewards">
                  {achievement.coins ? (
                    <span className="reward-chip">
                      <CoinIcon size={11} /> +{achievement.coins}
                    </span>
                  ) : null}
                  {achievement.dust ? (
                    <span className="reward-chip">
                      <DustIcon size={11} /> +{achievement.dust}
                    </span>
                  ) : null}
                  {achievement.title ? (
                    <span className="reward-chip reward-chip--title">
                      🏆 {achievement.title}
                    </span>
                  ) : null}
                </div>
                {achievement.claimed ? (
                  <span className="ach-claimed-note">
                    {achievement.title && activeTitle !== achievement.title
                      ? 'Unlocked title above'
                      : 'Reward claimed'}
                  </span>
                ) : achievement.complete ? (
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => handleClaim(achievement)}
                  >
                    Claim Reward
                  </button>
                ) : (
                  <span className="ach-pending-note">Keep playing to unlock</span>
                )}
              </div>
              {rewards.length > 0 && achievement.claimed && (
                <p className="ach-card__note">{rewards.join(' · ')}</p>
              )}
            </article>
          );
        })}
      </section>
      )}
      </>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
