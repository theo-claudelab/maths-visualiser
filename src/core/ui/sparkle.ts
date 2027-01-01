import { burst } from './StarField';

const COLORS = ['var(--accent)', 'var(--cursor)', 'var(--s3)', 'var(--s4)', 'var(--good)'];

/** A little shower of sparks out of something that went well, and a wave through the stars behind it. */
export function sparkle(from: Element | null | undefined, many = 16) {
  if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = from.getBoundingClientRect();
  if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
  const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
  burst(x, y);
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:55';
  document.body.append(layer);
  const all = Array.from({ length: many }, (_, i) => {
    const dot = document.createElement('i');
    const size = 4 + Math.random() * 5;
    const round = i % 3 > 0;
    dot.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;border-radius:${round ? '50%' : '1px'};background:${COLORS[i % COLORS.length]}`;
    layer.append(dot);
    // Out to an oval round the thing itself, then falling a little
    const a = (i / many) * Math.PI * 2 + Math.random() * 0.5;
    const far = 0.75 + Math.random() * 0.6;
    const [dx, dy] = [Math.cos(a) * (Math.min(r.width / 2, 170) + 26) * far, Math.sin(a) * (Math.min(r.height / 2, 90) + 34) * far];
    return dot.animate(
      [
        { transform: 'translate(0,0) scale(0)', opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) scale(1) rotate(160deg)`, opacity: 1, offset: 0.55, easing: 'ease-in' },
        { transform: `translate(${dx * 1.12}px,${dy + 34}px) scale(0) rotate(320deg)`, opacity: 0 },
      ],
      { duration: 750 + Math.random() * 450, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' },
    ).finished;
  });
  void Promise.allSettled(all).then(() => layer.remove());
}
