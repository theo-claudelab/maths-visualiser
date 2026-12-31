import { useEffect, useRef } from 'react';

/**
 * Hands key presses to a game before the page's own shortcuts see them. The handler says whether it used the key.
 * With `arrows`, an arrow key starts the game even while the cursor is still in the search box.
 */
export function useGameKeys(press: (key: string, e: KeyboardEvent) => boolean, arrows = false) {
  const ref = useRef(press);
  ref.current = press;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      // The game's name has probably just been typed in the box: Enter there hands the keyboard over
      if (el?.closest('input, textarea, select')) {
        if (arrows && e.key.startsWith('Arrow') && el.closest('[aria-label^="Ask"]')) el.blur();
        else {
          if (e.key === 'Enter') e.preventDefault(), el.blur();
          return;
        }
      }
      else if (el?.closest('.topic-strip, [data-examples], [role=tablist]') || (el?.closest('button, a') && (e.key === 'Enter' || e.key === ' ') && !el.closest('[data-game]'))) return;
      if (!ref.current(e.key, e)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}
export const ARROWS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' } as const;
/** 1:05 */
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Counts seconds while `going`, starting from `from`. Calls back once a second. */
export function useSeconds(going: boolean, tick: () => void) {
  const ref = useRef(tick);
  ref.current = tick;
  useEffect(() => {
    if (!going) return;
    const id = setInterval(() => !document.hidden && ref.current(), 1000);
    return () => clearInterval(id);
  }, [going]);
}
