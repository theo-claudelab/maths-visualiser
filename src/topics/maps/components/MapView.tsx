import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cx } from '@/core/ui/primitives';
import { fit, project } from '../logic/maps';

export interface Pin { lat: number; lon: number; label: string; end?: boolean }
/** A circle of `r` pixels, however far in you are. */
export interface Spot { id: string; lat: number; lon: number; r: number; color: string; label: string }
export interface Area { id: string; color: string; points: [number, number][] }

/** A map from OpenStreetMap's tiles: drag to move, pinch or the buttons to zoom. */
export function MapView({ pins, line, spots = [], areas = [], middle, picked, onPick, zoom = 11, height = 320 }: { pins: Pin[]; line?: [number, number][]; spots?: Spot[]; areas?: Area[]; /** Where to look, rather than wherever fits the pins. */ middle?: [number, number]; picked?: string | null; onPick?: (id: string) => void; zoom?: number; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [view, setView] = useState<{ x: number; y: number; z: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const points: [number, number][] = middle ? [middle] : [...pins.map((p): [number, number] => [p.lat, p.lon]), ...(line ?? [])];
  const key = JSON.stringify(middle ? [middle, zoom] : pins.map((p) => [p.lat, p.lon])) + (line?.length ?? 0);
  useEffect(() => {
    if (w && points.length) setView(points.length === 1 ? { ...fit(points, w, height, zoom), z: zoom } : fit(points, w, height));
  }, [key, w > 0]); // the points are described by key

  // Zooming keeps whatever's under the fingers (or the middle) where it is
  const zoomBy = (by: number, px = w / 2, py = height / 2) =>
    setView((v) => {
      if (!v) return v;
      const z = Math.max(1, Math.min(18, v.z + by));
      const [a, b] = [256 * 2 ** v.z, 256 * 2 ** z];
      return { z, x: v.x + (px - w / 2) * (1 / a - 1 / b), y: v.y + (py - height / 2) * (1 / a - 1 / b) };
    });
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const spread = () => {
    const [a, b] = [...touches.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const start = useRef(0);

  const size = view ? 256 * 2 ** view.z : 0;
  const at = (lat: number, lon: number): [number, number] => {
    const [x, y] = project(lat, lon);
    // The world goes round, so use whichever copy of the place is nearest the middle
    const dx = x - view!.x;
    return [(dx - Math.round(dx)) * size + w / 2, (y - view!.y) * size + height / 2];
  };
  const tiles: { key: string; src: string; left: number; top: number }[] = [];
  if (view && w) {
    const n = 2 ** view.z;
    const [left, top] = [view.x * size - w / 2, view.y * size - height / 2];
    for (let tx = Math.floor(left / 256); tx * 256 < left + w; tx++)
      for (let ty = Math.max(0, Math.floor(top / 256)); ty * 256 < top + height && ty < n; ty++)
        tiles.push({ key: `${view.z}/${tx}/${ty}`, src: `https://tile.openstreetmap.org/${view.z}/${((tx % n) + n) % n}/${ty}.png`, left: Math.round(tx * 256 - left), top: Math.round(ty * 256 - top) });
  }
  const button = 'flex size-10 items-center justify-center text-xl leading-none hover:text-accent';
  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-surface">
      <div
        ref={box}
        role="application"
        aria-label={`Map${pins.length ? ` showing ${pins.map((p) => p.label).join(', ')}` : ''}. Arrow keys move it, plus and minus zoom.`}
        tabIndex={0}
        style={{ height }}
        className="relative cursor-grab touch-none overflow-hidden bg-surface-2 select-none active:cursor-grabbing"
        onKeyDown={(e) => {
          const move = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key];
          if (move) setView((v) => v && { ...v, x: v.x + move[0] / size, y: v.y + move[1] / size });
          else if (e.key === '+' || e.key === '=') zoomBy(1);
          else if (e.key === '-') zoomBy(-1);
          else return;
          e.preventDefault();
        }}
        onDoubleClick={(e) => {
          const r = box.current!.getBoundingClientRect();
          zoomBy(1, e.clientX - r.left, e.clientY - r.top);
        }}
        onPointerDown={(e) => {
          if ((e.target as Element).closest('button, [data-spot]')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (touches.current.size === 2) start.current = spread();
        }}
        onPointerMove={(e) => {
          const was = touches.current.get(e.pointerId);
          if (!was) return;
          const [dx, dy] = [e.clientX - was.x, e.clientY - was.y];
          touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const many = touches.current.size;
          setView((v) => v && { ...v, x: v.x - dx / size / many, y: Math.max(0, Math.min(1, v.y - dy / size / many)) });
          if (many === 2 && start.current) {
            const by = Math.log2(spread() / start.current);
            if (Math.abs(by) > 0.6) {
              start.current = spread();
              zoomBy(Math.sign(by));
            }
          }
        }}
        onPointerUp={(e) => touches.current.delete(e.pointerId)}
        onPointerCancel={(e) => touches.current.delete(e.pointerId)}
      >
        {tiles.map((t) => <img key={t.key} src={t.src} alt="" draggable={false} width={256} height={256} className="absolute max-w-none dark:brightness-75 dark:contrast-110" style={{ left: t.left, top: t.top }} />)}
        {view && w > 0 && (
          <svg aria-hidden className="pointer-events-none absolute inset-0 size-full">
            {areas.map((a) => {
              // Every corner goes by the first, so a shape is never split across the two sides of the map
              const [x0, y0] = project(...a.points[0]);
              const [ax, ay] = at(...a.points[0]);
              return <polygon key={a.id} points={a.points.map(([la, lo]) => { const [x, y] = project(la, lo); return `${(ax + (x - x0) * size).toFixed(1)},${(ay + (y - y0) * size).toFixed(1)}`; }).join(' ')} fill={a.color} fillOpacity={a.id === picked ? 0.6 : 0.32} stroke={a.color} strokeWidth={a.id === picked ? 3 : 1.5} />;
            })}
            {spots.map((s) => {
              const [x, y] = at(s.lat, s.lon);
              if (x < -40 || y < -40 || x > w + 40 || y > height + 40) return null;
              return (
                <g key={s.id} data-spot transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className="pointer-events-auto cursor-pointer" onClick={() => onPick?.(s.id)}>
                  <circle r={Math.max(16, s.r)} fill="transparent" />
                  <circle r={s.r} fill={s.color} fillOpacity={s.id === picked ? 0.9 : 0.5} stroke={s.id === picked ? '#fff' : s.color} strokeWidth={s.id === picked ? 3 : 1.5} />
                </g>
              );
            })}
            {line && ['#fff', '#4f46e5'].map((c, i) => <polyline key={c} points={line.map(([a, b]) => at(a, b).map((n) => n.toFixed(1)).join()).join(' ')} fill="none" stroke={c} strokeWidth={i ? 5 : 9} strokeLinejoin="round" strokeLinecap="round" />)}
            {pins.map((p, i) => {
              const [x, y] = at(p.lat, p.lon);
              return <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}><path d="M0 0C-4-8-11-12-11-20a11 11 0 0 1 22 0C11-12 4-8 0 0Z" fill={p.end === false ? '#0f766e' : '#e11d48'} stroke="#fff" strokeWidth="2" /><circle cy="-20" r="4" fill="#fff" /></g>;
            })}
          </svg>
        )}
        <div className="absolute top-3 right-3 flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
          <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1)} className={button}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => zoomBy(-1)} className={button}>−</button>
        </div>
      </div>
      <p className={cx('px-4 py-2 text-right text-xs text-muted')}>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="hover:underline">OpenStreetMap contributors</a></p>
    </div>
  );
}
