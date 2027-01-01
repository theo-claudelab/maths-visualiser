import { motion } from 'motion/react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { SPRING, SPRING_SNAPPY } from '@/core/ui/motion';
import { Panel } from '@/core/ui/primitives';
import type { Fraction } from '@/core/math/fraction';
import { amount, checkRatio } from '../logic/ratio';
import type { RatioSolution } from '../logic/ratio';

const COLOURS = ['var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--accent)'];

export function RatioScene({ problem }: { problem: RatioSolution }) {
  const stepper = useStepper(problem.steps);
  const at = stepper.index;
  const m = problem.money;
  const placeholder = problem.isRatio
    ? 'Got an answer? e.g. 2:3'
    : problem.kind === 'share' || problem.kind === 'difference'
      ? `Got an answer? e.g. ${m}24 and ${m}36`
      : problem.kind === 'fromPart'
        ? `Got an answer? e.g. ${m}40`
        : problem.kind === 'fraction'
          ? 'Got an answer? e.g. 2/5 and 3/5'
          : `Got an answer? e.g. ${m}9${m ? '.80' : ''}`;
  const bars = problem.parts.length > 0 && problem.parts.every((p) => p.d === 1n) && problem.parts.reduce((a, p) => a + Number(p.n), 0) <= 40;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkRatio(s, problem)} />
      </div>
      {bars && (
        <Panel title="Bar model">
          <BarModel sol={problem} at={at} />
        </Panel>
      )}
      {problem.table && (
        <Panel title={problem.kind === 'inverse' ? 'Inverse proportion' : 'Ratio table'}>
          <RatioTable sol={problem} at={at} />
        </Panel>
      )}
    </div>
  );
}

/** One row of equal boxes per share. Once one part is known, every box shows it; then each share's total. */
function BarModel({ sol, at }: { sol: RatioSolution; at: number }) {
  const unitKnown = sol.unit && at >= sol.unit.step;
  const sharesKnown = sol.shares && at >= sol.shares.step;
  const box = (f: Fraction) => amount(f, sol.money, sol.suffix);
  const widest = Math.max(...sol.parts.map((p) => Number(p.n)));
  return (
    <div className="space-y-3">
      {sol.parts.map((p, i) => (
        <div key={i}>
          <div className="mb-1 flex items-baseline justify-between text-sm">
            <span className="font-semibold" style={{ color: COLOURS[i % COLOURS.length] }}>
              {sol.names[i] ?? `part ${i + 1}`}
            </span>
            {sharesKnown && (
              <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={SPRING_SNAPPY} className="font-semibold tabular-nums">
                {box(sol.shares!.values[i])}
              </motion.span>
            )}
          </div>
          <div className="flex gap-1">
            {Array.from({ length: Number(p.n) }, (_, k) => (
              <motion.div
                key={k}
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ ...SPRING_SNAPPY, delay: (i * 4 + k) * 0.04 }}
                className="flex h-9 items-center justify-center rounded-lg text-[11px] font-semibold"
                style={{ width: `calc((100% - ${(widest - 1) * 4}px) / ${widest})`, background: `color-mix(in oklab, ${COLOURS[i % COLOURS.length]} 35%, transparent)`, border: `1.5px solid ${COLOURS[i % COLOURS.length]}` }}
              >
                {unitKnown && widest <= 10 && (
                  <motion.span initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: (i * 4 + k) * 0.05 }}>
                    {box(sol.unit!.value)}
                  </motion.span>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      ))}
      {unitKnown && (
        <p className="pt-1 text-center text-sm text-muted">
          Every box is the same: one part = <b className="text-fg">{box(sol.unit!.value)}</b>
        </p>
      )}
    </div>
  );
}

/** Columns: what we know, then 1, then the amount asked about. */
function RatioTable({ sol, at }: { sol: RatioSolution; at: number }) {
  const t = sol.table!;
  const show = (f: Fraction, money: boolean) => (money ? amount(f, sol.money, sol.suffix) : f.isTerminating() ? f.toDecimalString() : `${+f.toNumber().toFixed(3)}`);
  const inverse = sol.kind === 'inverse';
  return (
    <div>
      <div className="trickle grid grid-cols-[auto_repeat(3,minmax(0,1fr))] overflow-hidden rounded-2xl border border-line text-center">
        {[0, 1].map((row) => (
          <div key={row} className="contents">
            <div className="border-b border-line bg-surface-2 px-3 py-2.5 text-left text-sm font-semibold capitalize last:border-b-0">{t.labels[row]}</div>
            {t.cols.map((c, i) => {
              const shown = c.step <= at;
              const value = row === 0 ? show(c.a, false) : c.b && shown ? show(c.b, !inverse) : '?';
              return (
                <motion.div
                  key={`${row}-${i}`}
                  className="border-b border-l border-line px-2 py-2.5 font-semibold tabular-nums"
                  initial={false}
                  animate={{ backgroundColor: shown && c.step === at ? 'color-mix(in oklab, var(--accent) 22%, transparent)' : 'transparent' }}
                  transition={SPRING}
                >
                  <motion.span key={value} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING_SNAPPY} className={row === 1 && value === '?' ? 'text-muted' : ''}>
                    {value}
                  </motion.span>
                </motion.div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="mt-2 text-center text-sm text-muted">{inverse ? 'Fewer of them → it takes longer. Find the total work for 1, then share it.' : 'Divide to get 1, then multiply up.'}</p>
    </div>
  );
}
