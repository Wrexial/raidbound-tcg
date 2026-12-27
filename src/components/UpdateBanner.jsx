import { useEffect, useState } from 'react';

export default function UpdateBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onUpdate = () => setVisible(true);
    window.addEventListener('raidbound:update', onUpdate);
    return () => window.removeEventListener('raidbound:update', onUpdate);
  }, []);

  if (!visible) return null;
  return (
    <div className="update-banner" role="status">
      <span>✨ A new version of Raidbound is available.</span>
      <button
        type="button"
        className="btn btn--primary"
        onClick={() => window.location.reload()}
      >
        Reload
      </button>
      <button
        type="button"
        className="btn btn--ghost"
        onClick={() => setVisible(false)}
        aria-label="Dismiss update notice"
      >
        Later
      </button>
    </div>
  );
}
