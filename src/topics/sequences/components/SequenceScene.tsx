import { AnimatePresence, motion } from 'motion/react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { SPRING_SNAPPY } from '@/core/ui/motion';
import { Panel, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { checkSequence } from '../logic/sequences';
import type { Row, SequenceSolution } from '../logic/sequences';

const PLACEHOLDER: Record<SequenceSolution['ask'], string> = {
  nth: 'Got an nth term? e.g. 4n - 1',
  next: 'Got the next terms? e.g. 19, 23',
  kth: 'Got an answer? e.g. 79',
  contains: 'Yes or no? e.g. yes, the 38th term',
  first: 'Got them? e.g. 3, 7, 11, 15, 19',
};

export function SequenceScene({ problem }: { problem: SequenceSolution }) {
  const stepper = useStepper(problem.steps);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={PLACEHOLDER[problem.ask]} check={(s) => checkSequence(s, problem)} />
      </div>
      {problem.rows.length > 0 && (
        <Panel title={problem.pattern === 'rule' ? 'Terms' : 'Differences'}>
          <Table rows={problem.rows} at={stepper.index} />
        </Panel>
      )}
    </div>
  );
}

const TONE: Record<NonNullable<Row['tone']>, string> = {
  diff: 'text-accent',
  second: 'text-warn',
  compare: 'text-[var(--s3)]',
  left: 'text-good',
  next: 'text-fg',
};

/**
 * The classic difference table: each row of differences sits between the numbers above it, so you can see
 * where every gap comes from. Rows slide in as the steps reach them.
 */
function Table({ rows, at }: { rows: Row[]; at: number }) {
  const cols = Math.max(...rows.map((r) => r.values.length + (r.offset ? 1 : 0)));
  const cell = 'min(3.4rem, calc((100% - 0.5rem) / var(--cols)))';
  return (
    <div className="overflow-x-auto">
      <div className="min-w-0 space-y-1.5" style={{ '--cols': cols } as React.CSSProperties}>
        <AnimatePresence initial={false}>
          {rows.map((r, i) =>
            at >= r.at ? (
              <motion.div
                key={`${i}-${r.label}`}
                initial={{ opacity: 0, y: -10, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={SPRING_SNAPPY}
              >
                <div className="mb-0.5 text-[11px] font-semibold tracking-wider text-muted uppercase">{/^-?[\d.]*n(?:\^\{\d+\})?$/.test(r.label) ? <Tex math={r.label} className="text-sm normal-case" /> : r.label}</div>
                {/* Indent with the first cell's margin, not padding, so every row's cells are the same width */}
                <div className="flex">
                  {r.values.map((v, j) => {
                    const isNew = r.newFrom !== undefined && j >= r.newFrom;
                    if (isNew && at < (r.newAt ?? 0)) return null;
                    return (
                      <motion.div
                        key={j}
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ ...SPRING_SNAPPY, delay: 0.06 * j }}
                        className={cx(
                          'flex h-9 shrink-0 items-center justify-center text-sm',
                          r.tone ? TONE[r.tone] : 'font-semibold text-fg',
                          !r.offset && 'rounded-lg border border-line bg-surface-2',
                          isNew && 'border-good/60 bg-good-soft text-good',
                        )}
                        style={{ width: cell, marginLeft: j === 0 ? `calc(${cell} * ${(r.shift ?? 0) + (r.offset ? 0.5 : 0)})` : undefined }}
                      >
                        <Tex math={v} />
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            ) : null,
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
