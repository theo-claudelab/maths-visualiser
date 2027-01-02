import { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

interface Ripple {
  x: number;
  y: number;
  age: number;
}

const RIPPLE_LIFE = 0.9; // seconds
/** A wave through the stars from the opening animation: they lift outwards and brighten as it passes. */
let wave: { x: number; y: number; at: number } | null = null;
const WAVE = { life: 1.7, wide: 110, push: 34 };
/** Seconds the stars have been going, which carries on when the page starts again. */
let clock = 0;
export const burst = (x: number, y: number) => void (wave = { x, y, at: clock });
/** The stars as they were, for when the page starts again and should look like it never stopped. */
let now: Star[] = [];
let ripples: Ripple[] = [];
/** Every so often, a shooting star. */
let meteor: { x: number; y: number; vx: number; vy: number; age: number } | null = null;
let wait = 6 + Math.random() * 8;
let stopped = false;
/** What was last drawn: each star's place, size and brightness, and the color they all are. */
let drawn: { colour: string; stars: number[][]; line: number[] | null } = { colour: '', stars: [], line: null };
/** Stops them where they are, and gives back what's needed to draw the same sky again (index.html does, in the still). */
export function keepStars() {
  stopped = true;
  try {
    sessionStorage.setItem('stars', JSON.stringify({ stars: now, ripples, meteor, wait, wave, clock }));
  } catch {
    /* new ones will do */
  }
  return drawn;
}
function takeStars() {
  try {
    const kept = JSON.parse(sessionStorage.getItem('stars') ?? 'null') as { stars: Star[]; ripples: Ripple[]; meteor: typeof meteor; wait: number; wave: typeof wave; clock: number } | null;
    sessionStorage.removeItem('stars');
    if (kept?.stars) ({ stars: now, ripples, meteor, wait, wave, clock } = kept);
  } catch {
    /* new ones will do */
  }
}
/** While a still of the last page is up (intro.ts), they stay as they are in it. */
const held = () => document.documentElement.classList.contains('flip');
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * A slowly drifting field of stars. When two stars meet they bounce off each
 * other (an elastic collision, so they head back the way they came along the
 * line between them), leaving a soft ripple like a drop in water. They also
 * bounce off the edges of the screen.
 * Colours come from the --star CSS variable.
 */
export function StarField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!now.length) takeStars();
    let stars = now;
    let w = 0;
    let h = 0;
    let colour = '255,255,255';
    let strength = 1;

    const readTheme = () => {
      const css = getComputedStyle(document.documentElement);
      colour = css.getPropertyValue('--star').trim() || '255,255,255';
      strength = Number(css.getPropertyValue('--star-strength')) || 1;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.min(140, Math.round((w * h) / 12000));
      while (stars.length < target) stars.push(newStar());
      stars = now = stars.slice(0, target);
      // Keep everyone on screen if the window shrinks
      for (const st of stars) {
        st.x = Math.min(Math.max(st.x, st.r), w - st.r);
        st.y = Math.min(Math.max(st.y, st.r), h - st.r);
      }
    };

    const newStar = (): Star => {
      const speed = 6 + Math.random() * 14;
      const angle = Math.random() * Math.PI * 2;
      return { x: Math.random() * w, y: Math.random() * h, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 0.6 + Math.random() ** 2 * 1.9, phase: Math.random() * Math.PI * 2 };
    };

    // Stars "touch" a little before their dots overlap, so collisions are visible
    const reach = (s: Star) => s.r * 3 + 3;

    const step = (dt: number) => {
      for (const s of stars) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        // Bounce off the edges of the screen
        if (s.x < s.r) {
          s.x = s.r;
          s.vx = Math.abs(s.vx);
        } else if (s.x > w - s.r) {
          s.x = w - s.r;
          s.vx = -Math.abs(s.vx);
        }
        if (s.y < s.r) {
          s.y = s.r;
          s.vy = Math.abs(s.vy);
        } else if (s.y > h - s.r) {
          s.y = h - s.r;
          s.vy = -Math.abs(s.vy);
        }
      }
      for (let i = 0; i < stars.length; i++) {
        const a = stars[i];
        for (let j = i + 1; j < stars.length; j++) {
          const b = stars[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = reach(a) + reach(b);
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          // Only bounce if they're moving towards each other
          const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (closing > 0) {
            // Elastic collision, mass proportional to area: swap momentum along the line between them
            const ma = a.r * a.r;
            const mb = b.r * b.r;
            const impulse = (2 * closing) / (ma + mb);
            a.vx -= impulse * mb * nx;
            a.vy -= impulse * mb * ny;
            b.vx += impulse * ma * nx;
            b.vy += impulse * ma * ny;
            if (ripples.length < 24) ripples.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, age: 0 });
          }
          // Ease them apart so they don't stick together
          const push = (min - d) / 2;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
      for (const r of ripples) r.age += dt;
      while (ripples.length && ripples[0].age > RIPPLE_LIFE) ripples.shift();
    };

    const shoot = (dt: number) => {
      if (!meteor) {
        if ((wait -= dt) > 0) return;
        const way = Math.random() < 0.5 ? 1 : -1;
        const speed = 420 + Math.random() * 260;
        const slope = 0.35 + Math.random() * 0.35;
        meteor = { x: way > 0 ? Math.random() * w * 0.5 : w - Math.random() * w * 0.5, y: Math.random() * h * 0.45, vx: way * speed, vy: speed * slope, age: 0 };
      }
      meteor.age += dt / 0.95;
      meteor.x += meteor.vx * dt;
      meteor.y += meteor.vy * dt;
      if (meteor.age >= 1) [meteor, wait] = [null, 9 + Math.random() * 14];
    };
    const drawMeteor = () => {
      if (!meteor) return;
      const glow = Math.sin(Math.PI * meteor.age) * strength;
      const [tx, ty] = [meteor.x - meteor.vx * 0.2, meteor.y - meteor.vy * 0.2];
      const g = ctx.createLinearGradient(meteor.x, meteor.y, tx, ty);
      g.addColorStop(0, `rgba(${colour},${0.9 * glow})`);
      g.addColorStop(1, `rgba(${colour},0)`);
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(meteor.x, meteor.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      drawn = { colour, stars: [], line: meteor && [meteor.x, meteor.y, meteor.x - meteor.vx * 0.2, meteor.y - meteor.vy * 0.2, 0.9 * Math.sin(Math.PI * meteor.age) * strength] };
      drawMeteor();
      const age = wave ? Math.max(0, t - wave.at) / WAVE.life : 1;
      if (age >= 1) wave = null;
      const front = (1 - (1 - age) ** 2) * (wave ? Math.hypot(Math.max(wave.x, w - wave.x), Math.max(wave.y, h - wave.y)) : 0) * 1.2;
      for (const star of stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(t * 1.3 + star.phase);
        let s = star;
        let lift = 0;
        if (wave) {
          const [dx, dy] = [star.x - wave.x, star.y - wave.y];
          const d = Math.hypot(dx, dy) || 1;
          lift = Math.exp(-(((d - front) / WAVE.wide) ** 2)) * (1 - Math.max(0, age));
          const push = (lift * WAVE.push) / d;
          s = { ...star, x: star.x + dx * push, y: star.y + dy * push, r: star.r * (1 + lift * 0.9) };
        }
        const alpha = Math.min(1, twinkle + lift) * strength;
        drawn.stars.push([s.x, s.y, s.r, alpha].map((n) => Math.round(n * 1000) / 1000));
        if (s.r > 1.4) {
          const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 5);
          g.addColorStop(0, `rgba(${colour},${0.35 * alpha})`);
          g.addColorStop(1, `rgba(${colour},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(${colour},${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const r of ripples) {
        const p = r.age / RIPPLE_LIFE;
        const ease = 1 - (1 - p) ** 3;
        ctx.strokeStyle = `rgba(${colour},${(1 - p) * 0.45 * strength})`;
        ctx.lineWidth = 1;
        for (const k of [1, 0.55]) {
          ctx.beginPath();
          ctx.arc(r.x, r.y, 2 + ease * 16 * k, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    };

    const still = reducedMotion();
    readTheme();
    resize();
    window.addEventListener('resize', resize);
    const themes = new MutationObserver(() => (readTheme(), still && draw(0)));
    themes.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // the first frame can be timed from before this started; and don't jump after a background tab
      last = now;
      if (stopped) return;
      if (!still && !held()) {
        clock += dt;
        step(dt);
        shoot(dt);
      }
      draw(still ? 0 : clock);
      if (!still) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      themes.disconnect();
    };
  }, []);

  return <canvas ref={ref} data-stars aria-hidden className="pointer-events-none fixed inset-0 h-full w-full" />;
}
