import { useEffect, useRef, useState } from 'react';
import {
  getAudioSettings,
  setSfxVolume,
  setMusicVolume,
  setMusicEnabled,
  isSoundEnabled,
  setSoundEnabled,
  playSound,
} from '../audio.js';

export default function AudioSettings({ className = '' }) {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(() => getAudioSettings());
  const [muted, setMuted] = useState(() => !isSoundEnabled());
  const panelRef = useRef(null);

  useEffect(() => {
    const sync = () => {
      setSettings(getAudioSettings());
      setMuted(!isSoundEnabled());
    };
    window.addEventListener('raidbound:audio-settings', sync);
    window.addEventListener('raidbound:sound', sync);
    return () => {
      window.removeEventListener('raidbound:audio-settings', sync);
      window.removeEventListener('raidbound:sound', sync);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  function toggleMute() {
    const next = muted;
    setSoundEnabled(next);
    setMuted(!next);
    if (next) playSound('click');
  }

  return (
    <div className={`audio-settings ${className}`.trim()} ref={panelRef}>
      <button
        type="button"
        className={`sound-toggle audio-settings__btn ${muted ? 'is-muted' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label="Audio settings"
        aria-expanded={open}
        title="Audio settings — volume & ambient music"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
          <path d="M16 9h5M16 12h5M16 15h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="audio-panel" role="dialog" aria-label="Audio settings">
          <div className="audio-panel__title">Audio</div>
          <button
            type="button"
            className={`btn audio-panel__mute ${muted ? 'is-muted' : ''}`}
            onClick={toggleMute}
          >
            {muted ? '🔇 Sound muted — unmute' : '🔊 Sound on — mute all'}
          </button>
          <label className="audio-row">
            <span>SFX volume</span>
            <span className="audio-row__value">{Math.round(settings.sfxVolume * 100)}%</span>
            <input
              type="range"
              min="0"
              max="100"
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) => {
                setSfxVolume(Number(e.target.value) / 100);
                setSettings(getAudioSettings());
              }}
            />
          </label>
          <label className="audio-row">
            <span className="audio-row__head">
              <span>Ambient music</span>
              <button
                type="button"
                className={`btn audio-panel__toggle ${settings.musicEnabled ? 'btn--active' : ''}`}
                onClick={() => {
                  setMusicEnabled(!settings.musicEnabled);
                  setSettings(getAudioSettings());
                }}
              >
                {settings.musicEnabled ? 'On' : 'Off'}
              </button>
            </span>
            <span className="audio-row__value">{Math.round(settings.musicVolume * 100)}%</span>
            <input
              type="range"
              min="0"
              max="100"
              value={Math.round(settings.musicVolume * 100)}
              onChange={(e) => {
                setMusicVolume(Number(e.target.value) / 100);
                setSettings(getAudioSettings());
              }}
            />
          </label>
          <p className="audio-panel__note">Audio settings are saved on this device.</p>
        </div>
      )}
    </div>
  );
}
