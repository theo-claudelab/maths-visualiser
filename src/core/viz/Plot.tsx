import { useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { linear, niceStep, svgPoint, ticks } from './scale';

export interface PlotViewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface PlotScale {
  sx: (x: number) => number;
  sy: (y: number) => number;
  vp: PlotViewport;
  /** Size of one grid unit in pixels. */
  unit: number;
}

interface Props {
  viewport: PlotViewport;
  children?: (s: PlotScale) => ReactNode;
  /** Makes the plot clickable; receives the nearest whole-number point. */
  onPick?: (x: number, y: number) => void;
  ariaLabel: string;
  xLabel?: string;
  yLabel?: string;
}

const SIZE = 520;
const PAD = 30;

/** A square coordinate grid with axes. Children draw into it using the scale functions and are clipped to the grid. */
export function Plot({ viewport: vp, children, onPick, ariaLabel, xLabel = 'x', yLabel = 'y' }: Props) {
  const clipId = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const sx = linear(vp.xMin, vp.xMax, PAD, SIZE - PAD);
  const sy = linear(vp.yMin, vp.yMax, SIZE - PAD, PAD);
  const unit = (SIZE - 2 * PAD) / (vp.xMax - vp.xMin);
  // Each axis gets its own spacing, so a tall parabola still has sensible labels
  const gridFor = (span: number) => (span <= 40 ? 1 : niceStep(span, 20));
  const labelFor = (span: number) => (span <= 10 ? 1 : span <= 20 ? 2 : niceStep(span, 8));
  const [gridX, gridY] = [gridFor(vp.xMax - vp.xMin), gridFor(vp.yMax - vp.yMin)];
  const [labelX, labelY] = [labelFor(vp.xMax - vp.xMin), labelFor(vp.yMax - vp.yMin)];
  const axisX = Math.min(Math.max(0, vp.yMin), vp.yMax);
  const axisY = Math.min(Math.max(0, vp.xMin), vp.xMax);
  const fmt = (n: number) => (n < 0 ? `−${-n}` : `${n}`);

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = svgPoint(e, svgRef.current!);
    const x = Math.round(vp.xMin + ((p.x - PAD) / (SIZE - 2 * PAD)) * (vp.xMax - vp.xMin));
    const y = Math.round(vp.yMax - ((p.y - PAD) / (SIZE - 2 * PAD)) * (vp.yMax - vp.yMin));
    if (x < vp.xMin || x > vp.xMax || y < vp.yMin || y > vp.yMax) return null;
    return { x, y };
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className={onPick ? 'w-full cursor-crosshair touch-manipulation select-none' : 'w-full select-none'}
      role="img"
      aria-label={ariaLabel}
      onPointerMove={onPick ? (e) => setHover(pick(e)) : undefined}
      onPointerLeave={onPick ? () => setHover(null) : undefined}
      onPointerDown={
        onPick
          ? (e) => {
              const p = pick(e);
              if (p) onPick(p.x, p.y);
            }
          : undefined
      }
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={PAD} y={PAD} width={SIZE - 2 * PAD} height={SIZE - 2 * PAD} />
        </clipPath>
      </defs>

      {ticks(vp.xMin, vp.xMax, gridX).map((t) => (
        <line key={`gx${t}`} x1={sx(t)} x2={sx(t)} y1={PAD} y2={SIZE - PAD} stroke="var(--grid)" strokeWidth={1} />
      ))}
      {ticks(vp.yMin, vp.yMax, gridY).map((t) => (
        <line key={`gy${t}`} y1={sy(t)} y2={sy(t)} x1={PAD} x2={SIZE - PAD} stroke="var(--grid)" strokeWidth={1} />
      ))}

      <g clipPath={`url(#${clipId})`}>{children?.({ sx, sy, vp, unit })}</g>

      {/* axes on top of shading so they stay readable */}
      <line x1={PAD} x2={SIZE - PAD} y1={sy(axisX)} y2={sy(axisX)} stroke="var(--axis)" strokeWidth={1.6} />
      <line y1={PAD} y2={SIZE - PAD} x1={sx(axisY)} x2={sx(axisY)} stroke="var(--axis)" strokeWidth={1.6} />
      {ticks(vp.xMin, vp.xMax, labelX)
        .filter((t) => t !== axisY)
        .map((t) => (
          <text key={`lx${t}`} x={sx(t)} y={Math.min(sy(axisX) + 18, SIZE - PAD + 18)} textAnchor="middle" fontSize={14} fill="var(--muted)">
            {fmt(t)}
          </text>
        ))}
      {ticks(vp.yMin, vp.yMax, labelY)
        .filter((t) => t !== axisX)
        .map((t) => (
          <text key={`ly${t}`} x={Math.max(sx(axisY) - 6, PAD - 6)} y={sy(t) + 5} textAnchor="end" fontSize={14} fill="var(--muted)">
            {fmt(t)}
          </text>
        ))}
      <text x={SIZE - PAD + 12} y={sy(axisX) + 4} fontSize={18} fontStyle="italic" fill="var(--fg)">
        {xLabel}
      </text>
      <text x={sx(axisY)} y={PAD - 10} textAnchor="middle" fontSize={18} fontStyle="italic" fill="var(--fg)">
        {yLabel}
      </text>

      {hover && onPick && (
        <g pointerEvents="none">
          <circle cx={sx(hover.x)} cy={sy(hover.y)} r={5} fill="none" stroke="var(--accent)" strokeWidth={1.5} strokeOpacity={0.6} />
          <text x={sx(hover.x) + 8} y={sy(hover.y) - 8} fontSize={14} fill="var(--accent)">
            ({fmt(hover.x)}, {fmt(hover.y)})
          </text>
        </g>
      )}
    </svg>
  );
}
