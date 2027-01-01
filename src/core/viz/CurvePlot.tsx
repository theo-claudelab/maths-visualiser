import type { ReactNode } from 'react';
import { RichText } from '../ui/Tex';
import { Panel } from '../ui/primitives';
import { Plot } from './Plot';
import type { PlotScale, PlotViewport } from './Plot';

export interface Curve {
  f: (x: number) => number;
  /** Shown in the key; may have $math$. */
  name: string;
  color: string;
  dashed?: boolean;
}
interface Props {
  title: string;
  viewport: PlotViewport;
  curves: Curve[];
  /** Shades between the first curve and the axis. */
  shade?: { from: number; to: number };
  points?: { x: number; y: number; label?: string; open?: boolean; color?: string }[];
  note?: string;
  ariaLabel: string;
  xLabel?: string;
  children?: (s: PlotScale) => ReactNode;
}

const STEPS = 480;
/** Joined-up pieces of a curve, broken wherever it isn't defined or shoots off. */
function path({ f }: Curve, { sx, sy, vp }: PlotScale): string {
  const tall = vp.yMax - vp.yMin;
  let d = '';
  let pen = false;
  let was = 0;
  for (let i = 0; i <= STEPS; i++) {
    const x = vp.xMin + ((vp.xMax - vp.xMin) * i) / STEPS;
    const y = f(x);
    // Far off the top and then far off the bottom is a gap, not a line
    const jump = pen && Math.abs(y - was) > tall && Math.sign(y) !== Math.sign(was);
    if (!Number.isFinite(y) || jump) {
      pen = false;
      if (!jump) continue;
    }
    const held = Math.max(vp.yMin - tall * 2, Math.min(vp.yMax + tall * 2, y));
    d += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)} ${sy(held).toFixed(1)}`;
    [pen, was] = [true, y];
  }
  return d;
}
/** How high and low to show: enough for the middle of the curves, without one spike squashing the rest. */
export function heights(curves: Curve[], from: number, to: number, also: number[] = []): [number, number] {
  const all = curves.flatMap(({ f }) => Array.from({ length: 121 }, (_, i) => f(from + ((to - from) * i) / 120))).filter(Number.isFinite).sort((a, b) => a - b);
  const at = (q: number) => all[Math.round((all.length - 1) * q)] ?? 0;
  const middle = Math.max(1, at(0.75) - at(0.25));
  let lo = Math.min(0, Math.max(at(0), at(0.25) - 1.5 * middle), ...also);
  let hi = Math.max(0, Math.min(at(1), at(0.75) + 1.5 * middle), ...also);
  const room = (hi - lo || 2) * 0.12;
  [lo, hi] = [lo < 0 ? lo - room : lo - room / 2, hi + room];
  return hi - lo < 4 ? [Math.floor(lo - 1), Math.ceil(hi + 1)] : [lo, hi];
}

/** Curves on a grid, with a key when there's more than one, a shaded part and marked points. */
export function CurvePlot({ title, viewport, curves, shade, points = [], note, ariaLabel, xLabel, children }: Props) {
  return (
    <Panel title={title}>
      {curves.length > 1 && (
        <ul className="trickle mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-fg">
          {curves.map((c) => (
            <li key={c.name} className="flex items-center gap-2">
              <svg width="20" height="4" aria-hidden>
                <line x1="0" x2="20" y1="2" y2="2" stroke={c.color} strokeWidth="3" strokeDasharray={c.dashed ? '6 4' : undefined} />
              </svg>
              <RichText text={c.name} />
            </li>
          ))}
        </ul>
      )}
      <Plot viewport={viewport} ariaLabel={ariaLabel} xLabel={xLabel}>
        {(s) => (
          <g className="wipe">
            {shade &&
              (() => {
                const n = 160;
                const at = (i: number) => shade.from + ((shade.to - shade.from) * i) / n;
                const top = Array.from({ length: n + 1 }, (_, i) => `${s.sx(at(i)).toFixed(1)} ${s.sy(curves[0].f(at(i)) || 0).toFixed(1)}`).join('L');
                return <path d={`M${s.sx(shade.from)} ${s.sy(0)}L${top}L${s.sx(shade.to)} ${s.sy(0)}Z`} fill={curves[0].color} fillOpacity={0.22} />;
              })()}
            {curves.map((c) => (
              <path key={c.name} d={path(c, s)} fill="none" stroke={c.color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={c.dashed ? '9 7' : undefined} />
            ))}
            {children?.(s)}
            {points.map((p) => {
              const [x, y] = [s.sx(p.x), s.sy(p.y)];
              const left = x > 380;
              return (
                <g key={`${p.x},${p.y}`}>
                  <circle cx={x} cy={y} r={7} fill={p.open ? 'var(--surface)' : (p.color ?? 'var(--good)')} stroke={p.open ? (p.color ?? 'var(--good)') : 'var(--surface)'} strokeWidth={p.open ? 3 : 2} />
                  {p.label && (
                    <text x={x + (left ? -13 : 13)} y={Math.max(48, y - 11)} textAnchor={left ? 'end' : 'start'} fontSize={17} fontWeight={600} fill="var(--fg)" stroke="var(--surface)" strokeWidth={4} paintOrder="stroke">
                      {p.label}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}
      </Plot>
      {note && <p className="mt-3 text-sm text-muted"><RichText text={note} /></p>}
    </Panel>
  );
}
