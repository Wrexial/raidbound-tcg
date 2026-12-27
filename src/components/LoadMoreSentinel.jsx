import { useEffect, useRef } from 'react';

/**
 * Invisible-ish bottom sentinel that triggers the next batch when it scrolls
 * near the viewport. Keeps long grids fast without showing a "Load more" button.
 */
export default function LoadMoreSentinel({ onVisible, label = 'Loading more cards…' }) {
  const ref = useRef(null);
  const onVisibleRef = useRef(onVisible);
  onVisibleRef.current = onVisible;

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof onVisibleRef.current !== 'function') return undefined;
    const trigger = () => onVisibleRef.current?.();
    if (typeof IntersectionObserver === 'undefined') {
      trigger();
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) trigger();
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [label]);

  return (
    <div ref={ref} className="collection-sentinel" role="status" aria-live="polite">
      {label}
    </div>
  );
}
