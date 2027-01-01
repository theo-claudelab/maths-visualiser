import { useEffect, useRef, useState } from 'react';

const SHOW = 130; // ms before it starts to show, so that a tap doesn't flash
export const HOLD = 420; // ms from then
const SLIP = 10; // px it can move and still be a hold

/**
 * Holding down on the search bar, with a finger or a mouse. Says how big the bar is while it's being held, for the
 * line that runs round it. The buttons in it are left alone, and so is text that's being edited on a touch screen,
 * where holding already selects it.
 */
export function useHold(box: React.RefObject<HTMLElement | null>, input: React.RefObject<HTMLInputElement | null>, done: () => void) {
  const [held, setHeld] = useState<{ w: number; h: number } | null>(null);
  const then = useRef(done);
  then.current = done;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let timers: number[] = [];
    let from: { x: number; y: number } | null = null;
    let tap = false;
    const stop = () => {
      timers.forEach(clearTimeout);
      timers = [];
      from = null;
      setHeld(null);
    };
    const start = (x: number, y: number) => {
      stop();
      from = { x, y };
      timers = [
        window.setTimeout(() => setHeld({ w: el.offsetWidth, h: el.offsetHeight }), SHOW),
        window.setTimeout(() => {
          stop();
          tap = false;
          navigator.vibrate?.(12);
          then.current();
        }, SHOW + HOLD),
      ];
    };
    const slip = (x: number, y: number) => {
      if (!from || Math.hypot(x - from.x, y - from.y) <= SLIP) return;
      tap = false;
      stop();
    };
    const ours = (e: Event) => !(e.target as Element).closest('button');

    const touchStart = (e: TouchEvent) => {
      if (!ours(e) || e.touches.length > 1) return stop();
      const field = input.current;
      const inField = e.target === field;
      if (inField && document.activeElement === field && field!.value) return;
      // Keeps the phone's own magnifier and menu away. It also stops the tap from reaching the box, so that's done by hand below
      tap = inField;
      if (inField) e.preventDefault();
      start(e.touches[0].clientX, e.touches[0].clientY);
    };
    const touchMove = (e: TouchEvent) => slip(e.touches[0].clientX, e.touches[0].clientY);
    const touchEnd = () => {
      if (tap && from) {
        const field = input.current!;
        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
      }
      tap = false;
      stop();
    };
    const down = (e: PointerEvent) => e.pointerType !== 'touch' && e.button === 0 && ours(e) && start(e.clientX, e.clientY);
    const move = (e: PointerEvent) => e.pointerType !== 'touch' && slip(e.clientX, e.clientY);
    const up = (e: PointerEvent) => e.pointerType !== 'touch' && stop();
    const menu = (e: Event) => from && e.preventDefault();
    el.addEventListener('touchstart', touchStart, { passive: false });
    el.addEventListener('touchmove', touchMove, { passive: true });
    el.addEventListener('touchend', touchEnd);
    el.addEventListener('touchcancel', stop);
    el.addEventListener('pointerdown', down);
    el.addEventListener('contextmenu', menu);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      stop();
      el.removeEventListener('touchstart', touchStart);
      el.removeEventListener('touchmove', touchMove);
      el.removeEventListener('touchend', touchEnd);
      el.removeEventListener('touchcancel', stop);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('contextmenu', menu);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [box, input]);
  return held;
}
