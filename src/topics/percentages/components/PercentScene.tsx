import { AnimatePresence, motion } from 'motion/react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { Panel, cx } from '@/core/ui/primitives';
import { checkPercent } from '../logic/percentages';
import type { Bar, PercentSolution } from '../logic/percentages';

export function PercentScene({ problem }: { problem: PercentSolution }) {
  const stepper = useStepper(problem.steps);
  const visible = problem.bars.filter((b) => b.from <= stepper.index);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={problem.unit === 'money' ? 'Got an answer? e.g. $92.00' : problem.unit === 'percent' ? 'Got an answer? e.g. 25%' : 'Got an answer? Type the number'} check={(s) => checkPercent(s, problem)} />
      </div>
      <Panel title={problem.kind === 'compound' || problem.kind === 'simple' ? 'Year by year' : 'Compare'}>
        <Bars bars={problem.bars} visible={visible} money={problem.money} />
      </Panel>
    </div>
  );
}

function Bars({ bars, visible, money }: { bars: Bar[]; visible: Bar[]; money: string }) {
  const max = Math.max(...bars.map((b) => Math.abs(b.value)), 1e-9);
  const fmt = (v: number) => `${money}${money ? v.toFixed(2) : +v.toFixed(2)}`;
  return (
    <ul className="space-y-2.5">
      <AnimatePresence initial={false}>
        {visible.map((b, i) => (
          <motion.li key={b.label} layout="position" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ delay: bars.length > 4 ? i * 0.08 : 0 }}>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-muted">{b.label}</span>
              <span className={cx('font-semibold tabular-nums', b.tone === 'result' && 'text-good')}>{fmt(b.value)}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className={cx('h-full rounded-full', b.tone === 'result' ? 'bg-good' : b.tone === 'new' ? 'bg-[var(--s2)]' : 'bg-accent')}
                initial={{ width: 0 }}
                animate={{ width: `${(Math.abs(b.value) / max) * 100}%` }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: bars.length > 4 ? i * 0.08 : 0.1 }}
              />
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
