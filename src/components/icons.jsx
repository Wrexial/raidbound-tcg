// ---------------------------------------------------------------------------
// Raidbound TCG — SVG glyphs (types, Might, boss emblems)
// ---------------------------------------------------------------------------

import { RARITIES } from '../data/cards.js';

export function MightIcon({ size = 12, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M13.6 1.4 4.2 13.2h5.4L8.2 22.6 17.8 10h-5.4z" fill="currentColor" />
    </svg>
  );
}

const TYPE_GLYPHS = {
  fire: (
    <path d="M12 1.8c2.1 5 7 7 6.1 13-.8 4.2-3.2 7.2-6.1 7.2S6.7 19 5.9 14.8c-.6-4.1 3-4.5 4-8.3 1 2.3 2 .3 2.1-5.3z" />
  ),
  frost: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M12 2.2v19.6M3.5 7.1l17 9.8M20.5 7.1l-17 9.8M9 4.2l3 2 3-2M9 19.8l3-2 3 2" />
    </g>
  ),
  nature: <path d="M12 2c6.2 4.2 7 11.2 0 20C5 13.2 5.8 6.2 12 2z" />,
  shadow: <path d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8z" />,
  arcane: <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />,
  fel: (
    <path d="M4 4.6c3 1 5.2 3 6.2 5.2h3.6c1-2.2 3.2-4.2 6.2-5.2-.9 2.8-1 5-.1 7.2-1 5-4.2 8.6-7.9 8.6s-6.9-3.6-7.9-8.6c.9-2.2.8-4.4-.1-7.2z" />
  ),
  holy: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path
        d="M12 1.5v3.4M12 19.1v3.4M1.5 12h3.4M19.1 12h3.4M4.6 4.6l2.4 2.4M17 17l2.4 2.4M19.4 4.6 17 7M7 17l-2.4 2.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  physical: (
    <path d="M12 1.6l3 3v7.9l2.9 2.9-1.4 1.4-3.5-3.5v6.5h2v2H9v-2h2v-6.5l-3.5 3.5-1.4-1.4L9 12.5V4.6z" />
  ),
};

export function TypeIcon({ type, size = 14, className = '' }) {
  const glyph = TYPE_GLYPHS[type];
  if (!glyph) return null;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {glyph}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Boss emblems — drawn in a 100x100 viewBox
// ---------------------------------------------------------------------------

const EMBLEMS = {
  flame: (
    <>
      <path
        d="M50 6c7 18 26 26 23 50-2 20-13 36-23 38-10-2-21-18-23-38-2-14 8-18 11-32 5 8 8-2 12-18z"
        fill="currentColor"
      />
      <path
        d="M50 54c5 8 10 12 7 22-2 7-5 10-7 10-4 0-7-4-7-10 0-8 5-10 7-22z"
        fill="rgba(8,6,18,0.5)"
      />
    </>
  ),
  dragon: (
    <>
      <path
        d="M12 78C22 42 48 20 88 16c-16 14-24 26-24 40-8-12-18-16-26-12 6 10 6 20 2 30-6-12-14-16-22-14l4 18z"
        fill="currentColor"
      />
      <circle cx="62" cy="36" r="3.5" fill="rgba(8,6,18,0.6)" />
    </>
  ),
  crown: (
    <>
      <path d="M18 72 13 32l21 17 16-31 16 31 21-17-5 40z" fill="currentColor" />
      <rect x="17" y="77" width="66" height="9" rx="3" fill="currentColor" />
      <circle cx="50" cy="56" r="4" fill="rgba(8,6,18,0.5)" />
    </>
  ),
  skull: (
    <>
      <path
        d="M50 10c-22 0-34 16-34 35 0 12 6 21 14 25v16c0 4 3 6 8 6h24c5 0 8-2 8-6V70c8-4 14-13 14-25 0-19-12-35-34-35z"
        fill="currentColor"
      />
      <circle cx="37" cy="47" r="8" fill="rgba(8,6,18,0.65)" />
      <circle cx="63" cy="47" r="8" fill="rgba(8,6,18,0.65)" />
      <path d="M50 56l-5 10h10z" fill="rgba(8,6,18,0.65)" />
      <path
        d="M43 78v10M50 78v10M57 78v10"
        stroke="rgba(8,6,18,0.65)"
        strokeWidth="3"
      />
    </>
  ),
  trident: (
    <>
      <path
        d="M50 14v76M28 28v18c0 12 10 20 22 20s22-8 22-20V28M38 88h24"
        stroke="currentColor"
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M50 8l-7 12h14z" fill="currentColor" />
      <path
        d="M28 32l-7 8M28 32l7 8M72 32l-7 8M72 32l7 8"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  eye: (
    <>
      <path d="M8 50c16-24 68-24 84 0-16 24-68 24-84 0z" fill="currentColor" />
      <circle cx="50" cy="50" r="15" fill="rgba(8,6,18,0.85)" />
      <circle cx="50" cy="50" r="5.5" fill="currentColor" />
    </>
  ),
  tentacle: (
    <>
      <path
        d="M50 50c0-14 16-14 16 0 0 18-24 26-36 12C16 46 28 22 50 20c24-2 38 18 36 38"
        stroke="currentColor"
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="76" cy="76" r="5" fill="currentColor" />
      <circle cx="32" cy="80" r="4" fill="currentColor" opacity="0.7" />
    </>
  ),
  void: (
    <>
      <path
        d="M50 50c0-16 18-16 18 0 0 20-28 30-40 14C14 46 28 20 52 18c26-2 40 20 36 42"
        stroke="currentColor"
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="50" cy="50" r="5" fill="currentColor" />
      <circle cx="22" cy="74" r="4" fill="currentColor" opacity="0.7" />
      <circle cx="82" cy="28" r="4" fill="currentColor" opacity="0.7" />
    </>
  ),
  blood: (
    <>
      <path
        d="M50 8s32 38 32 56c0 18-14 30-32 30S18 82 18 64C18 46 50 8 50 8z"
        fill="currentColor"
      />
      <path
        d="M38 62c0 10 6 18 16 18"
        stroke="rgba(8,6,18,0.4)"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  storm: <path d="M58 6 22 54h24l-8 40 40-50H54z" fill="currentColor" />,
  spider: (
    <>
      <ellipse cx="50" cy="60" rx="15" ry="20" fill="currentColor" />
      <circle cx="50" cy="35" r="9" fill="currentColor" />
      <path
        d="M37 52 16 38M36 62 12 62M38 70 18 84M63 52l21-14M64 62h24M62 70l20 14M38 46 24 24M62 46l14-22"
        stroke="currentColor"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  leaf: (
    <>
      <path d="M50 8c28 18 34 50 0 82C16 58 22 26 50 8z" fill="currentColor" />
      <path
        d="M50 24v54M50 44 36 36M50 56l16-10M50 68l-12-6"
        stroke="rgba(8,6,18,0.5)"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  axe: (
    <>
      <path
        d="M50 12v76M32 84h36"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M50 18C30 18 14 32 16 50l22-8zM50 18c20 0 36 14 34 32l-22-8z" fill="currentColor" />
    </>
  ),
  chalice: (
    <>
      <path d="M26 14h48c0 26-10 42-24 44-14-2-24-18-24-44z" fill="currentColor" />
      <path
        d="M50 58v26M34 88h32"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  star: (
    <>
      <path d="M50 4l8 34 34 12-34 12-8 34-8-34L8 50l34-12z" fill="currentColor" />
      <circle cx="50" cy="50" r="5" fill="rgba(8,6,18,0.5)" />
    </>
  ),
  rune: (
    <>
      <circle cx="50" cy="50" r="34" stroke="currentColor" strokeWidth="7" fill="none" />
      <path
        d="M50 24l18 46H32z"
        stroke="currentColor"
        strokeWidth="6"
        fill="none"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="50" r="4" fill="currentColor" />
    </>
  ),
  sun: (
    <>
      <circle cx="50" cy="50" r="19" fill="currentColor" />
      <path
        d="M50 7v13M50 80v13M7 50h13M80 50h13M20 20l9 9M71 71l9 9M80 20l-9 9M29 71l-9 9"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  glaive: (
    <>
      <path
        d="M12 70C22 34 52 14 88 12c-24 14-40 32-46 56 8-4 16-4 24 0-12 12-34 16-54 2z"
        fill="currentColor"
      />
      <path d="M30 76l12 12" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  demon: (
    <>
      <path
        d="M50 26c-20 0-32 16-32 34 0 18 14 30 32 30s32-12 32-30c0-18-12-34-32-34z"
        fill="currentColor"
      />
      <path
        d="M32 34C16 30 10 16 14 6c10 6 20 16 24 24zM68 34c16-4 22-18 18-28-10 6-20 16-24 24z"
        fill="currentColor"
      />
      <path
        d="M35 58c5-6 11-4 11 4M65 58c-5-6-11-4-11 4"
        stroke="rgba(8,6,18,0.6)"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  snowflake: (
    <g stroke="currentColor" strokeWidth="7" strokeLinecap="round" fill="none">
      <path d="M50 8v84M14 29l72 42M86 29 14 71" />
      <path
        d="M50 22 38 12M50 22l12-10M50 78l-12 10M50 78l12 10M26 40l-14-2M26 40l2-14M74 40l14-2M74 40l-2-14M26 60l-14 2M26 60l2 14M74 60l14 2M74 60l-2 14"
        strokeWidth="5"
      />
    </g>
  ),
  arrow: (
    <>
      <path d="M16 84 80 20" stroke="currentColor" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M86 14 58 21 79 42z" fill="currentColor" />
      <path
        d="M16 84 10 66M16 84l18-6M20 80l-2-12"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  potion: (
    <>
      <path
        d="M40 10h20v10h-4l12 26a24 24 0 1 1-36 0l12-26h-4z"
        fill="currentColor"
      />
      <path d="M28 58a22 22 0 0 0 14 24h16a22 22 0 0 0 14-24z" fill="rgba(8,6,18,0.4)" />
    </>
  ),
  shadowbolt: <path d="M66 8 24 52h22l-12 40 44-52H54z" fill="currentColor" />,
};

export function Emblem({ name, className = '' }) {
  const content = EMBLEMS[name] || EMBLEMS.star;
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      {content}
    </svg>
  );
}

export function CoinIcon({ size = 16, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <circle cx="12" cy="12" r="7" fill="none" stroke="rgba(46, 27, 5, 0.55)" strokeWidth="1.6" />
      <path
        d="M12 6.5 13.7 10.3 17.8 10.8 14.7 13.5 15.6 17.6 12 15.6 8.4 17.6 9.3 13.5 6.2 10.8 10.3 10.3z"
        fill="rgba(46, 27, 5, 0.68)"
      />
    </svg>
  );
}

export function DustIcon({ size = 16, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 2l2.8 6.6L22 11l-7.2 2.4L12 22l-2.8-8.6L2 11l7.2-2.4z" fill="currentColor" />
      <circle cx="19.5" cy="4.5" r="1.5" fill="currentColor" />
      <circle cx="4.5" cy="18.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function RarityGem({ rarity, withLabel = false }) {
  const r = RARITIES[rarity];
  if (!r) return null;
  return (
    <span className="rarity-gem-wrap" title={r.name}>
      <span className="rarity-gem" style={{ '--rc': r.color, '--rglow': r.glow }} />
      {withLabel && (
        <span className="rarity-label" style={{ color: r.color }}>
          {r.name}
        </span>
      )}
    </span>
  );
}
