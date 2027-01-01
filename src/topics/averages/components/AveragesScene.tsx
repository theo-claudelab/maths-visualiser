import { AnimatePresence, motion } from 'motion/react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { SPRING, SPRING_SNAPPY } from '@/core/ui/motion';
import { Panel } from '@/core/ui/primitives';
import { checkAverages } from '../logic/averages';
import type { AveragesSolution } from '../logic/averages';

export function AveragesScene({ problem }: { problem: AveragesSolution }) {
  const stepper = useStepper(problem.steps);
  const placeholder = problem.kind === 'missing' ? 'Got an answer? e.g. 8' : problem.measures.length === 1 ? 'Got an answer? e.g. 7' : 'e.g. mean 7, median 6, mode 5, range 8';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkAverages(s, problem)} />
      </div>
      <Panel title="Dot plot">
        <DotPlot sol={problem} at={stepper.index} />
      </Panel>
    </div>
  );
}

const W = 360;
const H = 230;
const PAD = 26;
const AXIS = 170;

/** Tick spacing that gives about 6–10 ticks. */
function tickStep(span: number) {
  const raw = span / 8;
  const p = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? p * 10;
}

/** Each value is a dot stacked over its place on a number line; the averages appear as the steps reach them. */
function DotPlot({ sol, at }: { sol: AveragesSolution; at: number }) {
  const nums = sol.values.map((v) => v.toNumber());
  const lo0 = Math.min(...nums);
  const hi0 = Math.max(...nums);
  const step = tickStep(hi0 - lo0 || 1);
  const lo = Math.floor(lo0 / step) * step - (hi0 === lo0 ? step : 0);
  const hi = Math.ceil(hi0 / step) * step + (hi0 === lo0 ? step : 0);
  const sx = (v: number) => PAD + ((v - lo) / (hi - lo || 1)) * (W - 2 * PAD);
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(+t.toFixed(6));
  // Stack equal values
  const seen = new Map<number, number>();
  const dots = sol.values.map((_, i) => {
    const k = seen.get(nums[i]) ?? 0;
    seen.set(nums[i], k + 1);
    return { i, x: sx(nums[i]), level: k };
  });
  const tallest = Math.max(...seen.values());
  const gap = Math.min(18, (AXIS - 50) / tallest);
  const r = Math.min(7, gap / 2 - 1);
  const show = (k: keyof AveragesSolution['showAt']) => sol.showAt[k] !== undefined && at >= sol.showAt[k]!;
  const mean = sol.results.mean?.[0]?.toNumber();
  const median = sol.results.median?.[0]?.toNumber();
  const modes = sol.results.mode?.map((m) => m.toNumber()) ?? [];
  const missingFound = sol.kind === 'missing' && at >= 2;
  const missingIndex = sol.kind === 'missing' ? sol.start.findIndex((t) => t.tex.startsWith('x')) : -1;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Dot plot of the data">
      {/* Mode: a glow behind the tallest column(s) */}
      <AnimatePresence>
        {show('mode') &&
          modes.map((m) => (
            <motion.rect
              key={`mode${m}`}
              x={sx(m) - 13}
              width={26}
              rx={13}
              initial={{ opacity: 0, y: AXIS, height: 0 }}
              animate={{ opacity: 1, y: AXIS - 10 - gap * (seen.get(m) ?? 1), height: 10 + gap * (seen.get(m) ?? 1) }}
              exit={{ opacity: 0 }}
              transition={SPRING}
              fill="var(--good)"
              fillOpacity={0.2}
              stroke="var(--good)"
              strokeOpacity={0.6}
            />
          ))}
      </AnimatePresence>

      {/* Range: a bracket over the whole spread */}
      <AnimatePresence>
        {show('range') && (
          <motion.g key="range" initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }} exit={{ opacity: 0 }} transition={SPRING} style={{ transformOrigin: `${(sx(lo0) + sx(hi0)) / 2}px 0px` }}>
            <path d={`M ${sx(lo0)} 30 v -8 H ${sx(hi0)} v 8`} fill="none" stroke="var(--s3)" strokeWidth={2} />
            <text x={(sx(lo0) + sx(hi0)) / 2} y={14} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--s3)">
              range {sol.results.range![0].toLatex({ decimals: true })}
            </text>
          </motion.g>
        )}
      </AnimatePresence>

      {/* Number line */}
      <line x1={PAD - 8} x2={W - PAD + 8} y1={AXIS} y2={AXIS} stroke="var(--axis)" strokeWidth={2} />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={sx(t)} x2={sx(t)} y1={AXIS - 4} y2={AXIS + 4} stroke="var(--axis)" />
          <text x={sx(t)} y={AXIS + 18} textAnchor="middle" fontSize={11} fill="var(--muted)">
            {t}
          </text>
        </g>
      ))}

      {/* The dots drop into place one after another */}
      {dots.map((d) => {
        const unknown = d.i === missingIndex && !missingFound;
        return (
          <motion.circle
            key={d.i}
            cx={d.x}
            r={r}
            initial={{ cy: -10, opacity: 0 }}
            animate={{ cy: AXIS - 10 - gap * d.level, opacity: unknown ? 0 : 1 }}
            transition={{ ...SPRING_SNAPPY, delay: 0.05 * d.i }}
            fill={d.i === missingIndex ? 'var(--good)' : 'var(--accent)'}
            stroke="var(--surface)"
            strokeWidth={1.5}
          />
        );
      })}

      {/* Median: a line through the middle value */}
      <AnimatePresence>
        {show('median') && median !== undefined && (
          <motion.g key="median" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING}>
            <line x1={sx(median)} x2={sx(median)} y1={44} y2={AXIS} stroke="var(--warn)" strokeWidth={2} strokeDasharray="5 4" />
            <text x={sx(median)} y={40} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--warn)">
              median
            </text>
          </motion.g>
        )}
      </AnimatePresence>

      {/* Mean: the point where the plot would balance */}
      <AnimatePresence>
        {show('mean') && mean !== undefined && (
          <motion.g key="mean" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING}>
            <path d={`M ${sx(mean)} ${AXIS + 1} l -9 15 h 18 z`} fill="var(--accent)" />
            <text x={sx(mean)} y={AXIS + 42} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--accent)">
              mean (balance point)
            </text>
          </motion.g>
        )}
      </AnimatePresence>
    </svg>
  );
}
