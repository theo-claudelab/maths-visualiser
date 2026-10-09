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
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * A slowly drifting field of stars. When two stars meet they bounce off each
 * other (an elastic collision, so they head back the way they came along the
 * line between them), leaving a soft ripple like a drop in water. They also
 * bounce off the edges of the screen.
 * Colours come from the --star CSS variable: light stars in dark mode,
 * dark "inverted" stars in light mode.
 */
export function StarField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let stars: Star[] = [];
    const ripples: Ripple[] = [];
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
      stars = stars.slice(0, target);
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

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(t * 1.3 + s.phase);
        const alpha = twinkle * strength;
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
    // Follow theme changes (the "dark" class on <html>); a still sky needs redrawing by hand
    const observer = new MutationObserver(() => {
      readTheme();
      if (still) draw(0);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', resize);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); // don't jump after a background tab
      last = now;
      if (!still) step(dt);
      draw(still ? 0 : now / 1000);
      if (!still) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 h-full w-full" />;
}
