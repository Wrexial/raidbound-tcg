import { useEffect, useState } from 'react';
import { isSoundEnabled, setSoundEnabled, playSound } from '../audio.js';

export default function SoundToggle({ className = '' }) {
  const [enabled, setEnabled] = useState(() => isSoundEnabled());

  useEffect(() => {
    const sync = () => setEnabled(isSoundEnabled());
    window.addEventListener('raidbound:sound', sync);
    return () => window.removeEventListener('raidbound:sound', sync);
  }, []);

  function toggle() {
    const next = !enabled;
    setSoundEnabled(next);
    if (next) playSound('click');
  }

  return (
    <button
      type="button"
      className={`sound-toggle ${enabled ? '' : 'is-muted'} ${className}`.trim()}
      onClick={toggle}
      aria-label={enabled ? 'Mute sound effects' : 'Enable sound effects'}
      aria-pressed={enabled}
      title={enabled ? 'Sound on — click to mute' : 'Sound off — click to unmute'}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        {enabled ? (
          <>
            <path
              d="M16 8.5a5 5 0 0 1 0 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M18.5 6a8.5 8.5 0 0 1 0 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </>
        ) : (
          <path
            d="M16 9l5 6M21 9l-5 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
      </svg>
    </button>
  );
}
