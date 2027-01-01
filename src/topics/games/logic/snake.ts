/** The rules of snake, a step at a time. No clock and no drawing. */
export interface Cell { x: number; y: number; /** Swallowed an apple here, so there's a lump until the tail gets to it. */ fed?: boolean }
export type Way = 'left' | 'right' | 'up' | 'down';
/** How many squares across and down. Phones get an upright board with fewer, so each one is bigger. */
export interface Size { cols: number; rows: number }
export const WIDE: Size = { cols: 17, rows: 15 };
export const TALL: Size = { cols: 11, rows: 17 };
export interface Snake extends Size {
  /** Head first. */
  cells: Cell[];
  /** Where the end of the tail has just come from, for sliding it along. */
  tail: Cell;
  dir: Way;
  /** Turns waiting their go. */
  queue: Way[];
  apple: Cell | null;
  score: number;
  /** About to hit something: one more step to turn away. */
  grace: boolean;
  over: null | 'crashed' | 'won';
  /** Go off one edge and come back on the other. */
  wrap: boolean;
}
export const STEP: Record<Way, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const BACK: Record<Way, Way> = { left: 'right', right: 'left', up: 'down', down: 'up' };

export const newSnake = (wrap = false, size = WIDE): Snake => ({
  ...size,
  cells: [4, 3, 2].map((x) => ({ x, y: 7 })),
  tail: { x: 2, y: 7 },
  dir: 'right',
  queue: [],
  apple: { x: size.cols - (size === TALL ? 3 : 5), y: 7 },
  score: 0,
  grace: false,
  over: null,
  wrap,
});

/** Lines up a turn. Turning back on yourself, or the way you're already going, does nothing. */
export function turn(s: Snake, way: Way): boolean {
  const last = s.queue.at(-1) ?? s.dir;
  if (s.over || s.queue.length >= 3 || way === last || way === BACK[last]) return false;
  s.queue.push(way);
  return true;
}

/** Moves on one square. */
export function step(s: Snake, rand: () => number = Math.random): 'moved' | 'ate' | 'waiting' | 'over' {
  if (s.over) return 'over';
  s.dir = s.queue.shift() ?? s.dir;
  const { cols, rows } = s;
  const [dx, dy] = STEP[s.dir];
  const head = { x: s.cells[0].x + dx, y: s.cells[0].y + dy };
  if (s.wrap) [head.x, head.y] = [(head.x + cols) % cols, (head.y + rows) % rows];
  const ate = head.x === s.apple?.x && head.y === s.apple.y;
  const off = head.x < 0 || head.y < 0 || head.x >= cols || head.y >= rows;
  // The end of the tail moves out of the way in the same step
  if (off || s.cells.some((c, i) => i < s.cells.length - 1 && c.x === head.x && c.y === head.y)) {
    if (!s.grace) return (s.grace = true), 'waiting';
    s.over = 'crashed';
    return 'over';
  }
  s.grace = false;
  s.cells.unshift(ate ? { ...head, fed: true } : head);
  if (!ate) {
    s.tail = s.cells.pop()!;
    return 'moved';
  }
  s.tail = s.cells.at(-1)!;
  s.score++;
  const free: Cell[] = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!s.cells.some((c) => c.x === x && c.y === y)) free.push({ x, y });
  s.apple = free.length ? free[Math.floor(rand() * free.length)] : null;
  if (!s.apple) s.over = 'won';
  return 'ate';
}
