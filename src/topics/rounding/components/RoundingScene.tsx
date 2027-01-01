import { motion } from 'motion/react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { SPRING, SPRING_SNAPPY } from '@/core/ui/motion';
import { Panel, cx } from '@/core/ui/primitives';
import { checkRounding } from '../logic/rounding';
import type { RoundingSolution } from '../logic/rounding';

export function RoundingScene({ problem }: { problem: RoundingSolution }) {
  const stepper = useStepper(problem.steps);
  const at = stepper.index;
  const placeholder = problem.kind === 'bounds' ? 'Got an answer? e.g. 7.35 ≤ x < 7.45' : problem.kind === 'estimate' ? 'Got an estimate? e.g. 200' : 'Got an answer? e.g. 3.14';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkRounding(s, problem)} />
      </div>
      {(problem.strip || problem.line) && (
        <div className="cascade space-y-5">
          {problem.strip && (
            <Panel title="Where to cut">
              <DigitStrip strip={problem.strip} at={at} />
            </Panel>
          )}
          {problem.line && (
            <Panel title={problem.line.bounds ? 'Everything that rounds to it' : 'Which is it closer to?'}>
              <RoundLine line={problem.line} at={at} />
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}

/** The digits in boxes, a line after the last one kept, and the deciding digit lit up. */
function DigitStrip({ strip, at }: { strip: NonNullable<RoundingSolution['strip']>; at: number }) {
  const shown = at >= strip.step;
  const decide = at >= strip.step + 1;
  // Pad so the cut and the decider are always on screen (e.g. 45 to the nearest 1000)
  const lead = Math.max(0, -Math.min(0, strip.cut - 1));
  const digits = '0'.repeat(lead) + strip.digits;
  const point = strip.point + lead;
  const cut = strip.cut + lead;
  const decider = strip.decider + lead;
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="max-w-full overflow-x-auto px-2 pt-6 pb-2">
        <div className="relative flex items-end">
          {[...digits].map((d, i) => (
            <div key={i} className="flex items-end">
              {i === point && <span className="mx-0.5 mb-1 text-2xl font-bold text-fg">.</span>}
              <motion.div
                initial={false}
                animate={{
                  backgroundColor: decide && i === decider ? 'color-mix(in oklab, var(--warn) 30%, transparent)' : shown && i < cut ? 'color-mix(in oklab, var(--accent) 22%, transparent)' : 'rgba(0,0,0,0)',
                  scale: decide && i === decider ? 1.12 : 1,
                  opacity: shown && i >= cut && i !== decider ? 0.4 : 1,
                }}
                transition={SPRING_SNAPPY}
                className={cx('relative flex h-11 w-8 items-center justify-center rounded-lg border border-line font-mono text-xl font-semibold', i < lead && 'text-muted')}
              >
                {d}
                {decide && i === decider && <span className="absolute -top-6 text-[11px] font-semibold whitespace-nowrap text-warn">decides</span>}
              </motion.div>
              {shown && i === cut - 1 && <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={SPRING} className="mx-1 h-14 w-0.5 origin-bottom rounded-full bg-accent" />}
            </div>
          ))}
          {strip.point >= strip.digits.length && <span className="mx-0.5 mb-1 text-2xl font-bold text-muted">.</span>}
        </div>
      </div>
      {decide && (
        <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING} className="text-sm text-muted">
          {strip.up ? '5 or more: round up' : '4 or less: round down'} → <b className="font-mono text-fg">{strip.result}</b>
        </motion.p>
      )}
    </div>
  );
}

/** The two rounded values either side, the halfway mark, and where the number sits. */
function RoundLine({ line, at }: { line: NonNullable<RoundingSolution['line']>; at: number }) {
  const W = 340;
  const P = 30;
  const span = line.hi - line.lo || 1;
  const sx = (v: number) => P + ((v - line.lo) / span) * (W - 2 * P);
  const on = at >= line.step;
  const closer = Math.abs(line.x - line.lo) < Math.abs(line.x - line.hi) ? 'lo' : 'hi';
  return (
    <svg viewBox={`0 0 ${W} 96`} className="w-full select-none" role="img" aria-label="Number line">
      {line.bounds && (
        <motion.rect x={sx(line.lo)} y={38} height={12} initial={{ width: 0 }} animate={{ width: on ? sx(line.hi) - sx(line.lo) : 0 }} transition={SPRING} fill="var(--accent)" fillOpacity={0.3} rx={6} />
      )}
      <line x1={P - 10} x2={W - P + 10} y1={44} y2={44} stroke="var(--axis)" strokeWidth={2} />
      {[
        ['lo', line.lo, line.loLabel],
        ['hi', line.hi, line.hiLabel],
      ].map(([k, v, label]) => (
        <g key={k as string}>
          <line x1={sx(v as number)} x2={sx(v as number)} y1={34} y2={54} stroke="var(--axis)" strokeWidth={2} />
          {line.bounds ? (
            <circle cx={sx(v as number)} cy={44} r={6} fill={k === 'lo' ? 'var(--accent)' : 'var(--surface)'} stroke="var(--accent)" strokeWidth={2} />
          ) : null}
          <text x={sx(v as number)} y={74} textAnchor="middle" fontSize={15} fontWeight={700} fill={!line.bounds && on && closer === k ? 'var(--good)' : 'var(--fg)'}>
            {label as string}
          </text>
        </g>
      ))}
      {!line.bounds && (
        <g>
          <line x1={sx(line.mid)} x2={sx(line.mid)} y1={38} y2={50} stroke="var(--muted)" strokeDasharray="3 3" />
          <text x={sx(line.mid)} y={90} textAnchor="middle" fontSize={11} fill="var(--muted)">
            halfway
          </text>
        </g>
      )}
      <motion.g initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.2 }}>
        <circle cx={sx(line.x)} cy={44} r={line.bounds ? 4 : 6} fill="var(--warn)" />
        <text x={sx(line.x)} y={24} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--warn)">
          {line.xLabel}
        </text>
      </motion.g>
    </svg>
  );
}
