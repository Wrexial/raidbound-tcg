import { CoinIcon } from './icons.jsx';

const TABS = [
  { id: 'play', label: 'Battle' },
  { id: 'decks', label: 'Decks' },
  { id: 'packs', label: 'Packs' },
];

export default function TopNav({ tab, onTab, coins, onRules }) {
  return (
    <header className="nav">
      <button type="button" className="nav__brand" onClick={() => onTab('play')}>
        <span className="nav__logo">Raidbound</span>
        <span className="nav__tag">TCG</span>
      </button>

      <nav className="nav__tabs" aria-label="Main">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`nav__tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => onTab(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="nav__right">
        <span className="coin-chip" title="Coins — win battles to earn more">
          <CoinIcon size={15} /> {coins}
        </span>
        <button type="button" className="btn btn--ghost nav__rules" onClick={onRules}>
          How to Play
        </button>
      </div>
    </header>
  );
}
