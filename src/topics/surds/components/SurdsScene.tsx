import { motion } from 'motion/react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { SPRING_SNAPPY } from '@/core/ui/motion';
import { Panel, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { checkSurds } from '../logic/surds';
import type { SurdSolution } from '../logic/surds';

const COLOURS = ['var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];

export function SurdsScene({ problem }: { problem: SurdSolution }) {
  const stepper = useStepper(problem.steps);
  const at = stepper.index;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder="Got an answer? e.g. 6√2 (√ is in the symbols)" check={(s) => checkSurds(s, problem)} />
      </div>
      <div className="cascade space-y-5">
        {problem.squares && (
          <Panel title="Square numbers">
            <Squares sq={problem.squares} on={at >= problem.squares.step} />
          </Panel>
        )}
        {problem.grid && (
          <Panel title="Multiply each pair">
            <Grid grid={problem.grid} on={at >= problem.grid.step} />
          </Panel>
        )}
        {problem.groups && (
          <Panel title="Like radicals">
            <Groups groups={problem.groups} on={at >= 0} />
          </Panel>
        )}
      </div>
    </div>
  );
}

/** 4, 9, 16, 25… with the ones that go into n lit up, and the biggest glowing. */
function Squares({ sq, on }: { sq: NonNullable<SurdSolution['squares']>; on: boolean }) {
  const list: bigint[] = [];
  for (let k = 2n; k * k <= sq.n && list.length < 12; k++) list.push(k * k);
  return (
    <div>
      <div className="trickle flex flex-wrap justify-center gap-2">
        {list.map((s, i) => {
          const divides = sq.n % s === 0n;
          const best = s === sq.best;
          return (
            <motion.div
              key={`${s}`}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: on && !divides ? 0.35 : 1, scale: on && best ? 1.12 : 1 }}
              transition={{ ...SPRING_SNAPPY, delay: i * 0.04 }}
              className={cx(
                'flex h-10 min-w-10 items-center justify-center rounded-xl border px-2 font-semibold tabular-nums',
                on && best ? 'border-accent bg-accent text-accent-fg shadow-[0_0_14px_2px_color-mix(in_oklab,var(--accent)_45%,transparent)]' : on && divides ? 'border-accent/60 bg-accent-soft text-accent' : 'border-line bg-surface-2',
              )}
            >
              {`${s}`}
            </motion.div>
          );
        })}
      </div>
      <p className="mt-3 text-center text-sm text-muted">
        {sq.best > 1n ? (
          <>
            <Tex math={`${sq.n} = ${sq.best} \\times ${sq.n / sq.best}`} /> and <Tex math={`\\sqrt{${sq.best}}`} /> is a whole number.
          </>
        ) : (
          'No square number goes into it.'
        )}
      </p>
    </div>
  );
}

/** The grid method: each term of one bracket times each term of the other. */
function Grid({ grid, on }: { grid: NonNullable<SurdSolution['grid']>; on: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="mx-auto border-collapse text-center">
        <thead>
          <tr>
            <th className="h-11 w-11 text-muted">×</th>
            {grid.cols.map((c, i) => (
              <th key={i} className="h-11 min-w-20 border border-line bg-surface-2 px-3" style={{ color: COLOURS[1] }}>
                <Tex math={c} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="trickle">
          {grid.rows.map((r, i) => (
            <tr key={i}>
              <th className="h-11 border border-line bg-surface-2 px-3" style={{ color: COLOURS[0] }}>
                <Tex math={r} />
              </th>
              {grid.cells[i].map((cell, j) => (
                <motion.td key={j} initial={{ opacity: 0, scale: 0.6 }} animate={on ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }} transition={{ ...SPRING_SNAPPY, delay: (i * grid.cols.length + j) * 0.12 }} className="h-11 border border-line px-3">
                  <Tex math={cell} />
                </motion.td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Terms coloured by the number under the root: matching colours can be combined. */
function Groups({ groups, on }: { groups: NonNullable<SurdSolution['groups']>; on: boolean }) {
  const kinds = [...new Set(groups.map((g) => `${g.radicand}`))];
  return (
    <div>
      <div className="trickle flex flex-wrap justify-center gap-2">
        {groups.map((g, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: -8 }}
            animate={on ? { opacity: 1, y: 0 } : {}}
            transition={{ ...SPRING_SNAPPY, delay: i * 0.08 }}
            className="rounded-xl border px-3 py-1.5"
            style={{ borderColor: COLOURS[kinds.indexOf(`${g.radicand}`) % COLOURS.length], background: `color-mix(in oklab, ${COLOURS[kinds.indexOf(`${g.radicand}`) % COLOURS.length]} 18%, transparent)` }}
          >
            <Tex math={g.tex} />
          </motion.div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm text-muted">Same color, same root: they can be added together.</p>
    </div>
  );
}
