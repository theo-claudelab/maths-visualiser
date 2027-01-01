import { useEffect, useId, useRef, useState } from 'react';
import { cx } from '../ui/primitives';
import { linear, niceStep, ticks } from './scale';

interface Props {
  /** One value per place along the bottom, in order. */
  values: number[];
  /** What the place is called in the readout, e.g. "Mon 14:00". */
  name: (i: number) => string;
  /** Which places get a label along the bottom, and what it says. */
  marks: { at: number; text: string }[];
  format: (v: number) => string;
  /** Shorter wording for the scale, when `format` is too wide for it. */
  scale?: (v: number) => string;
  kind?: 'line' | 'bar';
  title: string;
  /** Start the scale from 0 (bars always do). */
  zero?: boolean;
  max?: number;
  dim?: boolean;
}

const H = 210;
const M = { top: 14, right: 10, bottom: 26, left: 50 };

/**
 * One series over time: a line or bars, with a crosshair that reads out the nearest value. ← and → move it
 * from the keyboard, and the same numbers are there as a table.
 */
export function SeriesChart({ values, name, marks, format, scale = format, kind = 'line', title, zero, max, dim }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(600);
  const [at, setAt] = useState<number | null>(null);
  const fill = useId();
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(240, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = values.length;
  if (!n) return null;
  let lo = kind === 'bar' || zero ? Math.min(0, ...values) : Math.min(...values);
  let hi = max ?? Math.max(...values);
  if (hi - lo < 1e-9) [lo, hi] = [kind === 'bar' || zero ? 0 : lo - Math.max(1, Math.abs(lo) * 0.05), hi + Math.max(1, Math.abs(hi) * 0.05)];
  const step = niceStep(hi - lo, 4);
  lo = Math.floor(lo / step + 1e-9) * step;
  if (max === undefined) hi = Math.ceil(hi / step - 1e-9) * step;
  const slot = (W - M.left - M.right) / n;
  const x = kind === 'bar' ? (i: number) => M.left + slot * (i + 0.5) : linear(0, Math.max(1, n - 1), M.left, W - M.right);
  const y = linear(lo, hi, H - M.bottom, M.top);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const bar = Math.min(24, Math.max(1, slot - 2));
  const point = at === null || at >= n ? null : at;

  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    const f = kind === 'bar' ? (clientX - r.left - M.left) / slot - 0.5 : ((clientX - r.left - M.left) / (W - M.left - M.right)) * (n - 1);
    setAt(Math.max(0, Math.min(n - 1, Math.round(f))));
  };
  return (
    <div>
      <div
        ref={box}
        className={cx('relative rounded-xl transition-opacity duration-200', dim && 'opacity-50')}
        style={{ touchAction: 'pan-y' }}
        tabIndex={0}
        role="group"
        aria-label={`${title}. Use the left and right arrows to read values.`}
        onPointerMove={(e) => move(e.clientX)}
        onPointerDown={(e) => move(e.clientX)}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!d) return;
          e.preventDefault();
          setAt((i) => Math.max(0, Math.min(n - 1, (i ?? (d > 0 ? -1 : n)) + d)));
        }}
      >
        <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} className="block select-none" aria-hidden>
          <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity={0.22} />
            <stop offset="1" stopColor="var(--accent)" stopOpacity={0} />
          </linearGradient>
          {ticks(lo, hi, step).map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
              <text x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="central" fontSize={11} fill="var(--muted)">
                {scale(t)}
              </text>
            </g>
          ))}
          {marks.map((m) => (
            <text key={m.at} x={x(m.at)} y={H - 8} textAnchor={x(m.at) > W - 26 ? 'end' : 'middle'} fontSize={11} fill="var(--muted)">
              {m.text}
            </text>
          ))}
          {kind === 'line' ? (
            <g key={title} className="wipe">
              <path d={`${line}L${x(n - 1)} ${H - M.bottom}L${x(0)} ${H - M.bottom}Z`} fill={`url(#${fill})`} />
              <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            </g>
          ) : (
            values.map((v, i) => {
              const h = Math.max(0, y(0) - y(v));
              const r = Math.min(4, bar / 2, h);
              return <path key={i} className="grow-up transition-opacity" style={{ animationDelay: `${(i / n) * 350}ms` }} d={`M${x(i) - bar / 2} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}v${h - r}Z`} fill="var(--accent)" opacity={point === null || point === i ? 1 : 0.55} />;
            })
          )}
          {point !== null && (
            <g>
              <line x1={x(point)} x2={x(point)} y1={M.top} y2={H - M.bottom} stroke="var(--axis)" />
              {kind === 'line' && <circle cx={x(point)} cy={y(values[point])} r={5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />}
            </g>
          )}
        </svg>
        {point !== null && (
          <div role="status" className="pointer-events-none absolute top-0 z-10 rounded-xl border border-line bg-surface-2 px-3 py-1.5 text-sm whitespace-nowrap shadow-lg" style={x(point) > W / 2 ? { right: W - x(point) + 10 } : { left: x(point) + 10 }}>
            <b className="block font-semibold tabular-nums">{format(values[point])}</b>
            <span className="text-xs text-muted">{name(point)}</span>
          </div>
        )}
      </div>
      <details className="mt-2 text-xs text-muted">
        <summary className="cursor-pointer hover:text-fg">Show as a table</summary>
        <div className="mt-2 max-h-56 overflow-y-auto">
          <table className="w-full tabular-nums">
            <tbody>
              {values.map((v, i) => (
                <tr key={i} className="border-t border-line">
                  <th scope="row" className="py-1 text-left font-normal">
                    {name(i)}
                  </th>
                  <td className="text-right text-fg">{format(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
