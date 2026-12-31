export const SIZE = 17;
export type Way = 'up' | 'down' | 'left' | 'right';
export interface Snake {
  /** Head first, as cell numbers. */
  body: number[];
  way: Way;
  food: number;
  over: boolean;
}
const OPPOSITE: Record<Way, Way> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export function newFood(body: number[], rand: () => number = Math.random): number {
  const free = Array.from({ length: SIZE * SIZE }, (_, i) => i).filter((i) => !body.includes(i));
  return free[Math.floor(rand() * free.length)] ?? -1;
}
export function newSnake(rand?: () => number): Snake {
  const mid = Math.floor(SIZE / 2) * SIZE + 5;
  const body = [mid, mid - 1, mid - 2];
  return { body, way: 'right', food: newFood(body, rand), over: false };
}
/** Whether it can turn that way: not straight back on itself. */
export const canTurn = (from: Way, to: Way) => to !== from && to !== OPPOSITE[from];

export function step(s: Snake, way: Way, rand?: () => number): Snake {
  const head = s.body[0];
  const [x, y] = [head % SIZE, Math.floor(head / SIZE)];
  const [nx, ny] = { up: [x, y - 1], down: [x, y + 1], left: [x - 1, y], right: [x + 1, y] }[way];
  const next = ny * SIZE + nx;
  const eats = next === s.food;
  // The tail moves out of the way, unless it's about to grow
  const solid = eats ? s.body : s.body.slice(0, -1);
  if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || solid.includes(next)) return { ...s, way, over: true };
  const body = [next, ...solid];
  const food = eats ? newFood(body, rand) : s.food;
  return { body, way, food, over: food === -1 };
}
export const speed = (length: number) => Math.max(70, 165 - (length - 3) * 3); // ms a step
