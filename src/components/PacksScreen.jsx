import { useEffect, useState } from 'react';
import { BOSS_LIST, SPELL_LIST, CARDS, RARITIES, getCard } from '../data/cards.js';
import {
  MAX_COPIES,
  PACK_COST,
  WIN_REWARD,
  LOSS_REWARD,
  LEGENDARY_PITY,
  openPack,
} from '../game/collection.js';
import { HandCard } from './CardView.jsx';
import { Emblem, CoinIcon } from './icons.jsx';

const TOTAL_CARDS = BOSS_LIST.length + SPELL_LIST.length;

export default function PacksScreen({ profile, setProfile, onGoPlay }) {
  const [reveal, setReveal] = useState(null);
  const [revealKey, setRevealKey] = useState(0);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  const packsOpened = profile.stats.packsOpened || 0;
  const sinceLegendary = profile.stats.packsSinceLegendary || 0;
  const pityLeft = Math.max(1, LEGENDARY_PITY - sinceLegendary);

  const uniqueOwned = Object.keys(CARDS).filter(
    (id) => (profile.collection[id] || 0) > 0,
  ).length;
  const playsetProgress = Object.entries(profile.collection).reduce(
    (sum, [id, n]) => (CARDS[id] ? sum + Math.min(n, MAX_COPIES) : sum),
    0,
  );
  const canAfford = profile.coins >= PACK_COST;

  function handleOpen() {
    try {
      const result = openPack(profile, Math.random);
      setProfile(result.profile);
      setReveal(result.cards);
      setRevealKey((k) => k + 1);
      setToast(null);
    } catch (err) {
      setToast(err.message);
    }
  }

  return (
    <div className="menu packs-screen">
      <header className="page-head">
        <div className="section-label">Booster Packs</div>
        <h1 className="page-title">Open Packs, Grow Your Collection</h1>
        <p className="page-sub">
          Every pack contains <b>5 cards</b> — 4 bosses and 1 spell — with at least one{' '}
          <b>Rare or better</b>. A <b>Legendary</b> is guaranteed within {LEGENDARY_PITY} packs.
        </p>
      </header>

      <div className="packs-stats">
        <div className="stat-box">
          <span className="stat-box__label">Coins</span>
          <span className="stat-box__value coin-value">
            <CoinIcon size={20} /> {profile.coins}
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Packs opened</span>
          <span className="stat-box__value">{packsOpened}</span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Cards discovered</span>
          <span className="stat-box__value">
            {uniqueOwned} <small>/ {TOTAL_CARDS}</small>
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-box__label">Playsets (×2)</span>
          <span className="stat-box__value">
            {playsetProgress} <small>/ {TOTAL_CARDS * MAX_COPIES}</small>
          </span>
        </div>
      </div>

      {reveal ? (
        <section className="pack-open" key={revealKey}>
          <div className="pack-reveal">
            {reveal.map((result, i) => {
              const card = getCard(result.id);
              const rarity = RARITIES[card.rarity];
              return (
                <div
                  className="pack-slot"
                  key={`${result.id}-${i}`}
                  style={{
                    '--rc': rarity.color,
                    '--rglow': rarity.glow,
                    '--delay': `${0.3 + i * 0.34}s`,
                  }}
                >
                  <div className={`pack-card pack-card--${card.rarity}`}>
                    <div className="pack-card__inner">
                      <div className="pack-card__face pack-card__back" aria-hidden="true">
                        <div className="pack-back__sigil">
                          <Emblem name="flame" />
                        </div>
                        <span>RAIDBOUND</span>
                      </div>
                      <div className="pack-card__face pack-card__front">
                        <HandCard card={card} />
                        {result.isNew && <span className="pack-new">New!</span>}
                      </div>
                    </div>
                  </div>
                  <div className="pack-caption">
                    <span className={`pack-rarity pack-rarity--${card.rarity}`}>
                      {rarity.name}
                    </span>
                    {result.isNew ? (
                      <span className="pack-dup">Added to collection</span>
                    ) : (
                      <span className="pack-dup">×{result.copiesAfter} owned</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pack-actions">
            <button
              type="button"
              className="btn btn--primary btn--big"
              onClick={handleOpen}
              disabled={!canAfford}
            >
              <CoinIcon size={15} /> Open Another — {PACK_COST} coins
            </button>
            <button type="button" className="btn" onClick={() => setReveal(null)}>
              Done
            </button>
          </div>
          {!canAfford && (
            <p className="pack-note">
              Not enough coins — win battles to earn more (+{WIN_REWARD} per win, +{LOSS_REWARD} per
              loss).{' '}
              <button type="button" className="link-btn" onClick={onGoPlay}>
                Go to Battle
              </button>
            </p>
          )}
        </section>
      ) : (
        <section className="pack-zone">
          <div className="booster" aria-hidden="true">
            <div className="booster__art">
              <Emblem name="flame" />
            </div>
            <div className="booster__brand">RAIDBOUND</div>
            <div className="booster__sub">TCG · Booster Pack</div>
            <div className="booster__seal">5 cards</div>
          </div>

          <div className="pack-zone__controls">
            <button
              type="button"
              className="btn btn--primary btn--big"
              onClick={handleOpen}
              disabled={!canAfford}
            >
              <CoinIcon size={15} /> Open Pack — {PACK_COST} coins
            </button>
            {!canAfford ? (
              <p className="pack-note">
                Not enough coins — win battles to earn more (+{WIN_REWARD} per win, +{LOSS_REWARD}{' '}
                per loss).{' '}
                <button type="button" className="link-btn" onClick={onGoPlay}>
                  Go to Battle
                </button>
              </p>
            ) : (
              <p className="pack-note">
                You have {profile.coins} coins. Next Legendary guaranteed within {pityLeft} pack
                {pityLeft === 1 ? '' : 's'}.
              </p>
            )}
            <p className="pack-odds">
              4 bosses + 1 spell per pack · at least one Rare or better · duplicates become extra
              copies (max 2 per deck) · new cards are added to your collection automatically.
            </p>
          </div>
        </section>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
