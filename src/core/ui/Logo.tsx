/**
 * A caret (^: "insert here" when typing, "to the power of" in maths) made into an A by a blinking cursor.
 * The same drawing is in public/icon.svg, and as a picture in public/apple-touch-icon.png.
 */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className="shrink-0">
      <defs>
        <linearGradient id="logo" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#6462f5" />
          <stop offset="1" stopColor="#3b2fb8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#logo)" />
      <path d="M14 49 32 15.5 50 49" fill="none" stroke="#fff" strokeWidth={7.5} strokeLinecap="round" strokeLinejoin="round" />
      <rect className="logo-cursor" x="24.5" y="41.5" width="15" height="7.5" rx="3.75" fill="#5eead4" />
    </svg>
  );
}
