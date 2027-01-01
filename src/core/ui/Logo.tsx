/**
 * The name, with the logo as its A: a caret (^: "insert here" when typing, "to the power of" in math)
 * with a cursor for its bar. public/icon.svg and apple-touch-icon.png have the same A on a tile, and
 * index.html has a copy of the whole name for the opening animation.
 * It scales with the text size around it.
 */
export function Logo({ wearing, over, ink }: { /** Something extra on the A, for the time of year. */ wearing?: React.ReactNode; /** Drawn over the rest, from where the s starts. What's in it stands in for the o. */ over?: React.ReactNode; /** Colors for A, s, y and u. */ ink?: readonly string[] }) {
  const letter = (l: string, i: number) => <span key={l} data-letter className={`inline-block${l === 'o' && over ? ' doodled' : ''}`} style={ink && l !== 'o' ? { color: ink[i] } : undefined}>{l}</span>;
  return (
    <span data-logo className="inline-block font-semibold tracking-tight whitespace-nowrap">
      <span className="sr-only">Asyou</span>
      <span aria-hidden>
        {/* As tall as a capital letter, sitting on the line */}
        <svg viewBox="10 11.5 44 41.5" data-letter style={ink && { color: ink[0] }} className="mr-[0.03em] inline-block h-[0.74em] overflow-visible align-baseline">
          <path d="M14 49 32 15.5 50 49" fill="none" stroke="currentColor" strokeWidth={7.5} strokeLinecap="round" strokeLinejoin="round" />
          <rect x="24.5" y="41.5" width="15" height="7.5" rx="3.75" fill="var(--cursor)" className="transition-[fill] duration-500" />
          {wearing}
        </svg>
        {over}
        {['s', 'y', 'o', 'u'].map((l, i) => letter(l, [1, 2, 0, 3][i]))}
      </span>
    </span>
  );
}
