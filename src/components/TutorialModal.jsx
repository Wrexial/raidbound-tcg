const WHEEL = 'Fire ▸ Frost ▸ Nature ▸ Shadow ▸ Arcane ▸ Fel ▸ Holy ▸ Physical ▸ Fire';

const QUICK_TIPS = [
  {
    glyph: '⟳',
    title: 'Your turn',
    text: 'Draw 1, channel 1 Might, play bosses or one spell — then attack. Attacking ends your turn.',
  },
  {
    glyph: '✦',
    title: 'Might stays put',
    text: 'Channelled Might stays on that boss and fuels its attacks. Retreating costs 1 Might.',
  },
  {
    glyph: '▸',
    title: 'Type matchups',
    text: 'Strong attacks deal double damage. Check the wheel below — cards list their weakness too.',
  },
  {
    glyph: '✹',
    title: 'Keywords & leaders',
    text: 'Boss keywords trigger automatically. Your Raid Leader power is free once per game.',
  },
];

/**
 * Compact Quick Start / post-tutorial recap. The full rules reference lives in
 * RulesModal (How to Play); this panel is intentionally skimmable.
 */
export default function TutorialModal({
  onClose,
  onStartBattle = null,
  onOpenRules = null,
  completed = false,
}) {
  return (
    <div
      className="modal tutorial-modal"
      role="dialog"
      aria-modal="true"
      aria-label={completed ? 'Tutorial complete' : 'Quick Start'}
    >
      <div className="modal__panel tutorial-panel tutorial-panel--quick">
        <div className="modal__head">
          <div>
            <div className="section-label">{completed ? 'Tutorial Complete' : 'Quick Start'}</div>
            <h2 className="modal__title">
              {completed ? "You're Ready to Raid!" : 'Raidbound in 30 Seconds'}
            </h2>
          </div>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
        </div>

        <p className="tutorial-body">
          {completed
            ? 'You channelled Might, benched a boss, used your Raid Leader and landed a super-effective hit. Here are the essentials to remember:'
            : 'Here is the short version before you jump into battle:'}
        </p>

        <div className="tutorial-quick-grid">
          {QUICK_TIPS.map((tip) => (
            <div className="tutorial-quick-tip" key={tip.title}>
              <span className="tutorial-quick-tip__glyph" aria-hidden="true">
                {tip.glyph}
              </span>
              <div className="tutorial-quick-tip__text">
                <b>{tip.title}</b>
                <span>{tip.text}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="tutorial-wheel">{WHEEL}</div>

        <div className="overlay__actions tutorial-actions">
          <div className="tutorial-actions__left">
            {onOpenRules && (
              <button type="button" className="btn btn--ghost" onClick={onOpenRules}>
                Full Rules
              </button>
            )}
          </div>
          <div className="tutorial-actions__right">
            {onStartBattle && (
              <button type="button" className="btn" onClick={onStartBattle}>
                {completed ? 'Replay Battle' : '⚔ Guided Battle'}
              </button>
            )}
            <button type="button" className="btn btn--primary" onClick={onClose}>
              {completed ? 'Start Raiding!' : 'Got it'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
