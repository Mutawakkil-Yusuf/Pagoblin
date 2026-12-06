/**
 * Pagoblin mark (mature): a document page on a dark tile, gold folded
 * corner, geometric P drawn on the sheet, one offset page behind.
 * No mascot features — built to sit next to serious tool brands at 16–64px.
 * Used by the landing shell and footer in place of the older head mark.
 */
export function PagoblinMark({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Pagoblin logo"
      className={className}
    >
      <rect x="3" y="3" width="58" height="58" rx="14" fill="#242424" stroke="#383838" />
      {/* offset page behind */}
      <path
        d="M24 13h19l9 9v29a4 4 0 01-4 4H24a4 4 0 01-4-4V17a4 4 0 014-4z"
        fill="none"
        stroke="#DFA01A"
        strokeOpacity="0.45"
        strokeWidth="2"
      />
      {/* front page */}
      <path d="M18 11h19l9 9v29a4 4 0 01-4 4H18a4 4 0 01-4-4V15a4 4 0 014-4z" fill="#EFE9DC" />
      {/* gold folded corner */}
      <path d="M37 11l9 9h-6a3 3 0 01-3-3z" fill="#DFA01A" />
      {/* geometric P */}
      <path
        d="M23 42V24h6.5a6 6 0 010 12H23"
        fill="none"
        stroke="#1B1712"
        strokeWidth="4.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
