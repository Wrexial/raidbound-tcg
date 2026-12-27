import { CoinIcon, DustIcon } from './icons.jsx';
import AudioSettings from './AudioSettings.jsx';
import { playSound } from '../audio.js';

const TABS = [
  { id: 'play', label: 'Battle' },
  { id: 'modes', label: 'Modes' },
  { id: 'decks', label: 'Decks' },
  { id: 'collection', label: 'Collection' },
  { id: 'packs', label: 'Packs' },
  { id: 'achievements', label: 'Awards' },
];

const SHORT = {
  play: 'Battle',
  modes: 'Modes',
  decks: 'Decks',
  collection: 'Cards',
  packs: 'Packs',
  achievements: 'Awards',
};

export default function TopNav({ tab, onTab, coins, dust, onRules, badges = {} }) {
  function go(id) {
    playSound('click');
    onTab(id);
  }

  return (
    <>
    <header className="nav">
      <button type="button" className="nav__brand" onClick={() => go('play')}>
        <span className="nav__logo">Raidbound</span>
        <span className="nav__tag">TCG</span>
      </button>

      <nav className="nav__tabs" aria-label="Main">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`nav__tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => go(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            {t.label}
            {badges[t.id] && (
              <span className="nav__badge" aria-label="Notification" title="Something to claim!" />
            )}
          </button>
        ))}
      </nav>

      <div className="nav__right">
        <span className="coin-chip" title="Coins — win battles to earn more">
          <CoinIcon size={15} /> {coins}
        </span>
        {dust != null && (
          <span
            className="coin-chip dust-chip"
            title="Arcane Dust — dust extra copies and craft cards in the Collection tab"
          >
            <DustIcon size={14} /> {dust}
          </span>
        )}
        <AudioSettings />
        <button
          type="button"
          className="btn btn--ghost nav__rules"
          onClick={() => {
            playSound('click');
            onRules();
          }}
        >
          How to Play
        </button>
      </div>
    </header>
    <nav className="bottom-nav" aria-label="Mobile primary navigation">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`bottom-nav__tab ${tab === t.id ? 'is-active' : ''}`}
          onClick={() => go(t.id)}
          aria-current={tab === t.id ? 'page' : undefined}
        >
          <span>{SHORT[t.id] || t.label}</span>
          {badges[t.id] && <span className="nav__badge" aria-hidden="true" />}
        </button>
      ))}
    </nav>
    </>
  );
}
