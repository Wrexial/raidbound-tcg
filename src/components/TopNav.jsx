import { CoinIcon, DustIcon } from './icons.jsx';
import SoundToggle from './SoundToggle.jsx';
import { playSound } from '../audio.js';

const TABS = [
  { id: 'play', label: 'Battle' },
  { id: 'campaign', label: 'Campaign' },
  { id: 'rush', label: 'Rush' },
  { id: 'arena', label: 'Arena' },
  { id: 'decks', label: 'Decks' },
  { id: 'collection', label: 'Collection' },
  { id: 'packs', label: 'Packs' },
  { id: 'achievements', label: 'Awards' },
];

export default function TopNav({ tab, onTab, coins, dust, onRules }) {
  function go(id) {
    playSound('click');
    onTab(id);
  }

  return (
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
        <SoundToggle />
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
  );
}
