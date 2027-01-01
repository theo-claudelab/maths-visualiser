import { motion } from 'motion/react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { SPRING, SPRING_SNAPPY } from '@/core/ui/motion';
import { Panel } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import type { Fraction } from '@/core/math/fraction';
import { checkFractions, ftex } from '../logic/fractions';
import type { Bar, FractionsSolution } from '../logic/fractions';

const COLOURS = ['var(--s2)', 'var(--s3)', 'var(--accent)'];

export function FractionsScene({ problem }: { problem: FractionsSolution }) {
  const stepper = useStepper(problem.steps);
  const at = stepper.index;
  const snapshot = [...problem.bars].reverse().find((b) => b.step <= at);
  const placeholder = problem.wantFraction ? 'Got an answer? e.g. 11/12 or 1 3/4' : 'Got an answer? e.g. 24 or 0.375';
  const showArea = problem.area && at >= problem.area.step;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkFractions(s, problem)} />
      </div>
      <div className="cascade space-y-5">
        {snapshot && (
          <Panel title="Bar model">
            <div className="space-y-4">
              {snapshot.rows.map((r, i) => (
                <BarRow key={i} bar={r} />
              ))}
            </div>
          </Panel>
        )}
        {problem.area && (
          <Panel title="Area model">
            <AreaModel a={problem.area.a} b={problem.area.b} on={!!showArea} />
          </Panel>
        )}
        {problem.amount && (
          <Panel title="Split into equal parts">
            <AmountBar {...problem.amount} on={at >= problem.amount.step} />
          </Panel>
        )}
      </div>
    </div>
  );
}

/** A fraction as bars: each whole split into `den` parts, with `num` parts shaded (over several wholes if top-heavy). */
function BarRow({ bar }: { bar: Bar }) {
  const den = Number(bar.den);
  const num = Number(bar.num);
  const wholes = Math.max(1, Math.ceil(num / den));
  const many = den > 24;
  return (
    <motion.div layout="position" transition={SPRING}>
      <div className="mb-1.5 text-lg" style={{ color: COLOURS[bar.colour] }}>
        <Tex math={bar.label} />
      </div>
      <div className="space-y-1.5">
        {Array.from({ length: wholes }, (_, w) => (
          <div key={w} className="flex h-7 overflow-hidden rounded-lg border border-line">
            {Array.from({ length: many ? 1 : den }, (_, i) => {
              const filled = many ? Math.min(1, Math.max(0, (num - w * den) / den)) : w * den + i < num ? 1 : 0;
              return (
                <motion.div
                  key={`${den}-${i}`}
                  layout
                  initial={{ opacity: 0, scaleY: 0.4 }}
                  animate={{ opacity: 1, scaleY: 1 }}
                  transition={{ ...SPRING_SNAPPY, delay: (w * den + i) * 0.015 }}
                  className="relative flex-1 border-r border-line last:border-r-0"
                >
                  <motion.div
                    className="absolute inset-y-0 left-0"
                    style={{ background: COLOURS[bar.colour] }}
                    initial={{ width: 0, opacity: 0.55 }}
                    animate={{ width: `${filled * 100}%`, opacity: 0.55 }}
                    transition={{ ...SPRING, delay: 0.15 + (w * den + i) * 0.03 }}
                  />
                </motion.div>
              );
            })}
          </div>
        ))}
      </div>
    </motion.div>
  );
}

/** a × b as an area: a of the columns, b of the rows; the overlap is the answer. */
function AreaModel({ a, b, on }: { a: Fraction; b: Fraction; on: boolean }) {
  const [cols, rows] = [Number(a.d), Number(b.d)];
  const [ca, rb] = [Number(a.n), Number(b.n)];
  const S = 240;
  const [w, h] = [S / cols, S / rows];
  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${S + 2} ${S + 2}`} className="w-full max-w-[16rem] select-none" role="img" aria-label="Area model">
        {Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => {
            const inA = c < ca;
            const inB = r < rb;
            return (
              <motion.rect
                key={`${r}-${c}`}
                x={1 + c * w}
                y={1 + r * h}
                width={w}
                height={h}
                stroke="var(--line)"
                strokeWidth={1}
                initial={false}
                animate={{ fill: on && inA && inB ? 'var(--accent)' : inA ? 'var(--s2)' : inB && on ? 'var(--s3)' : 'var(--surface-2)', fillOpacity: on && inA && inB ? 0.8 : inA || (inB && on) ? 0.3 : 1 }}
                transition={{ ...SPRING, delay: on ? (r + c) * 0.03 : 0 }}
              />
            );
          }),
        )}
      </svg>
      <p className="mt-2 text-center text-sm text-muted">
        <Tex math={ftex(a)} /> of the width, <Tex math={ftex(b)} /> of the height: the overlap is <Tex math={`\\frac{${ca * rb}}{${cols * rows}}`} className="text-accent" />
      </p>
    </div>
  );
}

/** "3/5 of 40": 40 split into 5 equal parts, 3 of them shaded. */
function AmountBar({ total, den, num, on }: { total: Fraction; den: bigint; num: bigint; on: boolean }) {
  const d = Number(den);
  const part = total.div(den);
  const show = (x: Fraction) => (x.isTerminating() ? x.toDecimalString() : ftex(x));
  return (
    <div>
      <div className="flex h-12 overflow-hidden rounded-xl border border-line">
        {Array.from({ length: Math.min(d, 24) }, (_, i) => (
          <motion.div
            key={i}
            className="flex flex-1 items-center justify-center border-r border-line text-xs font-semibold last:border-r-0"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: on ? 1 : 0.4, y: 0, backgroundColor: on && i < Number(num) ? 'color-mix(in oklab, var(--accent) 40%, transparent)' : 'transparent' }}
            transition={{ ...SPRING_SNAPPY, delay: i * 0.06 }}
          >
            {d <= 12 && show(part)}
          </motion.div>
        ))}
      </div>
      <p className="mt-2 text-center text-sm text-muted">
        <Tex math={show(total)} /> in <Tex math={`${d}`} /> parts of <Tex math={show(part)} />, take <Tex math={`${num}`} />
      </p>
    </div>
  );
}
