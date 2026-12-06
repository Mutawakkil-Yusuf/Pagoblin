/**
 * Bifolium mark: a single folded sheet (two leaves, centre crease) on a
 * dark tile, gold corner fold, offset page behind. No letterform needed —
 * the folded sheet is the gesture. Mature and legible from 16px to app icon.
 */
export function BifoliumMark({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Bifolium logo"
      className={className}
    >
      <rect x="3" y="3" width="58" height="58" rx="14" fill="#242424" stroke="#383838" />
      {/* offset page behind */}
      <path
        d="M17 15 L32 20 L47 15 V45 L32 50 L17 45 Z"
        transform="translate(5 5)"
        fill="none"
        stroke="#DFA01A"
        strokeOpacity="0.45"
        strokeWidth="2"
      />
      {/* folded sheet */}
      <path d="M17 15 L32 20 L47 15 V45 L32 50 L17 45 Z" fill="#EFE9DC" />
      {/* gold corner fold */}
      <path d="M40 17 L47 15 V22 Z" fill="#DFA01A" />
      {/* centre crease */}
      <path d="M32 20 V50" stroke="#B97E0A" strokeOpacity="0.55" strokeWidth="2" />
      {/* text lines, one per leaf */}
      <path d="M21 30 H28 M36 30 H43" stroke="#1B1712" strokeOpacity="0.35" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M21 38 H26 M36 38 H41" stroke="#1B1712" strokeOpacity="0.22" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

