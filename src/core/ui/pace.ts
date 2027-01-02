/**
 * How fast everything behind the page drifts, from 0 (still) to 1. The page has to start again to change the region
 * (intro.ts), and nothing can move while it does, so the sky glides to a stop first and eases off again afterwards.
 */
const flipping = typeof document !== 'undefined' && document.documentElement.classList.contains('flip');
let [from, to, at, over] = flipping ? [0, 0, 0, 1] : [1, 1, 0, 1];
export function pace() {
  const p = Math.min(1, Math.max(0, (performance.now() - at) / over));
  return from + (to - from) * p * p * (3 - 2 * p);
}
export const paceTo = (next: number, ms: number) => void ([from, to, at, over] = [pace(), next, performance.now(), ms]);

/** Something to carry over when the page starts again. Taking it uses it up. */
export function keep(name: string, value: unknown) {
  try {
    sessionStorage.setItem(name, JSON.stringify(value));
  } catch {
    /* it starts afresh */
  }
}
export function take<T>(name: string): T | null {
  try {
    const kept = sessionStorage.getItem(name);
    sessionStorage.removeItem(name);
    return flipping && kept ? (JSON.parse(kept) as T) : null;
  } catch {
    return null;
  }
}
