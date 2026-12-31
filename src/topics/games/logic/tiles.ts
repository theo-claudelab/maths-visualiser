export type Way = 'left' | 'right' | 'up' | 'down';
export interface Tile { id: number; value: number; at: number; /** Just made by joining two. */ joined?: boolean; fresh?: boolean }
export interface Board { tiles: Tile[]; next: number; score: number }
export const SIZE = 4;

/** Puts a 2 (or now and then a 4) somewhere empty. */
export function drop(b: Board, rand: () => number = Math.random): Board {
  const free = Array.from({ length: SIZE * SIZE }, (_, i) => i).filter((i) => !b.tiles.some((t) => t.at === i));
  if (!free.length) return b;
  const at = free[Math.floor(rand() * free.length)];
  return { ...b, next: b.next + 1, tiles: [...b.tiles, { id: b.next, value: rand() < 0.9 ? 2 : 4, at, fresh: true }] };
}
export const start = (rand?: () => number): Board => drop(drop({ tiles: [], next: 1, score: 0 }, rand), rand);

/** Slides everything one way. The same board back means nothing could move. */
export function slide(b: Board, way: Way): Board {
  const across = way === 'left' || way === 'right';
  const back = way === 'right' || way === 'down';
  const out: Tile[] = [];
  let score = b.score;
  let moved = false;
  for (let line = 0; line < SIZE; line++) {
    const cell = (i: number) => { const k = back ? SIZE - 1 - i : i; return across ? line * SIZE + k : k * SIZE + line; };
    const inLine = Array.from({ length: SIZE }, (_, i) => b.tiles.find((t) => t.at === cell(i))).filter((t) => t !== undefined);
    let place = 0;
    let last: Tile | null = null;
    for (const t of inLine) {
      // Each tile joins at most once a move
      if (last && !last.joined && last.value === t.value) {
        last.value *= 2;
        last.joined = true;
        last.id = t.id;
        score += last.value;
        moved = true;
        continue;
      }
      last = { id: t.id, value: t.value, at: cell(place++) };
      if (last.at !== t.at) moved = true;
      out.push(last);
    }
  }
  return moved ? { ...b, tiles: out, score } : b;
}
export const stuck = (b: Board) => b.tiles.length === SIZE * SIZE && (['left', 'up'] as Way[]).every((w) => slide(b, w) === b);
export const biggest = (b: Board) => Math.max(0, ...b.tiles.map((t) => t.value));
