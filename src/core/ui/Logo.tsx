/**
 * The name, with the logo as its A: a caret (^: "insert here" when typing, "to the power of" in maths)
 * finished off by a blinking cursor. public/icon.svg and apple-touch-icon.png have the same A on a tile.
 * It scales with the text size around it.
 */
export function Logo() {
  return (
    <span className="inline-block font-semibold tracking-tight whitespace-nowrap">
      <span className="sr-only">Asyou</span>
      <span aria-hidden>
        {/* As tall as a capital letter, sitting on the line */}
        <svg viewBox="10 11.5 44 41.5" className="mr-[0.03em] inline-block h-[0.74em] align-baseline">
          <path d="M14 49 32 15.5 50 49" fill="none" stroke="currentColor" strokeWidth={7.5} strokeLinecap="round" strokeLinejoin="round" />
          <rect className="logo-cursor" x="24.5" y="41.5" width="15" height="7.5" rx="3.75" fill="var(--cursor)" />
        </svg>
        syou
      </span>
    </span>
  );
}
