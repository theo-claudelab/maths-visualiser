import { motion } from 'motion/react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { SPRING_SNAPPY } from '@/core/ui/motion';
import { Panel, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { checkRearrange } from '../logic/rearrange';
import type { RearrangeSolution } from '../logic/rearrange';

export function RearrangeScene({ problem }: { problem: RearrangeSolution }) {
  const stepper = useStepper(problem.steps);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={`Got an answer? e.g. ${problem.subject} = …`} check={(s) => checkRearrange(s, problem)} />
      </div>
      {problem.method === 'undo' && problem.ops.length > 0 && (
        <Panel title="Function machine">
          <Machine sol={problem} at={stepper.index} />
        </Panel>
      )}
    </div>
  );
}

/**
 * What happens to the subject, as a chain of boxes: r → (square) → (× π) → (× h) → V. Underneath, the
 * same chain backwards with each operation undone, lighting up as the working gets there.
 */
function Machine({ sol, at }: { sol: RearrangeSolution; at: number }) {
  const ops = sol.ops;
  const Box = ({ tex, on, tone }: { tex: string; on: boolean; tone: 'fwd' | 'back' }) => (
    <motion.div
      initial={false}
      animate={{ opacity: on ? 1 : 0.25, scale: on ? 1 : 0.92 }}
      transition={SPRING_SNAPPY}
      className={cx('flex min-h-10 min-w-12 shrink-0 items-center justify-center rounded-xl border px-2 text-sm', tone === 'fwd' ? 'border-line bg-surface-2' : on ? 'border-good/60 bg-good-soft text-good' : 'border-dashed border-line')}
    >
      <Tex math={tex} />
    </motion.div>
  );
  const End = ({ tex, on = true }: { tex: string; on?: boolean }) => (
    <motion.div initial={false} animate={{ opacity: on ? 1 : 0.3 }} className="flex min-h-10 shrink-0 items-center justify-center rounded-full bg-accent-soft px-3 font-semibold text-accent">
      <Tex math={tex} />
    </motion.div>
  );
  const Arrow = ({ back }: { back?: boolean }) => <span className="shrink-0 px-0.5 text-muted">{back ? '←' : '→'}</span>;
  // The subject comes out once the last operation is undone
  const done = at >= Math.max(...ops.map((o) => o.at ?? 0));
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">What happens to {sol.subject}:</p>
      <div className="flex flex-wrap items-center gap-y-2">
        <End tex={sol.subject} />
        {ops.map((o, i) => (
          <span key={i} className="flex items-center">
            <Arrow />
            <Box tex={o.forward} on tone="fwd" />
          </span>
        ))}
        <Arrow />
        <End tex={sol.outside} />
      </div>
      <p className="text-xs text-muted">Undo it, last first:</p>
      <div className="flex flex-wrap items-center gap-y-2">
        <End tex={sol.subject} on={done} />
        {ops.map((o, i) => (
          <span key={i} className="flex items-center">
            <Arrow back />
            <Box tex={o.backward} on={at >= (o.at ?? 0)} tone="back" />
          </span>
        ))}
        <Arrow back />
        <End tex={sol.outside} />
      </div>
    </div>
  );
}
