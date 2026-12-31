export type Level = 'easy' | 'medium' | 'hard';
/** How many numbers are left in to start with, at least. */
const GIVEN: Record<Level, number> = { easy: 40, medium: 32, hard: 26 };
export interface Sudoku { puzzle: number[]; answer: number[] }

const HOUSES: number[][] = [];
for (let i = 0; i < 9; i++) {
  HOUSES.push(Array.from({ length: 9 }, (_, k) => i * 9 + k), Array.from({ length: 9 }, (_, k) => k * 9 + i));
  const [x, y] = [(i % 3) * 3, Math.floor(i / 3) * 3];
  HOUSES.push(Array.from({ length: 9 }, (_, k) => (y + Math.floor(k / 3)) * 9 + x + (k % 3)));
}
/** Every other square in the same row, column or box. */
export const PEERS = Array.from({ length: 81 }, (_, i) => [...new Set(HOUSES.filter((h) => h.includes(i)).flat())].filter((k) => k !== i));

const free = (g: number[], i: number) => { let used = 0; for (const k of PEERS[i]) used |= 1 << g[k]; return ~used & 1022; };
const bits = (m: number) => { let n = 0; for (; m; m &= m - 1) n++; return n; };
/** Fills in the grid, trying each number in the order given. Returns how many answers it found, stopping at `most`. */
function solve(g: number[], most: number, order: number[], keep: (g: number[]) => void): number {
  let at = -1;
  let fewest = 10;
  let options = 0;
  for (let i = 0; i < 81 && fewest > 1; i++) {
    if (g[i]) continue;
    const m = free(g, i);
    const n = bits(m);
    if (n < fewest) [at, fewest, options] = [i, n, m];
  }
  if (at < 0) return keep([...g]), 1;
  let found = 0;
  for (const v of order) {
    if (!(options & (1 << v))) continue;
    g[at] = v;
    found += solve(g, most - found, order, keep);
    g[at] = 0;
    if (found >= most) break;
  }
  return found;
}
const shuffled = <T,>(xs: T[], rand: () => number): T[] => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const answers = (puzzle: number[], most = 2) => solve([...puzzle], most, [1, 2, 3, 4, 5, 6, 7, 8, 9], () => {});

/** A new puzzle with exactly one answer. */
export function makeSudoku(level: Level, rand: () => number = Math.random): Sudoku {
  let answer: number[] = [];
  const g = Array<number>(81).fill(0);
  // A random first row, then fill the rest
  shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], rand).forEach((v, i) => (g[i] = v));
  solve(g, 1, shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], rand), (done) => (answer = done));
  const puzzle = [...answer];
  let left = 81;
  // Take numbers out in pairs, turned half way round, as long as there's still only one answer
  for (const i of shuffled(Array.from({ length: 41 }, (_, k) => k), rand)) {
    const pair = i === 40 ? [40] : [i, 80 - i];
    if (left - pair.length < GIVEN[level]) continue;
    const was = pair.map((k) => puzzle[k]);
    pair.forEach((k) => (puzzle[k] = 0));
    if (answers(puzzle) === 1) left -= pair.length;
    else pair.forEach((k, j) => (puzzle[k] = was[j]));
  }
  return { puzzle, answer };
}
/** Squares that break a rule: the same number twice in a row, column or box. */
export const clashes = (g: number[]) => new Set(g.flatMap((v, i) => (v && PEERS[i].some((k) => g[k] === v) ? [i] : [])));
