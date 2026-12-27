import { TYPES, RARITIES } from '../data/cards.js';
import { KEYWORDS, bossKeywords, battlecryText, keywordTextList } from '../data/keywords.js';
import { typeMatchup } from '../game/engine.js';
import { passiveOf } from '../data/passives.js';
import { raidEnrageText } from '../data/raidBosses.js';
import { Emblem, MightIcon, TypeIcon } from './icons.jsx';
import { Portrait } from './Portrait.jsx';
import { SpellIcon } from './SpellIcon.jsx';

export function CostPips({ cost, size = 10 }) {
  return (
    <span className="pips">
      {Array.from({ length: cost }, (_, i) => (
        <MightIcon key={i} size={size} />
      ))}
    </span>
  );
}

export const SPELL_VISUALS = {
  potion: { emblem: 'potion', label: 'Potion' },
  intellect: { emblem: 'star', label: 'Arcane' },
  shadowbolt: { emblem: 'shadowbolt', label: 'Shadow' },
  bloodlust: { emblem: 'storm', label: 'Shout' },
  shadowstep: { emblem: 'void', label: 'Shadow' },
  innervate: { emblem: 'leaf', label: 'Nature' },
  frostnova: { emblem: 'snowflake', label: 'Frost' },
  prayer: { emblem: 'sun', label: 'Holy' },
  rally: { emblem: 'storm', label: 'Shout' },
  disarm: { emblem: 'glaive', label: 'Warrior' },
  cleave: { emblem: 'axe', label: 'Warrior' },
  drain: { emblem: 'blood', label: 'Shadow' },
  sprint: { emblem: 'arrow', label: 'Rogue' },
  revive: { emblem: 'sun', label: 'Holy' },
  pyroblast: { emblem: 'flame', label: 'Fire' },
  shieldbreak: { emblem: 'glaive', label: 'Warrior' },
  execute: { emblem: 'axe', label: 'Execute' },
  mend: { emblem: 'leaf', label: 'Nature' },
  warhorn: { emblem: 'storm', label: 'Shout' },
  overload: { emblem: 'void', label: 'Elemental' },
  silence: { emblem: 'void', label: 'Priest' },
  blizzard: { emblem: 'snowflake', label: 'Frost' },
  meteor: { emblem: 'flame', label: 'Fire' },
  soulrend: { emblem: 'blood', label: 'Shadow' },
};

function nameClassName(name) {
  const tight = name
    .split(/[\s-]+/)
    .some((word) => word.replace(/['\u2019]/g, '').length >= 11);
  return tight ? 'card__name card__name--tight' : 'card__name';
}

function RarityGem({ rarity }) {
  const label = RARITIES[rarity]?.name || rarity || 'Common';
  return (
    <span
      className={`card__gem card__gem--${rarity || 'common'}`}
      title={`${label} rarity`}
      aria-hidden="true"
    />
  );
}

/**
 * Full card view used in hand, deck previews and overlay prompts.
 */
export function HandCard({
  card,
  playable = false,
  selected = false,
  dimmed = false,
  matchupCard = null,
  onClick,
  onMouseEnter,
  style,
}) {
  const isBoss = card.kind === 'boss';
  const isTerrain = card.kind === 'terrain';
  const isLegendary = card.rarity === 'legendary';
  const foilOverlay = isLegendary ? (
    <span className="card__foil" aria-hidden="true" />
  ) : null;
  const className = [
    'card',
    isBoss ? 'card--boss' : isTerrain ? 'card--terrain' : 'card--spell',
    card.rarity ? `card--${card.rarity}` : '',
    playable ? 'card--playable' : '',
    selected ? 'card--selected' : '',
    dimmed ? 'card--dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (isTerrain) {
    const t = TYPES[card.type];
    return (
      <button
        type="button"
        className={className}
        style={{
          '--tc': t.color,
          '--tc2': t.color2,
          '--tglow': t.glow,
          ...style,
        }}
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        aria-label={`${card.name} — Terrain, ${t.name}. ${card.text}`}
        title={`${card.name} — ${card.text} (Terrain · 1 per deck)`}
      >
        {foilOverlay}
        <div className="card__head">
          <div className="card__names">
            <div className="card__name-row">
              <RarityGem rarity={card.rarity} />
              <div className={nameClassName(card.name)}>{card.name}</div>
            </div>
            <div className="card__title">Terrain · {t.name}</div>
          </div>
          <span className="card__kind">Terrain</span>
        </div>
        <div className="card__art card__art--spell card__art--terrain">
          <Emblem name={card.emblem} className="card__emblem" />
        </div>
        <div className="card__text">{card.text}</div>
        <div className="card__foot">
          <span className="card__weak">
            <TypeIcon type={card.type} size={9} /> {t.name}
          </span>
          <span className="card__raid">Limit · 1 per deck</span>
        </div>
      </button>
    );
  }

  if (!isBoss) {
    const visual = SPELL_VISUALS[card.id] || { emblem: 'star', label: 'Spell' };
    return (
      <button
        type="button"
        className={className}
        style={style}
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        aria-label={`${card.name} — Spell. ${card.text}`}
        title={`${card.name} — ${card.text}`}
      >
        {foilOverlay}
        <div className="card__head">
          <div className="card__names">
            <div className="card__name-row">
              <RarityGem rarity={card.rarity} />
              <div className={nameClassName(card.name)}>{card.name}</div>
            </div>
            <div className="card__title">{visual.label}</div>
          </div>
          <span className="card__kind">Spell</span>
        </div>
        <div className="card__art card__art--spell">
          <SpellIcon
            id={card.id}
            emblem={visual.emblem}
            className="card__spell-img"
            fallbackClassName="card__emblem"
          />
        </div>
        <div className="card__text">{card.text}</div>
        <div className="card__foot">
          <span className="card__weak">Limit · 1 per turn</span>
          <span className="card__raid">{card.flavor}</span>
        </div>
      </button>
    );
  }

  const type = TYPES[card.type];
  const weak = TYPES[type.weak];
  const location = card.raid || card.dungeon || '';
  const keywords = bossKeywords(card);
  const keywordInfo = keywordTextList(card);
  const passive = passiveOf(card);
  const matchup = typeMatchup(card, matchupCard);
  const matchupLabel =
    matchup === 'strong'
      ? ` Strong vs ${matchupCard.name}: deals ×2 damage.`
      : matchup === 'weak'
        ? ` Weak vs ${matchupCard.name}: takes ×2 damage.`
        : '';
  return (
    <button
      type="button"
      className={`${className} ${matchup ? `is-matchup-${matchup}` : ''}`.trim()}
      style={{
        '--tc': type.color,
        '--tc2': type.color2,
        '--tglow': type.glow,
        '--weak-color': weak.color,
        ...style,
      }}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      aria-pressed={selected || undefined}
      aria-label={`${card.name}, ${card.title}. ${type.name}, ${card.hp} HP. Weak to ${weak.name}. Attacks: ${card.attacks
        .map((a) => `${a.name} costs ${a.cost} Might for ${a.damage} damage`)
        .join('; ')}.${keywordInfo.length ? ` ${keywordInfo.join(' ')}` : ''}${
        passive ? ` Passive: ${passive.name} — ${passive.description}` : ''
      }${card.phase ? ` Phase 2: ${card.phase.name} — ${card.phase.text}` : ''}${
        card.enrage ? ` ${raidEnrageText(card.enrage)}` : ''
      }${matchupLabel}`}
      title={`${card.name}, ${card.title} — ${location}. Weak to ${weak.name}.${
        keywordInfo.length ? ` ${keywordInfo.join(' ')}` : ''
      }${passive ? ` ${passive.name}: ${passive.description}` : ''}${
        card.phase ? ` Phase 2: ${card.phase.name} — ${card.phase.text}` : ''
      }${card.enrage ? ` ${raidEnrageText(card.enrage)}` : ''}${matchupLabel} "${card.flavor}"`}
    >
      {foilOverlay}
      <div className="card__head">
        <div className="card__names">
          <div className="card__name-row">
            <RarityGem rarity={card.rarity} />
            <div className={nameClassName(card.name)}>{card.name}</div>
          </div>
          <div className="card__title">{card.title}</div>
        </div>
        <div className="card__hp">
          <b>{card.hp}</b>
          <span>HP</span>
        </div>
      </div>

      <div className="card__art">
        <Emblem name={card.emblem} className="card__emblem card__emblem--fallback" />
        <Portrait id={card.id} className="card__portrait" />
        <div className="card__art-shade" aria-hidden="true" />
        <div className="card__type">
          <TypeIcon type={card.type} size={9} /> {type.name}
        </div>
        {keywords.length > 0 && (
          <div className="card__keywords">
            {keywords.map((kw) => (
              <span
                key={kw}
                className={`keyword-chip keyword-chip--${kw}`}
                title={kw === 'battlecry' ? battlecryText(card) : KEYWORDS[kw].description}
              >
                {KEYWORDS[kw].short || KEYWORDS[kw].name}
              </span>
            ))}
          </div>
        )}
        {matchup && (
          <span
            className={`card__matchup card__matchup--${matchup}`}
            title={
              matchup === 'strong'
                ? `Strong vs ${matchupCard.name}: this boss deals ×2 damage to it.`
                : `Weak vs ${matchupCard.name}: this boss takes ×2 damage from it.`
            }
          >
            {matchup === 'strong' ? '▲ Strong' : '▼ Weak'}
          </span>
        )}
        {passive && (
          <span
            className="card__passive"
            title={`${passive.name}: ${passive.description}`}
          >
            {passive.glyph} {passive.name}
          </span>
        )}
      </div>

      <div className="card__attacks">
        {card.attacks.map((atk) => (
          <div className="attack-row" key={atk.name}>
            <CostPips cost={atk.cost} size={10} />
            <span className="atk-name">{atk.name}</span>
            <span className="atk-dmg">{atk.damage}</span>
          </div>
        ))}
      </div>

      <div className="card__foot">
        <span className="card__weak">
          <TypeIcon type={type.weak} size={9} /> Weak · {weak.name}
        </span>
        <span className="card__raid">{location}</span>
      </div>
    </button>
  );
}
