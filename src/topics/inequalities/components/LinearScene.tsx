import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { Panel } from '@/core/ui/primitives';
import { RichText, Tex } from '@/core/ui/Tex';
import { NumberLine } from '@/core/viz/NumberLine';
import { checkInequalityAnswer, checkIntegerList } from '../logic/check';
import { integerSteps, integersIn } from '../logic/integers';
import type { InequalitySolution } from '../logic/solve';
import { SolutionNumberLine, rangeAround } from './SolutionNumberLine';

export function LinearScene({ problem }: { problem: InequalitySolution }) {
  const stepper = useStepper(problem.steps);
  const [peek, setPeek] = useState(false);
  const atAnswer = stepper.index >= problem.steps.length - 1;
  const v = problem.variable;
  const equation = problem.kind === 'equation';

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={`Got an answer? Type it, e.g. ${v} ${equation ? '=' : '<'} 5`} check={(s) => checkInequalityAnswer(equation && !/[=<>≤≥]/.test(s) ? `${v} = ${s}` : s, problem.set, v)} />
      </div>

      <div className="cascade space-y-5">
        <Panel
          title="Number line"
          actions={
            !atAnswer &&
            !peek && (
              <button type="button" onClick={() => setPeek(true)} className="rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-fg">
                Peek
              </button>
            )
          }
        >
          {atAnswer || peek ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <SolutionNumberLine set={problem.set} variable={v} />
              <p className="mt-1 text-center text-lg">
                <Tex math={problem.answer} />
              </p>
            </motion.div>
          ) : (
            <div>
              <EmptyLine set={problem} />
              <p className="mt-1 text-center text-sm text-muted">Fills in when you reach the answer.</p>
            </div>
          )}
        </Panel>
        {!equation && <IntegerPanel problem={problem} />}
      </div>
    </div>
  );
}

function EmptyLine({ set: problem }: { set: InequalitySolution }) {
  const bounds = problem.set.kind === 'interval' ? [problem.set.lower, problem.set.upper].filter((b) => b !== null) : [];
  const { min, max } = rangeAround(bounds.map((b) => b.value.toNumber()));
  return <NumberLine min={min} max={max} ariaLabel="Empty number line" />;
}

function IntegerPanel({ problem }: { problem: InequalitySolution }) {
  const [open, setOpen] = useState(false);
  const v = problem.variable;
  const steps = useMemo(() => integerSteps(problem.set, v), [problem, v]);
  const ints = integersIn(problem.set);
  return (
    <Panel title="Integer solutions">
      <AnimatePresence mode="wait" initial={false}>
        {!open ? (
          <motion.button
            key="ask"
            type="button"
            exit={{ opacity: 0 }}
            onClick={() => setOpen(true)}
            className="w-full rounded-2xl border border-dashed border-line px-4 py-3 text-left text-sm text-muted transition-colors hover:border-accent/50 hover:text-fg"
          >
            "<Tex math={v} /> is an integer. List the possible values…" <span className="text-accent">Show me →</span>
          </motion.button>
        ) : (
          <motion.div key="list" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-3">
            <ol className="trickle space-y-2.5">
              {steps.map((s, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 * i }} className="text-sm">
                  <RichText text={s.title} className={s.tone === 'result' ? 'font-semibold text-good' : 'font-medium'} />
                  {s.latex && (
                    <div className="mt-1 text-lg">
                      <Tex math={s.latex} />
                    </div>
                  )}
                  {s.explanation && <RichText text={s.explanation} className="mt-0.5 block text-muted" />}
                </motion.li>
              ))}
            </ol>
            {ints.kind === 'finite' && <SolutionNumberLine set={problem.set} variable={v} integers={ints.values.map(Number)} />}
            <CheckBar placeholder="List them, e.g. -1, 0, 1, 2" check={(s) => checkIntegerList(s, problem.set)} />
          </motion.div>
        )}
      </AnimatePresence>
    </Panel>
  );
}
