import { MISSING_PORTRAITS } from '../data/missingPortraits.js';

/**
 * Boss portrait image (public/portraits/<id>.jpg).
 * If an image is missing, the underlying SVG emblem fallback shows through
 * (and we skip the request entirely for known missing portraits).
 */
export function Portrait({ id, className = '', alt = '' }) {
  if (MISSING_PORTRAITS.has(id)) return null;
  return (
    <img
      className={className}
      src={`/portraits/${id}.jpg`}
      alt={alt}
      loading="lazy"
      draggable={false}
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  );
}
