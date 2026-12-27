import { MISSING_PORTRAITS } from '../data/missingPortraits.js';

/**
 * Boss portrait image (public/portraits/<id>.jpg).
 * If an image is missing, the underlying SVG emblem fallback shows through
 * (and we skip the request entirely for known missing portraits).
 */
export function Portrait({ id, className = '', alt = '' }) {
  const baseId = id.startsWith('elite-')
    ? id.slice(6)
    : id.startsWith('raid-')
      ? id.slice(5)
      : id;
  if (MISSING_PORTRAITS.has(baseId)) return null;
  return (
    <img
      className={className}
      src={`/portraits/${baseId}.jpg`}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  );
}
