import type { ReactNode } from 'react';
import { linear, niceStep, ticks } from './scale';

export interface ChartScale {
  sx: (x: number) => number;
  sy: (y: number) => number;
  /** Pixel position of y = 0. */
  y0: number;
}

interface Props {
  xMin: number;
  xMax: number;
  yMax: number;
  xLabel?: string;
  yLabel?: string;
  /** Custom x tick labels at given positions (e.g. categories); otherwise nice numeric ticks. */
  xTicks?: { at: number; label: string }[];
  children: (s: ChartScale) => ReactNode;
  ariaLabel: string;
}

const W = 560;
const H = 300;
const L = 52;
const R = 16;
const T = 16;
const B = 44;

/** Simple axes for statistics charts: bars, histograms, polygons and curves. */
export function Chart({ xMin, xMax, yMax, xLabel, yLabel, xTicks, children, ariaLabel }: Props) {
  const top = yMax <= 0 ? 1 : yMax * 1.1;
  const sx = linear(xMin, xMax, L, W - R);
  const sy = linear(0, top, H - B, T);
  const yStep = niceStep(top, 6);
  const xt = xTicks ?? ticks(xMin, xMax, niceStep(xMax - xMin, 8)).map((t) => ({ at: t, label: String(+t.toFixed(4)) }));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={ariaLabel}>
      {ticks(0, top, yStep).map((t) => (
        <g key={`y${t}`}>
          <line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} stroke="var(--grid)" />
          <text x={L - 8} y={sy(t) + 4} textAnchor="end" fontSize={14} fill="var(--muted)">
            {+t.toFixed(4)}
          </text>
        </g>
      ))}
      {children({ sx, sy, y0: sy(0) })}
      <line x1={L} x2={W - R} y1={sy(0)} y2={sy(0)} stroke="var(--axis)" strokeWidth={1.5} />
      <line x1={L} x2={L} y1={T} y2={sy(0)} stroke="var(--axis)" strokeWidth={1.5} />
      {xt.map((t) => (
        <text key={`x${t.at}${t.label}`} x={sx(t.at)} y={H - B + 18} textAnchor="middle" fontSize={14} fill="var(--muted)">
          {t.label}
        </text>
      ))}
      {xLabel && (
        <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" fontSize={15} fill="var(--fg)">
          {xLabel}
        </text>
      )}
      {yLabel && (
        <text x={14} y={(T + H - B) / 2} textAnchor="middle" fontSize={15} fill="var(--fg)" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>
          {yLabel}
        </text>
      )}
    </svg>
  );
}
