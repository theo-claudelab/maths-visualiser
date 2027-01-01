import { useEffect, useRef, useState } from 'react';
import { linear, niceStep, ticks } from './scale';

/** Up to three lines on the same scale. Each has its name at its end, so color is never the only way to tell. */
export interface Line { name: string; color: string; points: [number, number][] }
const H = 240;
const M = { top: 14, bottom: 26, left: 46 };

export function LinesChart({ lines, format, when, title, marks }: { lines: Line[]; format: (v: number) => string; when: (t: number) => string; title: string; marks: (from: number, to: number) => { at: number; text: string }[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(600);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(240, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const all = lines.flatMap((l) => l.points);
  if (all.length < 2) return null;
  const right = Math.min(W * 0.28, Math.max(...lines.map((l) => l.name.length)) * 7 + 16);
  const [from, to] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  let [lo, hi] = [Math.min(0, ...all.map((p) => p[1])), Math.max(0, ...all.map((p) => p[1]))];
  const step = niceStep(Math.max(hi - lo, 1e-6), 4);
  lo = Math.floor(lo / step + 1e-9) * step;
  hi = Math.ceil(hi / step - 1e-9) * step;
  const x = linear(from, to, M.left, W - right);
  const y = linear(lo, hi, H - M.bottom, M.top);
  const near = (l: Line, t: number) => l.points.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a));
  // Names at the ends, moved apart if they'd land on each other
  const ends = lines.map((l, i) => ({ i, y: y(l.points.at(-1)![1]) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) ends[k].y = Math.max(ends[k].y, ends[k - 1].y + 15);
  const over = ends.length ? ends.at(-1)!.y - (H - M.bottom) : 0;
  if (over > 0) ends.forEach((e) => (e.y -= over));
  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    setAt(Math.max(from, Math.min(to, from + ((clientX - r.left - M.left) / (W - right - M.left)) * (to - from))));
  };
  const longest = lines.reduce((a, b) => (b.points.length > a.points.length ? b : a));
  const snap = at === null ? null : near(longest, at)[0];
  return (
    <div>
      <div ref={box} className="relative rounded-xl" style={{ touchAction: 'pan-y' }} tabIndex={0} role="group" aria-label={`${title}. Use the left and right arrows to read values.`}
        onPointerMove={(e) => move(e.clientX)} onPointerDown={(e) => move(e.clientX)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!d) return;
          e.preventDefault();
          setAt((t) => Math.max(from, Math.min(to, (t ?? (d > 0 ? from : to)) + (d * (to - from)) / 50)));
        }}>
        <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} className="block select-none" aria-hidden>
          {ticks(lo, hi, step).map((t) => <g key={t}><line x1={M.left} x2={W - right} y1={y(t)} y2={y(t)} stroke={Math.abs(t) < 1e-9 ? 'var(--axis)' : 'var(--grid)'} /><text x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="central" fontSize={11} fill="var(--muted)">{format(t)}</text></g>)}
          {marks(from, to).map((m) => <text key={m.at} x={x(m.at)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--muted)">{m.text}</text>)}
          <g key={`${title}${lines.map((l) => l.points.length)}`} className="wipe">
            {lines.map((l) => <path key={l.name} d={l.points.map(([t, v], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join('')} fill="none" stroke={l.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
          </g>
          {ends.map((e) => <g key={e.i}><circle cx={W - right + 7} cy={e.y} r={3.5} fill={lines[e.i].color} /><text x={W - right + 14} y={e.y} dominantBaseline="central" fontSize={12} fontWeight={600} fill="var(--fg)">{lines[e.i].name.length * 7 > right - 14 ? `${lines[e.i].name.slice(0, Math.floor((right - 14) / 7) - 1)}…` : lines[e.i].name}</text></g>)}
          {snap !== null && <g><line x1={x(snap)} x2={x(snap)} y1={M.top} y2={H - M.bottom} stroke="var(--axis)" />{lines.map((l) => { const p = near(l, snap); return <circle key={l.name} cx={x(p[0])} cy={y(p[1])} r={5} fill={l.color} stroke="var(--surface)" strokeWidth={2} />; })}</g>}
        </svg>
        {snap !== null && (
          <div role="status" className="pointer-events-none absolute top-0 z-10 rounded-xl border border-line bg-surface-2 px-3 py-1.5 text-sm whitespace-nowrap shadow-lg" style={x(snap) > W / 2 ? { right: W - x(snap) + 10 } : { left: x(snap) + 10 }}>
            <span className="text-xs text-muted">{when(snap)}</span>
            {lines.map((l) => <span key={l.name} className="flex items-center gap-2"><i className="size-2 rounded-full" style={{ background: l.color }} /><span className="flex-1 pr-3">{l.name}</span><b className="font-semibold tabular-nums">{format(near(l, snap)[1])}</b></span>)}
          </div>
        )}
      </div>
      <details className="mt-2 text-xs text-muted">
        <summary className="cursor-pointer hover:text-fg">Show as a table</summary>
        <div className="mt-2 max-h-56 overflow-y-auto"><table className="w-full tabular-nums"><thead><tr><th />{lines.map((l) => <th key={l.name} scope="col" className="text-right font-medium text-fg">{l.name}</th>)}</tr></thead><tbody>{longest.points.map(([t]) => <tr key={t} className="border-t border-line"><th scope="row" className="py-1 text-left font-normal">{when(t)}</th>{lines.map((l) => <td key={l.name} className="text-right text-fg">{format(near(l, t)[1])}</td>)}</tr>)}</tbody></table></div>
      </details>
    </div>
  );
}
