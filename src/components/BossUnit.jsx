import { useEffect, useState } from 'react';
import { TYPES, getCard } from '../data/cards.js';
import { KEYWORDS, bossKeywords, battlecryText, keywordTextList } from '../data/keywords.js';
import { passiveOf } from '../data/passives.js';
import { raidEnrageText } from '../data/raidBosses.js';
import { effectiveHp, maxHp, typeMatchup } from '../game/engine.js';
import { Emblem, MightIcon, TypeIcon } from './icons.jsx';
import { Portrait } from './Portrait.jsx';

function UnitFxPop({ event, index = 0 }) {
  let text = '';
  if (event.type === 'damage') text = `-${event.amount}${event.strong ? '!' : ''}`;
  else if (event.type === 'heal') text = `+${event.amount}`;
  else if (event.type === 'buff') text = `+${event.amount} Might`;
  else if (event.type === 'debuff') text = `-${event.amount} Might`;
  else if (event.type === 'status') text = event.text || 'Status';
  if (!text) return null;
  return (
    <span
      className={`unit-pop unit-pop--${event.type} ${event.strong ? 'is-strong' : ''}`}
      style={{ '--pop-index': index }}
      aria-hidden="true"
    >
      {text}
    </span>
  );
}

function HpBar({ hp, max, thresholds = [] }) {
  const pct = Math.max(0, Math.min(100, (hp / max) * 100));
  const tone = pct > 50 ? 'good' : pct > 25 ? 'warn' : 'bad';
  return (
    <div
      className={`hpbar hpbar--${tone}`}
      role="meter"
      aria-valuenow={hp}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={`${hp} of ${max} HP`}
    >
      <div className="hpbar__fill" style={{ width: `${pct}%` }} />
      {thresholds.map((th) => (
        <span
          key={th.kind}
          className={`hpbar__mark hpbar__mark--${th.kind}`}
          style={{ left: `${th.pct * 100}%` }}
          title={th.label}
          aria-hidden="true"
        />
      ))}
      <span className="hpbar__label">
        {hp}
        <small>/{max}</small>
      </span>
    </div>
  );
}

function keywordTitle(card, kw) {
  if (kw === 'battlecry') return battlecryText(card);
  return KEYWORDS[kw]?.description || '';
}

/**
 * A boss on the board. Bench units are compact; active units show attacks.
 *
 * attacks (active only): {
 *   enabled: boolean,          // can these attacks be clicked right now?
 *   showEffective: boolean,    // show damage after weakness/bloodlust
 *   preview: (i) => { damage, strong },
 *   onAttack: (i) => void,
 * }
 */
export function BossUnit({
  boss,
  side = 'player',
  zone,
  highlight = false,
  onClick,
  attacks,
  hit,
  fx = [],
  matchupCard = null,
}) {
  const [hitFx, setHitFx] = useState(null);
  const fxItems = Array.isArray(fx) ? fx : [];
  const newestDamage = [...fxItems].reverse().find((ev) => ev.type === 'damage');

  useEffect(() => {
    if (!hit || !hit.seq) return undefined;
    let nextFx = null;
    if (hit.attackerUid === boss.uid && hit.attackerSide === side) nextFx = 'attacking';
    else if (hit.uid === boss.uid) nextFx = hit.strong ? 'hit-strong' : 'hit';
    if (!nextFx) return undefined;
    setHitFx(nextFx);
    const timer = setTimeout(() => setHitFx(null), 480);
    return () => clearTimeout(timer);
  }, [hit?.seq, hit?.uid, hit?.attackerUid, hit?.attackerSide, hit?.strong, boss.uid, side]);

  // Damage events also drive hit shake on multi-target spells where lastHit
  // only remembers the final target.
  useEffect(() => {
    if (!newestDamage) return undefined;
    setHitFx(newestDamage.strong ? 'hit-strong' : 'hit');
    const timer = setTimeout(() => setHitFx(null), 480);
    return () => clearTimeout(timer);
  }, [newestDamage?.fxId, newestDamage?.id]);

  const card = getCard(boss.cardId);
  const isLegendary = card.rarity === 'legendary';
  const type = TYPES[card.type];
  const hp = effectiveHp(boss);
  const max = maxHp(boss);
  const isDeploying = fxItems.some((ev) => ev.type === 'deploy');
  const popEvents = fxItems.filter((ev) => ev.type !== 'deploy');
  const isSilenced = !!boss.silenced;
  const keywords = isSilenced ? [] : bossKeywords(card);
  const keywordInfo = isSilenced ? ['Silenced: keywords and passives disabled.'] : keywordTextList(card);
  const passive = isSilenced ? null : passiveOf(card);
  const thresholds = [];
  if (card.phase) {
    thresholds.push({
      kind: 'phase',
      pct: card.phase.threshold || 0.5,
      label: `Phase 2 at ${Math.round((card.phase.threshold || 0.5) * 100)}% HP`,
    });
  }
  if (card.enrage) {
    thresholds.push({
      kind: 'enrage',
      pct: card.enrage.hpThreshold || 0.2,
      label: `Enrage at ${Math.round((card.enrage.hpThreshold || 0.2) * 100)}% HP`,
    });
  }
  const style = {
    '--tc': type.color,
    '--tc2': type.color2,
    '--tglow': type.glow,
  };
  const attacksSummary = card.attacks
    .map((atk) => `${atk.name} (${atk.cost} Might, ${atk.damage} dmg)`)
    .join('; ');
  const location = card.raid || card.dungeon || '';
  const title = `${card.name}, ${card.title} — ${location}. Weak to ${TYPES[type.weak].name}. Attacks: ${attacksSummary}.${
    keywordInfo.length ? ` ${keywordInfo.join(' ')}` : ''
  }${passive ? ` ${passive.name}: ${passive.description}` : ''}${
    card.phase ? ` Phase 2 (${Math.round((card.phase.threshold || 0.5) * 100)}% HP) — ${card.phase.name}: ${card.phase.text}` : ''
  }${card.enrage ? ` ${raidEnrageText(card.enrage)}` : ''}`;
  const matchup = zone === 'bench' ? typeMatchup(card, matchupCard) : null;
  const matchupLabel =
    matchup === 'strong'
      ? ` ▲ Strong vs ${matchupCard.name} (deals ×2 damage)`
      : matchup === 'weak'
        ? ` ▼ Weak vs ${matchupCard.name} (takes ×2 damage)`
        : '';
  const titleWithMatchup = `${title}${matchupLabel}`;
  const interactiveProps = onClick
    ? {
        role: 'button',
        tabIndex: 0,
        'aria-label': titleWithMatchup,
        'aria-pressed': highlight || undefined,
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick(e);
          }
        },
      }
    : {};
  const targetClass = highlight ? 'is-target' : '';
  const matchupClass = matchup ? `is-matchup-${matchup}` : '';
  const sideClass = side === 'ai' ? 'unit--ai' : 'unit--player';
  const fxClass =
    hitFx === 'attacking'
      ? 'is-attacking'
      : hitFx === 'hit-strong'
        ? 'is-hit is-hit-strong'
        : hitFx === 'hit'
          ? 'is-hit'
          : '';
  const deployClass = isDeploying ? 'is-deploying' : '';

  if (zone === 'bench') {
    return (
      <div
        className={`unit unit--bench ${isLegendary ? 'unit--legendary' : ''} ${sideClass} ${targetClass} ${matchupClass} ${fxClass} ${deployClass}`}
        style={style}
        onClick={onClick}
        title={titleWithMatchup}
        {...interactiveProps}
      >
        <div className="unit__art">
          <Emblem name={card.emblem} className="unit__emblem unit__emblem--fallback" />
          <Portrait id={card.id} className="unit__portrait" />
          <div className="unit__art-shade" aria-hidden="true" />
          {(keywords.length > 0 || passive || isSilenced || boss.phase2 || boss.enraged) && (
            <div className="unit__kws unit__kws--bench">
              {isSilenced && <span className="kw-glyph kw-glyph--silenced" title="Silenced">✕</span>}
              {keywords.map((kw) => {
                const broken = kw === 'spellshield' && boss.shieldBroken;
                return (
                  <span
                    key={kw}
                    className={`kw-glyph kw-glyph--${kw} ${broken ? 'is-broken' : ''}`}
                    title={keywordTitle(card, kw)}
                  >
                    {KEYWORDS[kw].glyph}
                  </span>
                );
              })}
              {passive && (
                <span
                  className="kw-glyph kw-glyph--passive"
                  title={`${passive.name}: ${passive.description}`}
                >
                  {passive.glyph}
                </span>
              )}
              {boss.phase2 && card.phase && (
                <span
                  className="kw-glyph kw-glyph--phase"
                  title={`Phase 2 — ${card.phase.name}: ${card.phase.text}`}
                >
                  ◆
                </span>
              )}
              {boss.enraged && (
                <span
                  className="kw-glyph kw-glyph--enraged"
                  title={raidEnrageText(card.enrage)}
                >
                  ☠
                </span>
              )}
            </div>
          )}
          {matchup && (
            <span
              className={`bench-matchup bench-matchup--${matchup}`}
              title={
                matchup === 'strong'
                  ? `Strong vs ${matchupCard.name}: this boss deals ×2 damage to it.`
                  : `Weak vs ${matchupCard.name}: this boss takes ×2 damage from it.`
              }
            >
              {matchup === 'strong' ? '▲ Strong' : '▼ Weak'}
            </span>
          )}
          {popEvents.length > 0 && (
            <div className="unit-fx-pops">
              {popEvents.map((ev, i) => (
                <UnitFxPop key={ev.fxId || ev.key} event={ev} index={i} />
              ))}
            </div>
          )}
        </div>
        <div className="unit__bench-head">
          <span className="unit__bench-type" title={type.name}>
            <TypeIcon type={card.type} size={9} />
          </span>
          <span className="unit__name">{card.name}</span>
          <span className="unit__bench-might" title={`${boss.might} Might attached`}>
            <MightIcon size={9} /> {boss.might}
          </span>
        </div>
        <div className="unit__bench-hp">
          <HpBar hp={hp} max={max} thresholds={thresholds} />
        </div>
        <div className="unit__bench-attacks">
          {card.attacks.map((atk) => {
            const affordable = boss.might >= atk.cost;
            return (
              <div
                className={`bench-atk ${affordable ? 'is-affordable' : ''}`}
                key={atk.name}
                title={`${atk.name}: costs ${atk.cost} Might, deals ${atk.damage} base damage.`}
              >
                <span className="bench-atk__pips">
                  {Array.from({ length: atk.cost }, (_, p) => (
                    <MightIcon
                      key={p}
                      size={7}
                      className={p < boss.might ? 'is-filled' : ''}
                    />
                  ))}
                </span>
                <span className="bench-atk__name">{atk.name}</span>
                <span className="bench-atk__dmg">{atk.damage}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`unit unit--active ${isLegendary ? 'unit--legendary' : ''} ${sideClass} ${targetClass} ${fxClass} ${deployClass}`}
      style={style}
      onClick={onClick}
      title={titleWithMatchup}
      {...interactiveProps}
    >
      <div className="unit__art">
        <Emblem name={card.emblem} className="unit__emblem unit__emblem--fallback" />
        <Portrait id={card.id} className="unit__portrait" />
        <div className="unit__art-shade" aria-hidden="true" />
        {popEvents.length > 0 && (
          <div className="unit-fx-pops">
            {popEvents.map((ev, i) => (
              <UnitFxPop key={ev.fxId || ev.key} event={ev} index={i} />
            ))}
          </div>
        )}
      </div>

      <div className="unit__body">
        <div className="unit__head">
          <span className="unit__name">{card.name}</span>
          <span className="unit__hpnum">
            {hp}
            <small>/{max}</small>
          </span>
        </div>

        <HpBar hp={hp} max={max} thresholds={thresholds} />

        {(keywords.length > 0 || passive || isSilenced || boss.phase2 || boss.enraged) && (
          <div className="unit__keywords">
            {isSilenced && <span className="keyword-chip keyword-chip--silenced">Silenced</span>}
            {keywords.map((kw) => {
              const broken = kw === 'spellshield' && boss.shieldBroken;
              return (
                <span
                  key={kw}
                  className={`keyword-chip keyword-chip--${kw} ${broken ? 'is-broken' : ''}`}
                  title={keywordTitle(card, kw)}
                >
                  {KEYWORDS[kw].name}
                  {broken ? ' (broken)' : ''}
                </span>
              );
            })}
            {passive && (
              <span
                className="passive-chip"
                title={`${passive.name}: ${passive.description}`}
              >
                {passive.glyph} {passive.name}
              </span>
            )}
            {boss.phase2 && card.phase && (
              <span
                className="keyword-chip keyword-chip--phase"
                title={`Phase 2 — ${card.phase.name}: ${card.phase.text}`}
              >
                ◆ Phase 2
              </span>
            )}
            {boss.enraged && (
              <span
                className="keyword-chip keyword-chip--enraged"
                title={raidEnrageText(card.enrage)}
              >
                ☠ Enraged
              </span>
            )}
          </div>
        )}

        <div className="unit__might">
          <span className="unit__might-label">Might</span>
          {boss.might > 0 ? (
            Array.from({ length: boss.might }, (_, i) => (
              <MightIcon key={i} size={11} className="might-pip" />
            ))
          ) : (
            <span className="might-pip might-pip--empty">
              <MightIcon size={11} />
            </span>
          )}
          <span className="unit__might-count">{boss.might}</span>
        </div>

        {attacks && (
          <div className="unit__attacks">
            {card.attacks.map((atk, i) => {
              const affordable = boss.might >= atk.cost;
              const allowed = !attacks.canUse || attacks.canUse(i, atk);
              const ready = attacks.enabled && allowed && affordable;
              const pv = attacks.showEffective && attacks.preview ? attacks.preview(i) : null;
              return (
                <button
                  key={atk.name}
                  type="button"
                  className={`unit-atk ${ready ? 'is-ready' : ''}`}
                  disabled={!ready}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (ready) attacks.onAttack(i);
                  }}
                  title={`${atk.name}: costs ${atk.cost} Might, deals ${atk.damage} base damage.`}
                  aria-label={`${atk.name}: costs ${atk.cost} Might, deals ${
                    pv ? pv.damage : atk.damage
                  } damage${pv && pv.strong ? ', super effective' : ''}`}
                >
                  <span className="unit-atk__pips">
                    {Array.from({ length: atk.cost }, (_, p) => (
                      <MightIcon
                        key={p}
                        size={9}
                        className={p < boss.might ? 'is-filled' : ''}
                      />
                    ))}
                  </span>
                  <span className="unit-atk__name">{atk.name}</span>
                  <span className="unit-atk__dmg">
                    {pv ? pv.damage : atk.damage}
                    {pv && pv.strong && <i>×2</i>}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
