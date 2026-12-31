export type Op = '+' | '−' | '×' | '÷';
export interface Tile {
  id: number;
  value: number;
}
export interface Puzzle {
  numbers: number[];
  target: number;
}
export interface Line {
  a: number;
  op: Op;
  b: number;
  is: number;
}

/** Random numbers that come out the same for the same seed, so everyone gets the same puzzle each day. */
export function seeded(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Whole numbers above 0 only, all the way through. */
export function work(a: number, op: Op, b: number): number | null {
  const v = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
  return Number.isInteger(v) && v > 0 ? v : null;
}

/** A way to make the target exactly, using as few numbers as possible. */
export function solve(numbers: number[], target: number): Line[] | null {
  let best: Line[] | null = null;
  const seen = new Map<string, number>();
  const go = (have: number[], lines: Line[]) => {
    if (have.includes(target)) {
      if (!best || lines.length < best.length) best = lines;
      return;
    }
    if (have.length < 2 || (best && lines.length + 1 >= best.length)) return;
    const key = [...have].sort((x, y) => x - y).join();
    const before = seen.get(key);
    if (before !== undefined && before <= lines.length) return;
    seen.set(key, lines.length);
    for (let i = 0; i < have.length; i++)
      for (let j = i + 1; j < have.length; j++) {
        const [a, b] = have[i] >= have[j] ? [have[i], have[j]] : [have[j], have[i]];
        const rest = have.filter((_, k) => k !== i && k !== j);
        for (const op of ['+', '−', '×', '÷'] as const) {
          const v = work(a, op, b);
          // Pointless steps: times or divided by 1, or getting back what you started with
          if (v === null || ((op === '×' || op === '÷') && b === 1) || (op === '−' && v === b)) continue;
          go([...rest, v], [...lines, { a, op, b, is: v }]);
        }
      }
  };
  go(numbers, []);
  return best;
}

const pick = <T,>(from: T[], n: number, rand: () => number) => {
  const pool = [...from];
  return Array.from({ length: n }, () => pool.splice(Math.floor(rand() * pool.length), 1)[0]);
};
const BIG = [25, 50, 75, 100];
const SMALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Always possible, and never in one or two steps. */
export function puzzle(rand: () => number): Puzzle {
  for (;;) {
    const big = 1 + Math.floor(rand() * 2);
    const numbers = [...pick(BIG, big, rand).sort((a, b) => b - a), ...pick(SMALL, 6 - big, rand).sort((a, b) => b - a)];
    // Put them together at random, and see where that ends up
    let have = numbers.slice();
    for (let i = 0; i < 4; i++) {
      const [a, b] = pick(have, 2, rand).sort((x, y) => y - x);
      const op = (['+', '−', '×', '×', '÷'] as const)[Math.floor(rand() * 5)];
      const v = work(a, op, b) ?? a + b;
      have.splice(have.indexOf(a), 1);
      have.splice(have.indexOf(b), 1);
      have = [...have, v];
    }
    const target = have.at(-1)!;
    if (target < 101 || target > 999) continue;
    const best = solve(numbers, target);
    if (best && best.length >= 3) return { numbers, target };
  }
}
/** Days since 1 January 2026, on this device's calendar. */
export const dayNumber = (d: Date) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 86_400_000) + 1;
export const daily = (d: Date): Puzzle => puzzle(seeded(dayNumber(d)));
