/**
 * Boss portrait image (public/portraits/<id>.jpg).
 * If an image is ever missing, it hides itself so the underlying SVG emblem
 * fallback shows through.
 */
export function Portrait({ id, className = '', alt = '' }) {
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
