import type { Effect } from './eggs';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOVES: Partial<Record<Effect, [Keyframe[], KeyframeAnimationOptions]>> = {
  roll: [[{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 1800, easing: 'ease-in-out' }],
  askew: [[{ transform: 'rotate(0)' }, { transform: 'rotate(1.6deg)', offset: 0.06 }, { transform: 'rotate(1.6deg)', offset: 0.94 }, { transform: 'rotate(0)' }], { duration: 9000, easing: 'ease-in-out' }],
  flip: [[{ transform: 'none' }, { transform: 'translateY(-8%) rotate(-172deg)', offset: 0.35 }, { transform: 'rotate(-180deg)', offset: 0.7 }, { transform: 'none' }], { duration: 3600, easing: 'cubic-bezier(.4,0,.3,1)' }],
  shake: [Array.from({ length: 14 }, (_, i) => ({ transform: `translateX(${i % 2 ? -1 : 1}px) rotate(${((i % 2 ? -1 : 1) * (14 - i)) / 16}deg) translateX(${(i % 2 ? -1 : 1) * (14 - i) * 0.5}px)` })).concat({ transform: 'none' }), { duration: 620 }],
  invert: [[{ transform: 'none', filter: 'none' }, { transform: 'scaleY(-1)', filter: 'hue-rotate(160deg) brightness(.7)', offset: 0.12 }, { transform: 'scaleY(-1)', filter: 'hue-rotate(160deg) brightness(.7)', offset: 0.88 }, { transform: 'none', filter: 'none' }], { duration: 6500, easing: 'ease-in-out' }],
  zoom: [[{ transform: 'none', opacity: 1, filter: 'none' }, { transform: 'scaleX(.2) scaleY(1.3)', opacity: 0, filter: 'brightness(3) blur(4px)', offset: 0.45 }, { transform: 'scaleX(.2) scaleY(1.3)', opacity: 0, filter: 'brightness(3) blur(4px)', offset: 0.55 }, { transform: 'none', opacity: 1, filter: 'none' }], { duration: 2600, easing: 'ease-in-out' }],
};
let stop: (() => void) | null = null;
/** Do something to the whole page, and put it back again. Returns how to stop early. */
export function play(effect: Effect): () => void {
  stop?.();
  if (calm()) return () => {};
  const move = MOVES[effect];
  if (move) {
    const a = document.getElementById('root')!.animate(...move);
    stop = () => a.cancel();
    return stop;
  }
  return (stop = draw(effect as 'snow' | 'matrix' | 'party'));
}

/** Snow, confetti or green rain, over the top of everything and out of the way of taps. */
function draw(kind: 'snow' | 'matrix' | 'party'): () => void {
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60;${kind === 'matrix' ? 'opacity:.55;' : ''}`;
  document.body.append(c);
  const g = c.getContext('2d')!;
  const [w, h] = [innerWidth, innerHeight];
  const ratio = Math.min(2, devicePixelRatio || 1);
  c.width = w * ratio;
  c.height = h * ratio;
  g.scale(ratio, ratio);
  const r = Math.random;
  const dark = document.documentElement.classList.contains('dark') || getComputedStyle(document.documentElement).colorScheme === 'dark';
  const COLORS = ['#22d3ee', '#a855f7', '#f43f5e', '#facc15', '#22c55e', '#f97316'];
  const bits = Array.from({ length: kind === 'matrix' ? Math.ceil(w / 16) : 130 }, (_, i) => (kind === 'party' ? { x: i % 2 ? 0 : w, y: h * 0.75, vx: (i % 2 ? 1 : -1) * (0.15 + r() * 0.65) * Math.min(1, w / 700 + 0.3), vy: -(0.5 + r() * 0.75), s: 5 + r() * 6, c: COLORS[i % 6], a: r() * 6 } : { x: kind === 'matrix' ? i * 16 : r() * w, y: -r() * h, vx: (r() - 0.5) * 0.03, vy: kind === 'matrix' ? 0.12 + r() * 0.22 : 0.1 + r() * 0.16, s: 1.5 + r() * 3, c: dark ? '#fff' : '#9cc3e6', a: r() * 6 }));
  const end = kind === 'party' ? 4200 : 9000;
  const started = performance.now();
  let [last, frame] = [started, 0];
  const tick = (now: number) => {
    const dt = Math.min(40, now - last);
    last = now;
    const t = now - started;
    if (t > end) return done();
    g.globalAlpha = 1;
    if (kind === 'matrix') {
      // Fading what was there before leaves the trails
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = 'rgba(0,0,0,.07)';
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
      g.font = '15px monospace';
    } else g.clearRect(0, 0, w, h);
    c.style.transition = 'opacity 1s';
    if (t > end - 1000) c.style.opacity = '0';
    for (const b of bits) {
      if (kind === 'party') b.vy += 0.0011 * dt;
      b.x += (b.vx + (kind === 'snow' ? Math.sin(now / 900 + b.a) * 0.02 : 0)) * dt;
      b.y += b.vy * dt;
      if (kind !== 'party' && b.y > h) b.y = -10;
      if (kind === 'matrix') { g.fillStyle = '#22c55e'; g.fillText(String.fromCharCode(0x30a0 + Math.floor(r() * 90)), b.x, b.y); }
      else if (kind === 'snow') { g.fillStyle = b.c; g.globalAlpha = 0.85; g.beginPath(); g.arc(b.x, b.y, b.s, 0, 7); g.fill(); }
      else { g.save(); g.translate(b.x, b.y); g.rotate(b.a + now / 250); g.scale(1, Math.cos(now / 160 + b.a)); g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66); g.restore(); }
    }
    frame = requestAnimationFrame(tick);
  };
  const done = () => { cancelAnimationFrame(frame); c.remove(); };
  frame = requestAnimationFrame(tick);
  return done;
}
