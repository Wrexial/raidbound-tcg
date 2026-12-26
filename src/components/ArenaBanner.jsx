import { TYPES } from '../data/cards.js';
import { TypeIcon } from './icons.jsx';

export default function ArenaBanner({ arena, owner = 'Battle Arena' }) {
  const type = TYPES[arena.type];
  return (
    <div
      className="arena-banner"
      style={{ '--tc': type.color, '--tc2': type.color2 }}
      title={arena.flavor}
    >
      <div className="arena-banner__label">{owner}</div>
      <div className="arena-banner__main">
        <span className="arena-banner__icon">
          <TypeIcon type={arena.type} size={16} />
        </span>
        <div className="arena-banner__info">
          <div className="arena-banner__name">
            {arena.name}
            <span className="arena-banner__type">{type.name}</span>
          </div>
          <div className="arena-banner__text">{arena.text}</div>
        </div>
      </div>
    </div>
  );
}
