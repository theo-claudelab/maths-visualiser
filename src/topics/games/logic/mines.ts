export interface Field {
  w: number;
  h: number;
  mines: number;
  /** Empty until the first square is opened, so that one is always safe. */
  at: number[];
  open: number[];
  flags: number[];
}
export const LEVELS = { easy: { w: 9, h: 9, mines: 10 }, medium: { w: 12, h: 14, mines: 26 }, hard: { w: 14, h: 20, mines: 52 } };
export type Level = keyof typeof LEVELS;
export const newField = (l: Level): Field => ({ ...LEVELS[l], at: [], open: [], flags: [] });

export function around(f: Pick<Field, 'w' | 'h'>, i: number): number[] {
  const [x, y] = [i % f.w, Math.floor(i / f.w)];
  const out: number[] = [];
  for (let b = Math.max(0, y - 1); b <= Math.min(f.h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(f.w - 1, x + 1); a++) if (a !== x || b !== y) out.push(b * f.w + a);
  return out;
}
export const count = (f: Field, i: number) => around(f, i).filter((k) => f.at.includes(k)).length;
export const lost = (f: Field) => f.open.some((i) => f.at.includes(i));
export const won = (f: Field) => f.at.length > 0 && !lost(f) && f.open.length === f.w * f.h - f.mines;

/** Opens a square, and everything next to it when none of its neighbors are mines. */
export function openAt(f: Field, i: number, rand: () => number = Math.random): Field {
  if (lost(f) || won(f) || f.flags.includes(i)) return f;
  let at = f.at;
  if (!at.length) {
    // The first one opens up some room, not just itself
    const keep = new Set([i, ...around(f, i)]);
    const places = Array.from({ length: f.w * f.h }, (_, k) => k).filter((k) => !keep.has(k));
    for (let k = places.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [places[k], places[j]] = [places[j], places[k]]; }
    at = places.slice(0, f.mines);
  }
  let g = { ...f, at };
  // On a number with all its flags down, open the rest around it
  const from = f.open.includes(i) ? (around(f, i).filter((k) => f.flags.includes(k)).length === count(g, i) ? around(f, i).filter((k) => !f.flags.includes(k) && !f.open.includes(k)) : []) : [i];
  if (!from.length) return f;
  const open = new Set(f.open);
  const todo = [...from];
  while (todo.length) {
    const k = todo.pop()!;
    if (open.has(k) || g.flags.includes(k)) continue;
    open.add(k);
    if (!at.includes(k) && count(g, k) === 0) todo.push(...around(g, k));
  }
  g = { ...g, open: [...open] };
  return g;
}
export const flag = (f: Field, i: number): Field => (f.open.includes(i) || lost(f) || won(f) ? f : { ...f, flags: f.flags.includes(i) ? f.flags.filter((k) => k !== i) : [...f.flags, i] });
