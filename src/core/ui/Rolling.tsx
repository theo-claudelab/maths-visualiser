import { useRef } from 'react';

const LONG = 18;

/**
 * Text that moves when it changes. Numbers roll over one digit at a time, like a clock; words come into focus.
 * Only what changed moves, counting from the right, so 9:59 to 10:00 behaves like the real thing.
 */
export function Rolling({ children }: { children: string | number }) {
  const text = String(children);
  const seen = useRef({ now: text, was: '' });
  if (seen.current.now !== text) seen.current = { now: text, was: seen.current.now };
  if (!/\d/.test(text) || text.length > LONG) return <span key={text} className="focus-in">{text}</span>;
  const { was } = seen.current;
  let at = 0;
  return (
    <>
      <span className="sr-only select-none">{text}</span>
      <span aria-hidden>
        {/* Each word is kept in one piece, so a line never breaks in the middle of a number */}
        {text.split(/(\s+)/).map((word, w) => {
          const start = at;
          at += word.length;
          if (!word.trim()) return word;
          return (
            <span key={w} className="inline-block whitespace-nowrap">
              {[...word].map((c, i) => {
                const place = text.length - start - i;
                const old = was[was.length - place] ?? '';
                return (
                  <span key={`${place}${c}`} className="roll" data-was={old === c ? '' : old}>
                    <span className="roll-in" style={was ? undefined : { animationDelay: `${Math.min(start + i, 12) * 28}ms` }}>{c}</span>
                  </span>
                );
              })}
            </span>
          );
        })}
      </span>
    </>
  );
}

/** Rolls plain text and numbers, and leaves anything fancier alone. */
export const rolled = (v: React.ReactNode) => (typeof v === 'string' || typeof v === 'number' ? <Rolling>{v}</Rolling> : v);
