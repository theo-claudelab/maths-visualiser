import { storedList } from '@/core/stored';

/** A question on the start page, with your own name for it if you've given one ("Mum's birthday"). */
export interface Pin {
  q: string;
  name?: string;
}
export const DEFAULT: Pin[] = [{ q: 'time' }, { q: 'today' }, { q: 'new year' }, { q: 'moon phase' }];
const list = storedList<Pin>('pins', DEFAULT);
export const pinList = list;
export const usePins = list.use;
export const setPins = list.set;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const isPinned = (pins: Pin[], q: string) => pins.some((p) => same(p.q, q));
export const togglePin = (q: string) => list.set(isPinned(list.get(), q) ? list.get().filter((p) => !same(p.q, q)) : [...list.get(), { q: q.trim() }]);
export const unpin = (i: number) => list.set(list.get().filter((_, k) => k !== i));
export const renamePin = (i: number, name: string) => list.set(list.get().map((p, k) => (k === i ? { q: p.q, ...(name.trim() && { name }) } : p)));
/** Move one along by `by` places. */
export function moved(pins: Pin[], i: number, by: number): Pin[] {
  const to = i + by;
  if (to < 0 || to >= pins.length) return pins;
  const out = pins.filter((_, k) => k !== i);
  out.splice(to, 0, pins[i]);
  return out;
}
export const movePin = (i: number, by: number) => list.set(moved(list.get(), i, by));
