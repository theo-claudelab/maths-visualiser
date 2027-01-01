import { STEP } from './snake';
import type { Cell, Size, Snake, Way } from './snake';

/** The look of Snake Plus (github.com/theo-claudelab/snake): its board, its snake and its food, redrawn for the small version. */
export const COLORS = { blue: '#5b8cff', green: '#4cc35b', purple: '#9b6bff', pink: '#ff6fb1', orange: '#ff9838', yellow: '#f2cd3f', teal: '#27c2b0', red: '#ff4d6d' };
export type Color = keyof typeof COLORS;
export const FOODS = ['apple', 'orange', 'strawberry', 'grapes'] as const;
export type Food = (typeof FOODS)[number];
export const CRUMBS: Record<Food, string> = { apple: '#ff5a4e', orange: '#ff8c1a', strawberry: '#ff3b4f', grapes: '#9a5bdc' };

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const INK = '#0f1512';
const dot = (g: G, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
const oval = (g: G, x: number, y: number, a: number, b: number, turn = 0) => { g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); g.fill(); };
function mix(hex: string, to: number, f: number): string {
  return `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - f) + to * f)).join(',')})`;
}

/** The checkerboard, with soft light from the top and darker corners. Everything is in squares, so scale first. */
export function drawBoard(g: G, { cols, rows }: Size, wrap: boolean) {
  g.fillStyle = '#18241d';
  g.fillRect(0, 0, cols, rows);
  g.fillStyle = '#1f2f26';
  for (let y = 0; y < rows; y++) for (let x = y % 2; x < cols; x += 2) g.fillRect(x, y, 1, 1);
  const d = Math.hypot(cols, rows);
  const wash = (x: number, y: number, r0: number, r1: number, from: string, to: string) => {
    const gr = g.createRadialGradient(x, y, r0, x, y, r1);
    gr.addColorStop(0, from);
    gr.addColorStop(1, to);
    g.fillStyle = gr;
    g.fillRect(0, 0, cols, rows);
  };
  wash(cols / 2, rows * 0.3, 0, d * 0.55, 'rgba(190,255,215,.09)', 'rgba(190,255,215,0)');
  wash(cols / 2, rows / 2, d * 0.28, d * 0.62, 'rgba(0,0,0,0)', 'rgba(0,0,0,.34)');
  if (!wrap) return;
  // Open edges glow
  for (const [x, y, w, h, x1, y1] of [[0, 0, 1, rows, 1, 0], [cols, 0, -1, rows, cols - 1, 0], [0, 0, cols, 1, 0, 1], [0, rows, cols, -1, 0, rows - 1]]) {
    const gr = g.createLinearGradient(x, y, x1, y1);
    gr.addColorStop(0, 'rgba(91,140,255,.32)');
    gr.addColorStop(1, 'rgba(91,140,255,0)');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
  }
}

/** One piece of food, centered on (x, y) and r across from the middle. */
export function drawFood(g: G, food: Food, x: number, y: number, r: number) {
  if (r <= 0) return;
  g.fillStyle = 'rgba(0,0,0,.3)';
  oval(g, x + r * 0.1, y + r * 0.95, r * 0.78, r * 0.26);
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  g.lineCap = 'round';
  const shine = (a: number, b: number, w: number, h: number) => { g.fillStyle = 'rgba(255,255,255,.58)'; oval(g, a, b, w, h, -0.6); };
  if (food === 'apple') {
    const gr = g.createRadialGradient(-0.35, -0.4, 0.05, 0, 0, 1);
    for (const [at, c] of [[0, '#ff9c8f'], [0.5, '#ff4a3d'], [1, '#b81f19']] as const) gr.addColorStop(at, c);
    g.fillStyle = gr;
    dot(g, 0, 0, 1);
    shine(-0.38, -0.42, 0.24, 0.14);
    g.strokeStyle = '#6b4a2b';
    g.lineWidth = 0.19;
    g.beginPath();
    g.moveTo(0, -0.8);
    g.quadraticCurveTo(0.08, -1.2, 0.23, -1.4);
    g.stroke();
    g.fillStyle = '#5fd16a';
    oval(g, 0.53, -1.25, 0.42, 0.2, -0.5);
  } else if (food === 'orange') {
    g.fillStyle = '#ff8c1a';
    dot(g, 0, 0, 1);
    g.fillStyle = 'rgba(160,70,0,.25)';
    for (const [a, b, q] of [[0.35, 0.35, 0.08], [-0.3, 0.45, 0.07], [0.1, -0.2, 0.06]]) dot(g, a, b, q);
    shine(-0.38, -0.42, 0.24, 0.14);
    g.fillStyle = '#4cc35b';
    oval(g, 0.25, -1, 0.36, 0.15, -0.4);
  } else if (food === 'strawberry') {
    g.fillStyle = '#ff3b4f';
    g.beginPath();
    g.moveTo(0, 1.05);
    g.bezierCurveTo(-1.1, 0.3, -1, -0.75, 0, -0.6);
    g.bezierCurveTo(1, -0.75, 1.1, 0.3, 0, 1.05);
    g.fill();
    g.fillStyle = '#ffe36b';
    for (const [a, b] of [[-0.4, -0.2], [0.35, -0.25], [0, 0.05], [-0.3, 0.35], [0.3, 0.35], [0, 0.65]]) dot(g, a, b, 0.07);
    g.fillStyle = '#3f9a3a';
    for (const [a, b, c, e] of [[0.6, -0.65, -0.35, 0], [0.25, -0.95, -0.5, 0]]) {
      g.beginPath();
      g.moveTo(-a, b);
      g.lineTo(a, b);
      g.lineTo(e, c);
      g.fill();
    }
    shine(-0.4, -0.35, 0.15, 0.09);
  } else {
    g.strokeStyle = '#6b4a2b';
    g.lineWidth = 0.13;
    g.beginPath();
    g.moveTo(0.1, -0.75);
    g.lineTo(0.2, -1.1);
    g.stroke();
    g.fillStyle = '#7d3cc0';
    for (const [a, b] of [[-0.45, -0.35], [0.1, -0.4], [0.6, -0.3], [-0.2, 0.15], [0.35, 0.15], [0.08, 0.65]]) dot(g, a, b, 0.38);
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (const [a, b] of [[-0.55, -0.48], [0, -0.53], [-0.3, 0.02]]) dot(g, a, b, 0.1);
  }
  g.restore();
}

/** From one square to the next, the short way: going off an edge is one square, not sixteen back. */
function toNext(a: Cell, b: Cell): [number, number] {
  const short = (d: number) => (Math.abs(d) > 1 ? -Math.sign(d) : d);
  return [short(b.x - a.x), short(b.y - a.y)];
}
/**
 * The middle of the body from tail to head, `p` of the way through a step. It comes in pieces, since going off one edge
 * and on at the other makes a gap: both sides are drawn, and whatever is past the edge is cut off by the board.
 */
export function pieces(s: Snake, p: number): [number, number][][] {
  const { cells } = s;
  const out: [number, number][][] = [[]];
  const add = (x: number, y: number) => {
    const line = out.at(-1)!;
    const l = line.at(-1);
    if (!l || Math.abs(l[0] - x) + Math.abs(l[1] - y) > 0.001) line.push([x, y]);
  };
  const go = (a: Cell, b: Cell, from: number, to: number) => {
    const [dx, dy] = toNext(a, b);
    add(a.x + dx * from, a.y + dy * from);
    add(a.x + dx * to, a.y + dy * to);
    if (a.x + dx === b.x && a.y + dy === b.y) return;
    out.push([]);
    add(b.x - dx * (1 - from), b.y - dy * (1 - from));
    add(b.x - dx * (1 - to), b.y - dy * (1 - to));
  };
  const n = cells.length;
  if (s.tail !== cells[n - 1]) go(s.tail, cells[n - 1], p, 1);
  for (let i = n - 1; i > 0; i--) go(cells[i], cells[i - 1], 0, i === 1 ? p : 1);
  return out.map((line) => line.map(([x, y]) => [x + 0.5, y + 0.5]));
}
function trace(g: G, line: [number, number][], dy = 0) {
  g.beginPath();
  g.moveTo(line[0][0], line[0][1] + dy);
  const far = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (let i = 1; i < line.length - 1; i++) {
    const r = Math.min(0.5, far(line[i - 1], line[i]), far(line[i], line[i + 1]));
    g.arcTo(line[i][0], line[i][1] + dy, line[i + 1][0], line[i + 1][1] + dy, r);
  }
  g.lineTo(line.at(-1)![0], line.at(-1)![1] + dy);
  g.stroke();
}

const ANGLE: Record<Way, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
export interface Mood { /** 0 shut to 1 wide open. */ mouth: number; blink: number; dead: boolean; /** Which way it was facing before this step. */ was: Way }

export function drawSnake(g: G, s: Snake, p: number, color: Color, mood: Mood) {
  const base = mood.dead ? mix(COLORS[color], 95, 0.55) : COLORS[color];
  const W = 0.72;
  const body = pieces(s, p);
  g.lineCap = g.lineJoin = 'round';
  // Lumps where it has swallowed something. Going round a corner, the body cuts inside the middle of the square
  const lumps = s.cells.flatMap((c, i) => {
    if (!c.fed || i === 0 || i === s.cells.length - 1) return [];
    const [a, b] = [toNext(c, s.cells[i - 1]), toNext(c, s.cells[i + 1])];
    return [[c.x + 0.5 + (a[0] + b[0]) * 0.146, c.y + 0.5 + (a[1] + b[1]) * 0.146]];
  });
  const layer = (style: string, width: number, dy: number, lump: number) => {
    g.strokeStyle = g.fillStyle = style;
    g.lineWidth = width;
    for (const line of body) if (line.length > 1) trace(g, line, dy);
    if (lump) for (const [x, y] of lumps) dot(g, x, y + dy, lump);
  };
  layer(mix(base.startsWith('#') ? base : COLORS[color], 0, 0.5), W, 0.075, W * 0.62);
  layer(base, W, 0, W * 0.62);
  layer('rgba(255,255,255,.13)', W * 0.26, -W * 0.17, 0);

  // The face, turning over the first half of a step
  let turn = ANGLE[s.dir] - ANGLE[mood.was];
  if (turn > Math.PI) turn -= TAU;
  if (turn < -Math.PI) turn += TAU;
  const angle = ANGLE[mood.was] + turn * Math.min(1, p * 2);
  const heads = [body.at(-1)!];
  // Half way through an edge, the face is half on each side
  if (toNext(s.cells[1], s.cells[0]).some((d, i) => d !== [s.cells[0].x - s.cells[1].x, s.cells[0].y - s.cells[1].y][i]) && body.length > 1) heads.push(body.at(-2)!);
  for (const line of heads) {
    if (!line.length) continue;
    const [x, y] = line.at(-1)!;
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    // Sizes from here on are Snake Plus's own: 40 to a square
    g.scale(1 / 40, 1 / 40);
    g.fillStyle = base;
    dot(g, 0, 0, 15.3);
    if (mood.mouth > 0.03 && !mood.dead) {
      g.fillStyle = '#3b1016';
      oval(g, 11, 0, 4.5 * mood.mouth + 0.5, 8 * mood.mouth);
      g.fillStyle = '#ff6b7a';
      oval(g, 12.5, 0, 2 * mood.mouth, 3.4 * mood.mouth);
    }
    for (const side of [-1, 1]) {
      g.save();
      g.translate(4, side * 8);
      if (mood.dead) {
        g.fillStyle = '#fff';
        dot(g, 0, 0, 5.5);
        g.strokeStyle = INK;
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(-2.7, -2.7);
        g.lineTo(2.7, 2.7);
        g.moveTo(2.7, -2.7);
        g.lineTo(-2.7, 2.7);
        g.stroke();
      } else {
        g.scale(Math.max(0.12, 1 - mood.blink), 1);
        g.fillStyle = '#fff';
        dot(g, 0, 0, 5.5);
        g.fillStyle = INK;
        dot(g, 2, 0, 2.8);
      }
      g.restore();
    }
    g.restore();
  }
}
/** Whether the apple is right in front of it, so it can open its mouth. */
export function nearFood(s: Snake): boolean {
  if (!s.apple || s.over) return false;
  const [dx, dy] = STEP[s.queue[0] ?? s.dir];
  return [1, 2].some((k) => s.cells[0].x + dx * k === s.apple!.x && s.cells[0].y + dy * k === s.apple!.y);
}
