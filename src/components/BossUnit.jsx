import { TYPES, getCard } from '../data/cards.js';
import { Emblem, MightIcon, TypeIcon } from './icons.jsx';
import { Portrait } from './Portrait.jsx';

function hitFor(hit, boss) {
  return hit && hit.uid === boss.uid ? hit : null;
}

function HitPop({ hit }) {
  return (
    <div
      key={hit.seq}
      className={`hit-pop ${hit.strong ? 'is-strong' : ''}`}
      aria-hidden="true"
    >
      -{hit.amount}
      {hit.strong ? '!' : ''}
    </div>
  );
}

function HpBar({ hp, max }) {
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
      <span className="hpbar__label">
        {hp}
        <small>/{max}</small>
      </span>
    </div>
  );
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
export function BossUnit({ boss, zone, highlight = false, onClick, attacks, hit }) {
  const card = getCard(boss.cardId);
  const type = TYPES[card.type];
  const hp = Math.max(0, card.hp - boss.damage);
  const localHit = hitFor(hit, boss);
  const style = {
    '--tc': type.color,
    '--tc2': type.color2,
    '--tglow': type.glow,
  };
  const attacksSummary = card.attacks
    .map((atk) => `${atk.name} (${atk.cost} Might, ${atk.damage} dmg)`)
    .join('; ');
  const location = card.raid || card.dungeon || '';
  const title = `${card.name}, ${card.title} — ${location}. Weak to ${TYPES[type.weak].name}. Attacks: ${attacksSummary}.`;
  const targetClass = highlight ? 'is-target' : '';

  if (zone === 'bench') {
    return (
      <div
        className={`unit unit--bench ${targetClass}`}
        style={style}
        onClick={onClick}
        title={title}
      >
        <div className="unit__art">
          <Emblem name={card.emblem} className="unit__emblem unit__emblem--fallback" />
          <Portrait id={card.id} className="unit__portrait" />
          <div className="unit__art-shade" aria-hidden="true" />
          {localHit && <HitPop hit={localHit} />}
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
          <HpBar hp={hp} max={card.hp} />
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
      className={`unit unit--active ${targetClass}`}
      style={style}
      onClick={onClick}
      title={title}
    >
      <div className="unit__art">
        <Emblem name={card.emblem} className="unit__emblem unit__emblem--fallback" />
        <Portrait id={card.id} className="unit__portrait" />
        <div className="unit__art-shade" aria-hidden="true" />
        {localHit && <HitPop hit={localHit} />}
      </div>

      <div className="unit__body">
        <div className="unit__head">
          <span className="unit__name">{card.name}</span>
          <span className="unit__hpnum">
            {hp}
            <small>/{card.hp}</small>
          </span>
        </div>

        <HpBar hp={hp} max={card.hp} />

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
              const ready = attacks.enabled && affordable;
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
