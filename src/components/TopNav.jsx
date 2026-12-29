import { CoinIcon, DustIcon } from './icons.jsx';
import AudioSettings from './AudioSettings.jsx';
import { playSound } from '../audio.js';
import { APP_VERSION_LABEL } from '../version.js';

const TABS = [
  { id: 'play', label: 'Battle' },
  { id: 'modes', label: 'Modes' },
  { id: 'decks', label: 'Decks' },
  { id: 'collection', label: 'Collection' },
  { id: 'trade', label: 'Trade' },
  { id: 'packs', label: 'Packs' },
  { id: 'achievements', label: 'Awards' },
];

const SHORT = {
  play: 'Battle',
  modes: 'Modes',
  decks: 'Decks',
  collection: 'Cards',
  trade: 'Trade',
  packs: 'Packs',
  achievements: 'Awards',
};

function TabIcon({ id }) {
  const common = {
    width: 15,
    height: 15,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };
  switch (id) {
    case 'play':
      return (
        <svg {...common}>
          <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
          <path d="M13 19l6-6M16 16l4 4M19 21l2-2" />
          <path d="M9.5 17.5 21 6V3h-3L6.5 14.5" />
          <path d="M11 19l-6-6M8 16l-4 4M5 21l-2-2" />
        </svg>
      );
    case 'modes':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'decks':
      return (
        <svg {...common}>
          <rect x="4" y="5" width="12" height="16" rx="2" />
          <path d="M8 5V3h10a2 2 0 0 1 2 2v12h-2" />
        </svg>
      );
    case 'collection':
      return (
        <svg {...common}>
          <path d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2V5z" />
          <path d="M8 7h8M8 11h8" />
        </svg>
      );
    case 'trade':
      return (
        <svg {...common}>
          <path d="M4 8h14l-3-3M20 16H6l3 3" />
          <path d="M17 5l3 3M7 19l-3-3" />
        </svg>
      );
    case 'packs':
      return (
        <svg {...common}>
          <path d="M3 8l9-4 9 4-9 4-9-4z" />
          <path d="M3 8v8l9 4 9-4V8" />
        </svg>
      );
    case 'achievements':
      return (
        <svg {...common}>
          <path d="M8 4h8v5a4 4 0 0 1-8 0V4z" />
          <path d="M8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 21h8M10 17h4" />
        </svg>
      );
    default:
      return null;
  }
}

export default function TopNav({ tab, onTab, coins, dust, onRules, badges = {}, sync = null, activeTitle = '' }) {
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
        <span className="nav__version" title={`Raidbound TCG ${APP_VERSION_LABEL}`}>
          {APP_VERSION_LABEL}
        </span>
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
            <TabIcon id={t.id} />
            <span>{t.label}</span>
            {badges[t.id] && (
              <span className="nav__badge" aria-label="Notification" title="Something to claim!" />
            )}
          </button>
        ))}
      </nav>

      <div className="nav__right">
        {sync && (
          <button
            type="button"
            className={`sync-chip sync-chip--${sync.key}`}
            onClick={() => go('achievements')}
            title={`${sync.title} Click to open Cloud Sync settings.`}
            aria-label={`Save status: ${sync.label}. ${sync.title}`}
          >
            <span className="sync-chip__dot" aria-hidden="true" />
            <span className="sync-chip__label">{sync.label}</span>
          </button>
        )}
        {activeTitle && (
          <span className="nav__title-chip" title="Equipped title">
            🏆 {activeTitle}
          </span>
        )}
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
          <span className="nav__rules-label">How to Play</span>
          <span className="nav__rules-compact" aria-hidden="true">
            ?
          </span>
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
          <TabIcon id={t.id} />
          <span>{SHORT[t.id] || t.label}</span>
          {badges[t.id] && <span className="nav__badge" aria-hidden="true" />}
        </button>
      ))}
    </nav>
    </>
  );
}
