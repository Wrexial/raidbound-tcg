import { useState } from 'react';
import { Emblem } from './icons.jsx';

/**
 * WoW spell icon image (public/spells/<id>.png).
 * Falls back to the card's SVG emblem if the image is missing or fails to load.
 */
export function SpellIcon({ id, emblem, className = '', fallbackClassName = '' }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <Emblem name={emblem} className={fallbackClassName} />;
  }

  return (
    <img
      className={className}
      src={`/spells/${id}.png`}
      alt=""
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}
