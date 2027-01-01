import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { linear, niceStep, svgPoint, ticks } from './scale';

export interface NumberLineMarker {
  value: number;
  filled: boolean;
  /** Shown above the circle, e.g. "5/3" for a value that isn't on a labelled tick. */
  label?: string;
}

/** A shaded stretch of the line. `null` ends run off the edge with an arrow. */
export interface NumberLineSegment {
  from: number | null;
  to: number | null;
}

interface Props {
  min: number;
  max: number;
  segments?: NumberLineSegment[];
  markers?: NumberLineMarker[];
  /** Integers to highlight with dots, e.g. integer solutions. */
  dots?: number[];
  /** Makes the line clickable; receives the nearest integer. */
  onPick?: (value: number) => void;
  ariaLabel: string;
}

const W = 480;
const H = 96;
const PAD = 24;
const AXIS_Y = 46;

export function NumberLine({ min, max, segments = [], markers = [], dots = [], onPick, ariaLabel }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const x = linear(min, max, PAD, W - PAD);
  const span = max - min;
  const tickStep = span <= 40 ? 1 : niceStep(span, 20);
  const labelStep = span <= 16 ? 1 : span <= 32 ? 2 : niceStep(span, 10);
  const pick = (e: React.PointerEvent<SVGElement>) => {
    const p = svgPoint(e, svgRef.current!);
    const v = Math.round(min + ((p.x - PAD) / (W - 2 * PAD)) * span);
    return Math.max(min, Math.min(max, v));
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      className={onPick ? 'w-full cursor-pointer touch-none select-none' : 'w-full select-none'}
      role="img"
      aria-label={ariaLabel}
      onPointerMove={onPick ? (e) => setHover(pick(e)) : undefined}
      onPointerLeave={onPick ? () => setHover(null) : undefined}
      onPointerDown={onPick ? (e) => onPick(pick(e)) : undefined}
    >
      <defs>
        <marker id="nl-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill="var(--axis)" />
        </marker>
        <marker id="nl-arrow-accent" viewBox="0 0 10 10" refX="3" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill="var(--accent)" />
        </marker>
      </defs>

      {/* axis */}
      <line x1={PAD - 18} x2={W - PAD + 18} y1={AXIS_Y} y2={AXIS_Y} stroke="var(--axis)" strokeWidth={1.5} markerStart="url(#nl-arrow)" markerEnd="url(#nl-arrow)" />
      {ticks(min, max, tickStep).map((t) => {
        const labelled = Math.abs(t / labelStep - Math.round(t / labelStep)) < 1e-9;
        return (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={AXIS_Y - (labelled ? 7 : 4)} y2={AXIS_Y + (labelled ? 7 : 4)} stroke="var(--axis)" strokeWidth={1.2} />
            {labelled && (
              <text x={x(t)} y={AXIS_Y + 28} textAnchor="middle" fontSize={15} fill={t === 0 ? 'var(--fg)' : 'var(--muted)'} fontWeight={t === 0 ? 600 : 400}>
                {t < 0 ? `−${-t}` : t}
              </text>
            )}
          </g>
        );
      })}

      {/* shaded solution */}
      {segments.map((s, i) => {
        const x1 = s.from === null ? PAD - 14 : x(s.from);
        const x2 = s.to === null ? W - PAD + 14 : x(s.to);
        return (
          <motion.path
            key={`${i}-${s.from}-${s.to}-${min}-${max}`}
            d={s.from === null ? `M${x2} ${AXIS_Y} L${x1} ${AXIS_Y}` : `M${x1} ${AXIS_Y} L${x2} ${AXIS_Y}`}
            stroke="var(--accent)"
            strokeWidth={6}
            strokeLinecap="round"
            fill="none"
            markerEnd={s.from === null || s.to === null ? 'url(#nl-arrow-accent)' : undefined}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
          />
        );
      })}

      {dots.map((d) => (
        <motion.circle key={`dot-${d}`} cx={x(d)} cy={AXIS_Y - 20} r={4} fill="var(--good)" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + 0.03 * (d - min) }} />
      ))}

      {/* hover ghost */}
      {onPick && hover !== null && !markers.some((m) => m.value === hover) && (
        <circle cx={x(hover)} cy={AXIS_Y} r={8} fill="none" stroke="var(--accent)" strokeOpacity={0.4} strokeWidth={2} strokeDasharray="3 3" />
      )}

      <AnimatePresence>
        {markers.map((m, i) => (
          // Two can share a value, when a gap has the same point on both sides
          <g key={`${m.value}-${markers.slice(0, i).filter((o) => o.value === m.value).length}`}>
            <motion.circle
              cx={x(m.value)}
              cy={AXIS_Y}
              r={8.5}
              fill={m.filled ? 'var(--accent)' : 'var(--surface)'}
              stroke="var(--accent)"
              strokeWidth={2.6}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
            />
            {m.label && (
              <text x={x(m.value)} y={AXIS_Y - 18} textAnchor="middle" fontSize={13} fontWeight={600} fill="var(--accent)">
                {m.label}
              </text>
            )}
          </g>
        ))}
      </AnimatePresence>
    </svg>
  );
}
