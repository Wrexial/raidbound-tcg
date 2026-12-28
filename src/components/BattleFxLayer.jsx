// ---------------------------------------------------------------------------
// Raidbound TCG — global battle callouts, KO flash and turn banner
// ---------------------------------------------------------------------------

const ABILITY_GLYPHS = {
  attack: '⚔',
  spell: '✦',
  leader: '★',
};

export default function BattleFxLayer({ callouts = [], turnBanner = null }) {
  const koCallouts = callouts.filter((ev) => ev.type === 'ko');
  const abilityCallouts = callouts.filter((ev) => ev.type === 'ability');
  const latestKo = koCallouts[koCallouts.length - 1];

  return (
    <>
      {turnBanner && (
        <div
          key={turnBanner.fxId}
          className={`turn-banner turn-banner--${turnBanner.side}`}
          role="status"
        >
          <span>{turnBanner.side === 'player' ? 'Your Turn' : "Opponent's Turn"}</span>
          <b>Turn {turnBanner.turn}</b>
        </div>
      )}

      <div className="battle-fx-layer" aria-live="polite">
        {abilityCallouts.map((ev) => (
          <div
            key={ev.fxId}
            className={`battle-callout battle-callout--${ev.variant || 'spell'}`}
          >
            <span className="battle-callout__glyph" aria-hidden="true">
              {ABILITY_GLYPHS[ev.variant] || '✦'}
            </span>
            <span className="battle-callout__text">{ev.name}</span>
          </div>
        ))}
        {koCallouts.map((ev) => (
          <div key={ev.fxId} className="battle-callout battle-callout--ko">
            <span className="battle-callout__glyph" aria-hidden="true">
              ☠
            </span>
            <div className="battle-callout__text">
              <b>{ev.name || 'Boss'} defeated!</b>
              {ev.damageAmount != null && (
                <small>
                  -{ev.damageAmount} HP{ev.strong ? ' · super effective' : ''}
                </small>
              )}
            </div>
          </div>
        ))}
      </div>

      {latestKo && (
        <div
          key={`ko-flash-${latestKo.fxId}`}
          className="battle-ko-flash"
          aria-hidden="true"
        />
      )}
    </>
  );
}
