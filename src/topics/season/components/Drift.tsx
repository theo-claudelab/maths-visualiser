import { useEffect, useRef } from 'react';
import { useTheme } from '@/core/theme';
import { keep, pace, take } from '@/core/ui/pace';
import type { Look } from '../logic/looks';

interface Bit { x: number; y: number; size: number; fall: number; sway: number; phase: number; turn: number; spin: number; art: number }
interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string }
const PIC = 32; // half as wide as each piece is drawn, before it's shrunk

/** Draws one piece, centred on 0, 0 and about 20 across. */
function art(paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PIC * 2;
  const c = canvas.getContext('2d')!;
  c.translate(PIC, PIC);
  c.scale((PIC * 2) / 24, (PIC * 2) / 24);
  paint(c);
  return canvas;
}
const shape = (d: string, fill: string) => art((c) => { c.fillStyle = fill; c.fill(new Path2D(d)); });
const glow = (color: string) => art((c) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 10); g.addColorStop(0, color); g.addColorStop(0.18, color); g.addColorStop(0.3, `${color}55`); g.addColorStop(1, `${color}00`); c.fillStyle = g; c.fillRect(-10, -10, 20, 20); });
const emoji = (e: string) => art((c) => { c.font = '17px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, 0, 1); });
const PETAL = 'M0-9C6-6 6 3 0 8-6 3-6-6 0-9Z';
const LEAF = 'M0-10Q3-6 7-6 6-2 8 1 4 2 1 6L.7 10H-.7L-1 6Q-4 2-8 1-6-2-7-6-3-6 0-10Z';
const HEART = 'M0 8C-11 1-9-8-4-8-1.5-8 0-6 0-4 0-6 1.5-8 4-8 9-8 11 1 0 8Z';
const BAT = 'M0-3 1.5-5 2-2C5-6 9-5 11-3 8-3 7-1 7 1 5-.5 3 .5 2 3L0 5-2 3C-3 .5-5-.5-7 1-7-1-8-3-11-3-9-5-5-6-2-2L-1.5-5Z';
const CLOVER = 'M0 0C-7-2-6-9-3-9-1-9 0-7 0-6 0-7 1-9 3-9 6-9 7-2 0 0ZM0 0C4-6 10-4 9-1 8.5 1 6.5 1 5.5.700 6.5 1.5 8 3 6.5 4.8 4.5 7 0 5 0 0ZM0 0C0 5-4.5 7-6.5 4.8-8 3-6.5 1.5-5.5.700-6.5 1-8.5 1-9-1-10-4-4-6 0 0ZM-.6 0Q0 6-2.5 9.500L-1 10Q1 6 .6 0Z';

/** How each kind moves: how many for a phone's worth of page, how big, how fast down (or up), how far side to side, and whether it turns. */
interface Way { many: number; size: [number, number]; fall: [number, number]; sway: number; spin: number; alpha: number }
const WAYS: Record<string, Way> = {
  snow: { many: 42, size: [5, 15], fall: [16, 44], sway: 16, spin: 0, alpha: 0.85 },
  petals: { many: 18, size: [10, 19], fall: [18, 36], sway: 34, spin: 0.9, alpha: 0.75 },
  motes: { many: 22, size: [9, 24], fall: [-9, 5], sway: 26, spin: 0, alpha: 0.8 },
  leaves: { many: 15, size: [13, 25], fall: [22, 44], sway: 42, spin: 1, alpha: 0.7 },
  hearts: { many: 16, size: [10, 24], fall: [-32, -14], sway: 18, spin: 0, alpha: 0.6 },
  clovers: { many: 16, size: [12, 24], fall: [14, 30], sway: 26, spin: 0.7, alpha: 0.6 },
  bats: { many: 13, size: [14, 30], fall: [-7, 9], sway: 60, spin: 0, alpha: 0.7 },
  sparkle: { many: 32, size: [7, 20], fall: [8, 24], sway: 14, spin: 0, alpha: 0.9 },
  confetti: { many: 32, size: [9, 17], fall: [26, 58], sway: 22, spin: 2.4, alpha: 0.75 },
  emoji: { many: 11, size: [20, 34], fall: [14, 28], sway: 24, spin: 0.35, alpha: 0.55 },
};
const between = ([a, b]: [number, number]) => a + Math.random() * (b - a);

/** Where everything is, so it's all still there when light and dark change over, and when the page starts again. */
interface Kept { kind: string; bits: Bit[]; sparks: Spark[]; wait: number; clock: number }
let now: Kept | null = null;
// As the page is about to start again (flipAway in intro.ts)
if (typeof window !== 'undefined') addEventListener('flip-away', () => now && keep('drift', now));

/** What falls, floats or goes off behind everything, for the time of year. It's faint behind an answer, and stays still for anyone who's asked for less motion. */
export function Drift({ look, quiet }: { look: Look; quiet: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hush = useRef(quiet);
  useEffect(() => void (hush.current = quiet), [quiet]);
  const light = useTheme() === 'light';
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { drift, colors = [] } = look;
    const sky = drift === 'fireworks';
    const kind = typeof drift === 'string' ? drift : 'emoji';
    const way = WAYS[kind];
    const pictures: HTMLCanvasElement[] =
      typeof drift !== 'string' ? drift.emoji.map(emoji)
      : drift === 'snow' ? [glow(light ? '#8fb4e3' : '#ffffff')]
      : drift === 'petals' ? ['#f9a8d4', '#fbcfe8', '#f472b6'].map((c) => shape(PETAL, c))
      : drift === 'motes' ? [light ? '#f59e0b' : '#fde68a', light ? '#eab308' : '#bef264'].map(glow)
      : drift === 'leaves' ? ['#ea580c', '#ca8a04', '#b91c1c', '#d97706'].map((c) => shape(LEAF, c))
      : drift === 'hearts' ? ['#fb7185', '#f472b6', '#e11d48'].map((c) => shape(HEART, c))
      : drift === 'clovers' ? ['#22c55e', '#15803d'].map((c) => shape(CLOVER, c))
      : drift === 'bats' ? [...Array.from({ length: 3 }, () => shape(BAT, light ? '#4c1d95' : '#8b6fd6')), emoji('🎃')]
      : drift === 'sparkle' ? colors.map((c) => glow(light && c !== '#f59e0b' ? '#d97706' : c))
      : drift === 'confetti' ? colors.map((c) => art((x) => { x.fillStyle = c; x.fillRect(-3, -6, 6, 12); }))
      : [];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let [w, h] = [0, 0];
    now ??= take<Kept>('drift');
    if (now?.kind !== kind) now = { kind, bits: [], sparks: [], wait: 0.5, clock: 0 };
    const all = now;
    const fresh = (): Bit => ({ x: Math.random() * w, y: Math.random() * h, size: between(way.size), fall: between(way.fall), sway: way.sway * (0.5 + Math.random()), phase: Math.random() * 6.3, turn: way.spin ? Math.random() * 6.3 : 0, spin: (Math.random() - 0.5) * 2 * way.spin, art: Math.floor(Math.random() * pictures.length) });
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      [w, h] = [innerWidth, innerHeight];
      [canvas.width, canvas.height] = [w * dpr, h * dpr];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingQuality = 'high';
      if (!sky) {
        const many = Math.round(way.many * Math.min(3, Math.max(0.8, (w * h) / 330_000)));
        while (all.bits.length < many) all.bits.push(fresh());
        all.bits = all.bits.slice(0, many);
      }
      if (calm) draw(0, 0);
    };
    const shell = () => {
      const [x, y] = [w * (0.12 + Math.random() * 0.76), h * (0.08 + Math.random() * 0.42)];
      const [a, b] = [0, 1].map(() => colors[Math.floor(Math.random() * colors.length)]);
      const many = 44;
      const speed = 130 + Math.random() * 110;
      for (let i = 0; i < many; i++) {
        const t = (i / many) * Math.PI * 2;
        const v = speed * (i % 2 ? 1 : 0.6) * (0.9 + Math.random() * 0.2);
        all.sparks.push({ x, y, vx: Math.cos(t) * v, vy: Math.sin(t) * v, age: 0, life: 1.6 + Math.random() * 0.7, color: i % 2 ? a : b });
      }
    };
    const draw = (t: number, dt: number) => {
      ctx.clearRect(0, 0, w, h);
      if (sky) {
        if (!hush.current && (all.wait -= dt) <= 0) {
          shell();
          // Sometimes two together
          all.wait = Math.random() < 0.3 ? 0.25 : 1.3 + Math.random() * 1.8;
        }
        all.sparks = all.sparks.filter((s) => (s.age += dt) < s.life);
        ctx.lineCap = 'round';
        for (const s of all.sparks) {
          const slow = Math.exp(-1.6 * dt);
          s.vx *= slow;
          s.vy = s.vy * slow + 26 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          const left = 1 - s.age / s.life;
          ctx.globalAlpha = left * (light ? 0.75 : 0.9);
          ctx.strokeStyle = light && s.color === '#f8fafc' ? '#94a3b8' : s.color;
          ctx.lineWidth = 0.8 + left * 1.4;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 0.09, s.y - s.vy * 0.09);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        return;
      }
      for (const b of all.bits) {
        b.y += b.fall * dt;
        b.turn += b.spin * dt;
        const out = b.size;
        if (b.y > h + out) [b.y, b.x] = [-out, Math.random() * w];
        else if (b.y < -out) [b.y, b.x] = [h + out, Math.random() * w];
        const x = b.x + Math.sin(t * 0.55 + b.phase) * b.sway;
        const p = pictures[b.art % pictures.length];
        const shine = kind === 'motes' || kind === 'sparkle' ? 0.45 + 0.55 * Math.sin(t * 1.6 + b.phase * 3) ** 2 : 1;
        ctx.globalAlpha = way.alpha * shine;
        ctx.save();
        ctx.translate(x, b.y);
        ctx.rotate(b.turn || (kind === 'emoji' || kind === 'hearts' ? Math.sin(t * 0.7 + b.phase) * 0.25 : 0));
        // Leaves, petals and confetti tumble, and bats flap
        const flat = kind === 'bats' && b.art < 3 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 7 + b.phase)) : ['leaves', 'petals', 'confetti'].includes(kind) ? 0.35 + 0.65 * Math.abs(Math.cos(t * 0.9 + b.phase)) : 1;
        ctx.scale(flat, 1);
        ctx.drawImage(p, -b.size / 2, -b.size / 2, b.size, b.size);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };
    resize();
    addEventListener('resize', resize);
    let [frame, last] = [0, 0];
    const tick = (ms: number) => {
      const dt = Math.max(0, Math.min(0.05, (ms - last) / 1000));
      last = ms;
      const go = dt * pace();
      draw((all.clock += go), go);
      frame = requestAnimationFrame(tick);
    };
    // The browser stops asking for frames while the page is hidden
    if (!calm) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', resize);
    };
  }, [look, light]);
  return <canvas ref={ref} aria-hidden data-drift className="drift-in pointer-events-none absolute inset-0 size-full transition-opacity duration-700" style={{ opacity: quiet ? 0.3 : 1 }} />;
}
