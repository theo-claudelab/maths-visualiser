import { createContext, useContext, useEffect, useRef } from 'react';

/**
 * Widgets change the question itself: moving a slider or choosing from a list rewrites what's in the search
 * box, and the answer follows from that. So typing, the controls and share links can never disagree.
 */
export const AskContext = createContext<(question: string) => void>(() => {});
export const useAsk = () => useContext(AskContext);

/** Space (or Enter from the search bar, which arrives as →) starts and stops whatever is on screen. */
export function useToggleKey(toggle: () => void, going: boolean) {
  const ref = useRef({ toggle, going });
  ref.current = { toggle, going };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (e.defaultPrevented || e.repeat || el?.closest('input, textarea, select, button, .topic-strip, [data-examples]')) return;
      if (e.key !== ' ' && !(e.key === 'ArrowRight' && !ref.current.going)) return;
      e.preventDefault();
      ref.current.toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Enter in the search bar, once there's something on screen for it to do. */
export function useEnter(go: (() => void) | null) {
  const ref = useRef(go);
  ref.current = go;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'ArrowRight' && !e.isTrusted && ref.current?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
