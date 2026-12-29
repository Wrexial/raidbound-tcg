import { useEffect, useRef, useState } from 'react';
import { CoinIcon, DustIcon } from './icons.jsx';
import AudioSettings from './AudioSettings.jsx';
import { playSound } from '../audio.js';
import { APP_VERSION_LABEL } from '../version.js';
import { NAV_SECTIONS, SECTION_BY_ITEM } from '../navigation.js';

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
    case 'battle':
      return (
        <svg {...common}>
          <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
          <path d="M13 19l6-6M16 16l4 4M19 21l2-2" />
          <path d="M9.5 17.5 21 6V3h-3L6.5 14.5" />
          <path d="M11 19l-6-6M8 16l-4 4M5 21l-2-2" />
        </svg>
      );
    case 'challenges':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'multiplayer':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 20a6 6 0 0 1 12 0" />
          <path d="M16 5a3 3 0 0 1 0 6M18 20a6 6 0 0 0-3-5.2" />
        </svg>
      );
    case 'collection':
      return (
        <svg {...common}>
          <path d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2V5z" />
          <path d="M8 7h8M8 11h8" />
        </svg>
      );
    case 'packs':
      return (
        <svg {...common}>
          <path d="M3 8l9-4 9 4-9 4-9-4z" />
          <path d="M3 8v8l9 4 9-4V8" />
        </svg>
      );
    default:
      return null;
  }
}

export default function TopNav({ tab, onTab, coins, dust, onRules, badges = {}, sync = null, activeTitle = '' }) {
  const [openSection, setOpenSection] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(null);
  const navRef = useRef(null);
  const activeSectionId = SECTION_BY_ITEM[tab] || null;

  useEffect(() => {
    setOpenSection(null);
    setMobileOpen(null);
  }, [tab]);

  useEffect(() => {
    function onPointerDown(event) {
      if (navRef.current && !navRef.current.contains(event.target)) {
        setOpenSection(null);
      }
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setOpenSection(null);
        setMobileOpen(null);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  function go(id) {
    playSound('click');
    setOpenSection(null);
    setMobileOpen(null);
    onTab(id);
  }

  function toggleSection(id) {
    playSound('click');
    setOpenSection((prev) => (prev === id ? null : id));
  }

  function sectionHasBadge(section) {
    return section.items.some((item) => badges[item.id]);
  }

  const mobileSection = mobileOpen
    ? NAV_SECTIONS.find((section) => section.id === mobileOpen)
    : null;

  return (
    <>
    <header className="nav" ref={navRef}>
      <button type="button" className="nav__brand" onClick={() => go('play')}>
        <span className="nav__logo">Raidbound</span>
        <span className="nav__tag">TCG</span>
        <span className="nav__version" title={`Raidbound TCG ${APP_VERSION_LABEL}`}>
          {APP_VERSION_LABEL}
        </span>
      </button>

      <nav className="nav__tabs" aria-label="Main">
        {NAV_SECTIONS.map((section) => {
          const isActive = activeSectionId === section.id;
          const isOpen = openSection === section.id;
          const isDirect = section.items.length === 1;
          return (
            <div
              key={section.id}
              className={`nav__section ${isActive ? 'is-active' : ''} ${isOpen && !isDirect ? 'is-open' : ''}`}
            >
              <button
                type="button"
                className={`nav__tab nav__section-btn ${isActive ? 'is-active' : ''}`}
                aria-expanded={isDirect ? undefined : isOpen}
                aria-haspopup={isDirect ? undefined : 'menu'}
                onClick={() => (isDirect ? go(section.items[0].id) : toggleSection(section.id))}
              >
                <TabIcon id={section.id} />
                <span>{section.label}</span>
                {sectionHasBadge(section) && <span className="nav__badge" aria-hidden="true" />}
                {!isDirect && <span className="nav__caret" aria-hidden="true">▾</span>}
              </button>

              {!isDirect && isOpen && (
                <div className="nav__menu" role="menu" aria-label={section.label}>
                  {section.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      className={`nav__menu-item ${tab === item.id ? 'is-active' : ''}`}
                      aria-current={tab === item.id ? 'page' : undefined}
                      onClick={() => go(item.id)}
                    >
                      <span className="nav__menu-icon" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span className="nav__menu-text">
                        <b>{item.label}</b>
                        <small>{item.blurb}</small>
                      </span>
                      {badges[item.id] && <span className="nav__badge" aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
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
      {NAV_SECTIONS.map((section) => {
        const isDirect = section.items.length === 1;
        return (
          <button
            key={section.id}
            type="button"
            className={`bottom-nav__tab ${activeSectionId === section.id ? 'is-active' : ''} ${
              mobileOpen === section.id ? 'is-open' : ''
            }`}
            aria-expanded={isDirect ? undefined : mobileOpen === section.id}
            onClick={() => {
              if (isDirect) {
                go(section.items[0].id);
                return;
              }
              playSound('click');
              setMobileOpen((prev) => (prev === section.id ? null : section.id));
            }}
          >
            <TabIcon id={section.id} />
            <span>{section.label}</span>
            {sectionHasBadge(section) && <span className="nav__badge" aria-hidden="true" />}
          </button>
        );
      })}
    </nav>
    {mobileSection && (
      <div className="mobile-menu-backdrop" onClick={() => setMobileOpen(null)}>
        <div
          className="mobile-menu"
          role="menu"
          aria-label={mobileSection.label}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mobile-menu__head">
            <span>{mobileSection.label}</span>
            <button
              type="button"
              className="mobile-menu__close"
              onClick={() => setMobileOpen(null)}
              aria-label="Close menu"
            >
              ×
            </button>
          </div>
          <div className="mobile-menu__items">
            {mobileSection.items.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className={`nav__menu-item ${tab === item.id ? 'is-active' : ''}`}
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => go(item.id)}
              >
                <span className="nav__menu-icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="nav__menu-text">
                  <b>{item.label}</b>
                  <small>{item.blurb}</small>
                </span>
                {badges[item.id] && <span className="nav__badge" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
      </div>
    )}
    </>
  );
}
