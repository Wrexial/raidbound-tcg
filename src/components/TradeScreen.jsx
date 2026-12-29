import { useEffect, useMemo, useRef, useState } from 'react';
import { CARDS, TYPES, getCard } from '../data/cards.js';
import {
  canTradeAway,
  tradeBlockReason,
  createTradeOffer,
  acceptTradeOffer,
  claimTradeOffer,
  cancelTradeOffer,
  refreshCreatedTrades,
  lookupTradeApi,
  ensureCaravanOffers,
  claimCaravanOffer,
  caravanDateKey,
  countCards,
  MAX_TRADE_CARDS,
  analyzeTradeMatch,
  buildTradeInviteUrl,
  formatTradeExpiry,
  formatTradeOfferSummary,
} from '../game/trading.js';
import { Emblem } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import { playSound } from '../audio.js';
import { formatDateKey } from '../game/format.js';

const STATUS_LABEL = {
  open: 'Open',
  accepted: 'Accepted — claim your cards',
  completed: 'Completed',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

function cardVisual(card) {
  const type = TYPES[card.type];
  if (type) return type;
  if (card.kind === 'spell') {
    return { name: 'Spell', color: '#c18eff', color2: '#3d2268' };
  }
  return { name: 'Terrain', color: '#e9c877', color2: '#5a3b2a' };
}

function TradeCardChip({ cardId, count = 0, selected = false, onClick, disabled = false, subtitle }) {
  const card = getCard(cardId);
  const type = cardVisual(card);
  return (
    <button
      type="button"
      className={`trade-card-chip ${card.rarity === 'legendary' ? 'is-legendary' : ''} ${selected ? 'is-selected' : ''}`}
      style={{ '--tc': type.color, '--tc2': type.color2 }}
      onClick={onClick}
      disabled={disabled}
      title={`${card.name}${subtitle ? ` — ${subtitle}` : ''}`}
    >
      <span className="trade-card-chip__art">
        <Emblem name={card.emblem} />
        <Portrait id={cardId} />
      </span>
      <span className="trade-card-chip__text">
        <span className="trade-card-chip__name">{card.name}</span>
        {count > 0 && (
          <span className="trade-card-chip__count">
            {selected ? `In offer ×${count}` : `Owned ×${count}`}
          </span>
        )}
      </span>
      {selected && count === 0 && <span className="trade-card-chip__check">✓</span>}
    </button>
  );
}

function CardLine({ cardId, label, tone = '' }) {
  const card = getCard(cardId);
  const type = cardVisual(card);
  return (
    <span
      className={`trade-card-line ${card.rarity === 'legendary' ? 'is-legendary' : ''} ${tone ? `trade-card-line--${tone}` : ''}`}
      style={{ '--tc': type.color }}
    >
      <span className="trade-card-line__art">
        <Emblem name={card.emblem} />
        <Portrait id={cardId} />
      </span>
      <span className="trade-card-line__text">
        <b>{card.name}</b>
        <small>{label || `${type.name} · ${card.rarity}`}</small>
      </span>
    </span>
  );
}

export default function TradeScreen({ profile, setProfile, initialCode = null, onGoCollection }) {
  const [give, setGive] = useState([]);
  const [want, setWant] = useState([]);
  const [toast, setToast] = useState(null);
  const [createError, setCreateError] = useState(null);
  const [createdCode, setCreatedCode] = useState(null);
  const [name, setName] = useState(profile.onlineName || '');
  const [codeInput, setCodeInput] = useState('');
  const [lookup, setLookup] = useState(null);
  const [lookupError, setLookupError] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [myError, setMyError] = useState(null);
  const [myLoading, setMyLoading] = useState(false);
  const [myStatusFilter, setMyStatusFilter] = useState('all');
  const [myQuery, setMyQuery] = useState('');
  const [giveQuery, setGiveQuery] = useState('');
  const [showAllGive, setShowAllGive] = useState(false);
  const refreshedRef = useRef(false);
  const handledInitialCodeRef = useRef('');

  const collection = profile.collection || {};
  const wishlist = useMemo(
    () => (profile.wishlist || []).filter((id) => CARDS[id]),
    [profile.wishlist],
  );
  const duplicates = useMemo(
    () =>
      Object.keys(CARDS)
        .filter((id) => (collection[id] || 0) >= 2)
        .sort((a, b) => {
          const d = (collection[b] || 0) - (collection[a] || 0);
          return d !== 0 ? d : getCard(a).name.localeCompare(getCard(b).name);
        }),
    [collection],
  );
  const gq = giveQuery.trim().toLowerCase();
  const filteredDuplicates = gq
    ? duplicates.filter((id) => getCard(id).name.toLowerCase().includes(gq))
    : duplicates;
  const visibleDuplicates = showAllGive
    ? filteredDuplicates
    : filteredDuplicates.slice(0, 8);

  const today = new Date();
  const todayKey = caravanDateKey(today);
  const caravanOffers =
    profile.trades?.caravan?.date === todayKey ? profile.trades.caravan.offers || [] : [];
  const createdTrades = profile.trades?.created || [];
  const mq = myQuery.trim().toLowerCase();
  const filteredCreatedTrades = createdTrades.filter((trade) => {
    if (myStatusFilter !== 'all' && trade.status !== myStatusFilter) return false;
    if (!mq) return true;
    const hay = [
      trade.code,
      ...(trade.give || []).map((id) => CARDS[id]?.name || id),
      ...(trade.want || []).map((id) => CARDS[id]?.name || id),
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(mq);
  });
  const history = profile.trades?.history || [];
  const traderName = name.trim() || 'Anonymous';

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    // Lazily generate today's offline Trade Caravan offers once duplicates exist.
    setProfile((prev) => ensureCaravanOffers(prev, new Date()).profile);
  }, [profile.collection, setProfile]);

  useEffect(() => {
    if (!initialCode) return;
    const code = String(initialCode).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!/^RBX-[A-Z0-9]{6}$/.test(code) || handledInitialCodeRef.current === code) return;
    handledInitialCodeRef.current = code;
    setCodeInput(code);
    handleLookup(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  useEffect(() => {
    if (refreshedRef.current || createdTrades.length === 0) return;
    refreshedRef.current = true;
    (async () => {
      try {
        const res = await refreshCreatedTrades(profile);
        setProfile(res.profile);
      } catch {
        // Offline/static preview: keep local statuses.
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateName(value) {
    setName(value.slice(0, 20));
    setProfile((prev) => ({ ...prev, onlineName: value.trim().slice(0, 20) }));
  }

  function toggleGive(cardId) {
    setCreateError(null);
    setGive((prev) => {
      const total = prev.length;
      const count = prev.filter((id) => id === cardId).length;
      const owned = collection[cardId] || 0;
      if (count > 0) {
        // Remove one copy (clicking a selected card reduces its count).
        const idx = prev.lastIndexOf(cardId);
        if (idx >= 0) {
          const next = [...prev];
          next.splice(idx, 1);
          return next;
        }
      }
      if (total >= MAX_TRADE_CARDS) return prev;
      if (owned - (count + 1) < 1) return prev;
      return [...prev, cardId];
    });
    playSound('click');
  }

  function toggleWant(cardId) {
    setCreateError(null);
    setWant((prev) => {
      const count = prev.filter((id) => id === cardId).length;
      if (count > 0) {
        const idx = prev.lastIndexOf(cardId);
        if (idx >= 0) {
          const next = [...prev];
          next.splice(idx, 1);
          return next;
        }
      }
      if (prev.length >= MAX_TRADE_CARDS) return prev;
      return [...prev, cardId];
    });
  }

  async function handleCreate() {
    setCreateError(null);
    try {
      const res = await createTradeOffer(profile, { give, want, name: traderName });
      setProfile(res.profile);
      setGive([]);
      setWant([]);
      setCreatedCode(res.code);
      setToast(`Trade offer created! Share code ${res.code}`);
      playSound('coin');
    } catch (err) {
      setCreateError(err.message || 'Could not create trade offer.');
      playSound('click');
    }
  }

  async function handleLookup(codeOverride = null) {
    setLookupError(null);
    setLookup(null);
    const code = String(codeOverride ?? codeInput).trim().toUpperCase();
    if (!/^RBX-[A-Z0-9]{6}$/.test(code)) {
      setLookupError('Enter a trade code like RBX-ABC123.');
      return;
    }
    setLookupLoading(true);
    try {
      const res = await lookupTradeApi(code);
      setLookup({ code, offer: res.offer });
      playSound('click');
    } catch (err) {
      setLookupError(err.message || 'Could not find that trade offer.');
    } finally {
      setLookupLoading(false);
    }
  }

  async function handleAccept() {
    if (!lookup?.offer) return;
    const offer = lookup.offer;
    const cards = offer.want || [];
    const reason = tradeBlockReasonForAccept(profile, offer, cards);
    if (reason) {
      setLookupError(reason);
      return;
    }
    setLookupError(null);
    try {
      const res = await acceptTradeOffer(profile, {
        code: offer.code,
        offer,
        cards,
        name: traderName,
      });
      setProfile(res.profile);
      setToast(`Trade accepted! You received ${res.receivedCards.length} card(s).`);
      setLookup(null);
      setCodeInput('');
      playSound('coin');
    } catch (err) {
      setLookupError(err.message || 'Could not accept trade.');
    }
  }

  function tradeBlockReasonForAccept(prof, offer, cards) {
    if (!offer) return 'Offer missing.';
    if (offer.status !== 'open') return `This trade is ${offer.status}.`;
    if (cards.length === 0) return null;
    return tradeBlockReason(prof, cards);
  }

  async function handleClaim(code) {
    setMyError(null);
    try {
      const res = await claimTradeOffer(profile, code);
      setProfile(res.profile);
      setToast(`Claimed ${res.cards.length} card(s) from ${code}!`);
      playSound('coin');
    } catch (err) {
      setMyError(err.message || 'Could not claim trade.');
      // Refresh status so the UI reflects what happened on the server.
      try {
        const fresh = await refreshCreatedTrades(profile);
        setProfile(fresh.profile);
      } catch {
        // ignore
      }
    }
  }

  async function handleCancel(code) {
    setMyError(null);
    try {
      const res = await cancelTradeOffer(profile, code);
      setProfile(res.profile);
      setToast(`Trade ${code} cancelled — cards returned to your collection.`);
      playSound('click');
    } catch (err) {
      setMyError(err.message || 'Could not cancel trade.');
      try {
        const fresh = await refreshCreatedTrades(profile);
        setProfile(fresh.profile);
      } catch {
        // ignore
      }
    }
  }

  async function handleRefreshTrades() {
    setMyError(null);
    setMyLoading(true);
    try {
      const res = await refreshCreatedTrades(profile);
      setProfile(res.profile);
      setToast(res.offers.length ? 'Trade statuses refreshed.' : 'No trades to refresh.');
    } catch (err) {
      setMyError(err.message || 'Trading service is unavailable right now.');
    } finally {
      setMyLoading(false);
    }
  }

  function handleCaravan(offer) {
    try {
      const res = claimCaravanOffer(profile, offer.id, new Date());
      setProfile(res.profile);
      setToast(`Traded ${res.gave.name} for ${res.received.name}!`);
      playSound('coin');
    } catch (err) {
      setToast(err.message || 'Could not claim caravan offer.');
    }
  }

  async function copyText(text, msg) {
    try {
      await navigator.clipboard?.writeText(text);
      setToast(msg);
      playSound('click');
    } catch {
      setToast(text);
    }
  }

  function copyInviteLink(code) {
    const url = buildTradeInviteUrl(code, window.location.origin, window.location.pathname);
    copyText(url, 'Trade invite link copied — it opens the Trade tab with the code prefilled!');
  }

  const giveCounts = countCards(give);
  const wantCounts = countCards(want);
  const giveBlock = give.length ? tradeBlockReason(profile, give) : null;
  const canCreate = give.length > 0 && !giveBlock;
  const caravanCount = caravanOffers.filter((o) => !o.taken).length;

  return (
    <div className="menu trade-screen">
      <header className="page-head trade-head">
        <div className="section-label">Trading Post</div>
        <h1 className="page-title">Trade Cards With Other Raiders</h1>
        <p className="page-sub">
          Swap duplicate cards using a shareable <b>trade code</b>, or take today's barter deals
          at the <b>Trade Caravan</b>.
        </p>
        <div className="reward-strip">
          <span className="reward-chip">{createdTrades.length} created offers</span>
          <span className="reward-chip">{profile.stats?.tradesCompleted || 0} completed trades</span>
          <span className="reward-chip">{duplicates.length} tradeable duplicates</span>
          <span className="reward-chip">{caravanCount} caravan deals left today</span>
        </div>
        <div className="trade-name-inline">
          <label htmlFor="trade-name">Trade as</label>
          <input
            id="trade-name"
            type="text"
            className="collection-search"
            maxLength={20}
            placeholder="Anonymous"
            value={name}
            onChange={(e) => updateName(e.target.value)}
            title="Shown on offers you create. Saved to your profile."
          />
        </div>
      </header>

      <div className="trade-grid">
        {/* Create offer */}
        <section className="rush-panel trade-panel">
          <div className="rush-panel__label">Create Trade Offer</div>
          <h2 className="rush-panel__title">Give Cards, Request Cards</h2>

          <h3 className="trade-subhead">
            Your cards to give <span>{give.length} / {MAX_TRADE_CARDS}</span>
          </h3>
          {duplicates.length === 0 ? (
            <p className="pack-note">
              You need at least 2 copies of a card to trade one away. Open packs or craft to get
              duplicates!
            </p>
          ) : (
            <>
              {duplicates.length > 6 && (
                <input
                  type="search"
                  className="collection-search trade-give-search"
                  placeholder="Search your duplicate cards…"
                  value={giveQuery}
                  onChange={(event) => setGiveQuery(event.target.value)}
                  aria-label="Search duplicate cards"
                />
              )}
              {visibleDuplicates.length === 0 ? (
                <p className="pack-note">No duplicate cards match that search.</p>
              ) : (
                <div className="trade-card-grid">
                  {visibleDuplicates.map((id) => {
                    const count = giveCounts[id] || 0;
                    const owned = collection[id] || 0;
                    const maxed = owned - (count + 1) < 1 || (give.length >= MAX_TRADE_CARDS && count === 0);
                    return (
                      <TradeCardChip
                        key={id}
                        cardId={id}
                        count={count || owned}
                        selected={count > 0}
                        onClick={() => toggleGive(id)}
                        disabled={maxed && count === 0}
                        subtitle={`Owned ${owned}`}
                      />
                    );
                  })}
                </div>
              )}
              {filteredDuplicates.length > 8 && (
                <button
                  type="button"
                  className="btn btn--ghost trade-show-all"
                  onClick={() => setShowAllGive((value) => !value)}
                >
                  {showAllGive
                    ? 'Show fewer duplicates'
                    : `Show all ${filteredDuplicates.length} duplicates`}
                </button>
              )}
            </>
          )}

          <h3 className="trade-subhead">
            Requested cards (from wishlist) <span>{want.length} / {MAX_TRADE_CARDS}</span>
          </h3>
          {wishlist.length === 0 ? (
            <>
              <p className="pack-note">
                <span className="trade-gift-badge">Gift offer</span> Leave this empty to send a
                gift, or star cards in the Collection tab to request them here.
              </p>
              {onGoCollection && (
                <button type="button" className="link-btn" onClick={onGoCollection}>
                  Open Collection →
                </button>
              )}
            </>
          ) : (
            <div className="trade-card-grid">
              {wishlist.map((id) => {
                const count = wantCounts[id] || 0;
                const maxed = want.length >= MAX_TRADE_CARDS && count === 0;
                return (
                  <TradeCardChip
                    key={id}
                    cardId={id}
                    count={count}
                    selected={count > 0}
                    onClick={() => toggleWant(id)}
                    disabled={maxed}
                  />
                );
              })}
            </div>
          )}

          {createError && (
            <p className="arena-error" role="alert">
              {createError}
            </p>
          )}
          {giveBlock && <p className="pack-note">{giveBlock}</p>}
          <div className="trade-summary">
            <span>
              <b>You give:</b>{' '}
              {give.length ? give.map((id) => getCard(id).name).join(', ') : 'Nothing yet'}
            </span>
            <span>
              <b>You want:</b>{' '}
              {want.length ? want.map((id) => getCard(id).name).join(', ') : 'Gift (no request)'}
            </span>
          </div>
          <div className="trade-actions">
            <button
              type="button"
              className="btn btn--primary btn--big"
              onClick={handleCreate}
              disabled={!canCreate}
            >
              Create Trade Code
            </button>
          </div>
          {createdCode && (
            <div className="trade-code-box">
              <span>Share this code with your trader:</span>
              <b>{createdCode}</b>
              <button
                type="button"
                className="btn"
                onClick={() => copyText(createdCode, 'Trade code copied!')}
              >
                Copy Code
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => copyInviteLink(createdCode)}
              >
                Copy Invite Link
              </button>
            </div>
          )}
        </section>

        <div className="trade-side">
          {/* Redeem code */}
          <section className="rush-panel trade-panel">
            <div className="rush-panel__label">Redeem a Trade Code</div>
            <h2 className="rush-panel__title">Accept an Offer</h2>
            <div className="trade-code-row">
              <input
                type="text"
                className="collection-search"
                placeholder="RBX-ABC123"
                value={codeInput}
                maxLength={12}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleLookup();
                }}
              />
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleLookup}
                disabled={lookupLoading}
              >
                {lookupLoading ? 'Looking…' : 'Look Up'}
              </button>
            </div>
            {lookupError && (
              <p className="arena-error" role="alert">
                {lookupError}
              </p>
            )}
            {lookup?.offer && (() => {
              const ownOffer = createdTrades.some((t) => t.code === lookup.offer.code);
              const match = analyzeTradeMatch(profile, lookup.offer);
              return (
              <div className="trade-offer-preview">
                <div className="trade-offer-preview__head">
                  <b>{lookup.offer.code}</b>
                  <span className={`trade-status trade-status--${lookup.offer.status}`}>
                    {STATUS_LABEL[lookup.offer.status] || lookup.offer.status}
                  </span>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() =>
                      copyText(
                        formatTradeOfferSummary(lookup.offer, lookup.code),
                        'Trade summary copied!',
                      )
                    }
                  >
                    Copy Summary
                  </button>
                </div>
                <p className="pack-note">
                  Offered by <b>{lookup.offer.senderName}</b>
                </p>
                {match.wishlistMatches.length > 0 && (
                  <p className="trade-match-note">
                    ★ Wishlist match: {match.wishlistMatches.map((id) => getCard(id).name).join(', ')}
                  </p>
                )}
                {lookup.offer.status === 'open' && !ownOffer && (
                  <p className={`trade-match-note ${match.canFulfill ? 'is-good' : 'is-warn'}`}>
                    {match.isGift
                      ? 'Gift offer — no cards requested.'
                      : match.canFulfill
                        ? 'You can fulfill their request.'
                        : 'You cannot fulfill their request yet.'}
                  </p>
                )}
                <div className="trade-offer-section">
                  <span className="trade-label">They give</span>
                  <div className="trade-card-lines">
                    {lookup.offer.give.map((id, i) => (
                      <CardLine key={`${id}-${i}`} cardId={id} />
                    ))}
                  </div>
                </div>
                <div className="trade-offer-section">
                  <span className="trade-label">They want</span>
                  {lookup.offer.want.length ? (
                    <div className="trade-card-lines">
                      {lookup.offer.want.map((id, i) => (
                        <CardLine key={`${id}-${i}`} cardId={id} />
                      ))}
                    </div>
                  ) : (
                    <p className="pack-note">Nothing — this is a gift!</p>
                  )}
                </div>
                {lookup.offer.status === 'open' && ownOffer && (
                  <p className="pack-note">
                    This is your own trade offer — manage or cancel it in My Trade Offers below.
                  </p>
                )}
                {lookup.offer.status === 'open' && !ownOffer && (
                  <>
                    {lookup.offer.want.length > 0 && (
                      <p className="pack-note">
                        {tradeBlockReason(profile, lookup.offer.want) ||
                          'You own the requested cards and can accept this trade.'}
                      </p>
                    )}
                    <div className="trade-actions">
                      <button
                        type="button"
                        className="btn btn--primary btn--big"
                        onClick={handleAccept}
                        disabled={!!tradeBlockReasonForAccept(profile, lookup.offer, lookup.offer.want || [])}
                      >
                        {lookup.offer.want.length
                          ? `Accept Trade — Give ${lookup.offer.want.length} Card(s)`
                          : 'Claim Gift'}
                      </button>
                    </div>
                  </>
                )}
                {lookup.offer.status !== 'open' && (
                  <p className="pack-note">
                    This offer is no longer open. Only the creator can manage it in My Trades.
                  </p>
                )}
              </div>
              );
            })()}
          </section>

          {/* Daily caravan */}
          <section className="rush-panel trade-panel">
            <div className="rush-panel__label">
              Daily Trade Caravan · {formatDateKey(todayKey)}
            </div>
            <h2 className="rush-panel__title">Solo Barter Deals</h2>
            <p className="pack-note">
              One duplicate card for another card of the same or higher rarity. Offers rotate daily.
            </p>
            {caravanOffers.length === 0 ? (
              <p className="pack-note">
                No duplicate cards available to trade today — open packs to find extras!
              </p>
            ) : (
              <div className="caravan-list">
                {caravanOffers.map((offer) => {
                  const blocked = offer.taken ? null : tradeBlockReason(profile, [offer.giveCardId]);
                  return (
                    <div
                      key={offer.id}
                      className={`caravan-offer ${offer.taken ? 'is-taken' : ''}`}
                    >
                      <div className="caravan-offer__cards">
                        <CardLine cardId={offer.giveCardId} label="You give 1 copy" tone="give" />
                        <span className="caravan-arrow" aria-hidden="true">
                          →
                        </span>
                        <CardLine cardId={offer.rewardCardId} label="You receive" tone="receive" />
                        {wishlist.includes(offer.rewardCardId) && (
                          <span className="wishlist-badge" title="This reward is on your wishlist">
                            ★ Wishlist
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn caravan-trade-btn"
                        onClick={() => handleCaravan(offer)}
                        disabled={offer.taken || !!blocked}
                        title={blocked || undefined}
                      >
                        {offer.taken ? 'Claimed ✓' : 'Trade'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* My trades */}
      <section className="rush-panel trade-panel trade-my-panel">
        <div className="trade-panel-head">
          <div>
            <div className="rush-panel__label">My Trade Offers</div>
            <h2 className="rush-panel__title">Track, Claim or Cancel</h2>
          </div>
          {createdTrades.length > 0 && (
            <button
              type="button"
              className="btn"
              onClick={handleRefreshTrades}
              disabled={myLoading}
            >
              {myLoading ? 'Refreshing…' : 'Refresh Statuses'}
            </button>
          )}
        </div>
        {myError && (
          <p className="arena-error" role="alert">
            {myError}
          </p>
        )}
        {createdTrades.length > 0 && (
          <div className="trade-filters">
            <input
              type="search"
              className="collection-search"
              placeholder="Search code or card…"
              value={myQuery}
              onChange={(e) => setMyQuery(e.target.value)}
              aria-label="Search my trade offers"
            />
            <select
              className="collection-select"
              value={myStatusFilter}
              onChange={(e) => setMyStatusFilter(e.target.value)}
              aria-label="Filter trade offers by status"
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="accepted">Accepted — claim</option>
              <option value="completed">Completed</option>
              <option value="expired">Expired</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        )}
        {createdTrades.length === 0 ? (
          <p className="pack-note">
            No offers created yet. Create one above and share its code with another player.
          </p>
        ) : filteredCreatedTrades.length === 0 ? (
          <p className="pack-note">No trade offers match these filters.</p>
        ) : (
          <div className="my-trades-list">
            {filteredCreatedTrades.map((trade) => {
              return (
                <article className="my-trade-row" key={trade.code}>
                  <div className="my-trade-row__head">
                    <b>{trade.code}</b>
                    <span className={`trade-status trade-status--${trade.status}`}>
                      {STATUS_LABEL[trade.status] || trade.status}
                    </span>
                    {trade.expiresAt ? (
                      <span
                        className={`trade-expiry ${formatTradeExpiry(trade.expiresAt) === 'Expired' ? 'is-expired' : ''}`}
                        title={new Date(trade.expiresAt).toLocaleString()}
                      >
                        ⏳ {formatTradeExpiry(trade.expiresAt)}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={() => copyText(trade.code, 'Trade code copied!')}
                    >
                      Copy Code
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={() => copyInviteLink(trade.code)}
                    >
                      Invite Link
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={() =>
                        copyText(
                          formatTradeOfferSummary(
                            { ...trade, senderName: profile.onlineName || 'You' },
                            trade.code,
                          ),
                          'Trade summary copied!',
                        )
                      }
                    >
                      Copy Summary
                    </button>
                  </div>
                  <div className="my-trade-row__cards">
                    <div>
                      <span className="trade-label">You give</span>
                      <div className="trade-card-lines">
                        {trade.give.map((id, i) => (
                          <CardLine key={`${id}-${i}`} cardId={id} />
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="trade-label">You requested</span>
                      <div className="trade-card-lines">
                        {trade.want.length ? (
                          trade.want.map((id, i) => (
                            <CardLine key={`${id}-${i}`} cardId={id} />
                          ))
                        ) : (
                          <span className="pack-note">Gift — nothing requested</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="trade-actions">
                    {(trade.status === 'open' || trade.status === 'expired') && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleCancel(trade.code)}
                      >
                        {trade.status === 'expired' ? 'Reclaim Cards' : 'Cancel & Reclaim'}
                      </button>
                    )}
                    {trade.status === 'accepted' && (
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={() => handleClaim(trade.code)}
                      >
                        Claim Received Cards
                      </button>
                    )}
                    {trade.receiverName && trade.status !== 'open' && (
                      <span className="pack-note">Traded with {trade.receiverName}</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {history.length > 0 && (
        <section className="rush-panel trade-panel trade-history-panel">
          <div className="rush-panel__label">Recent Trade Activity</div>
          <ul className="trade-history-list">
            {history.slice(0, 8).map((entry, idx) => (
              <li key={`${entry.timestamp}-${idx}`}>
                <span className="trade-history-kind">{entry.kind}</span>
                <span>{entry.summary}</span>
                <span className="trade-history-cards">
                  {entry.cards.map((id, i) => (
                    <span key={`${id}-${i}`} title={getCard(id).name}>
                      {getCard(id).name}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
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
