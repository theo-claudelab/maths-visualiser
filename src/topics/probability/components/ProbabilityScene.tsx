import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { Panel, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { checkProbability } from '../logic/probability';
import type { BagSolution, DiceSolution, ProbabilitySolution, TableSolution } from '../logic/probability';

const COLOURS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];

export function ProbabilityScene({ problem }: { problem: ProbabilitySolution }) {
  if (problem.kind === 'table') return <TableScene problem={problem} />;
  if (problem.kind === 'bag') return <BagScene problem={problem} />;
  return <DiceScene problem={problem} />;
}

function Layout({ stage, aside }: { stage: React.ReactNode; aside: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
      <div className="cascade space-y-5">{stage}</div>
      <div className="cascade space-y-5">{aside}</div>
    </div>
  );
}

// ─── Table ──────────────────────────────────────────────────────────────────

function TableScene({ problem }: { problem: TableSolution }) {
  const stepper = useStepper(problem.steps);
  const filled = stepper.index >= problem.filledAt;
  const opt = { decimals: problem.decimals };
  const target = problem.letterValue ?? problem.outcomes.find((o) => o.unknown)?.value ?? null;
  return (
    <Layout
      stage={
        <>
          <Stage stepper={stepper} start={problem.start} />
          {target && <CheckBar placeholder={problem.letter ? `Got an answer? ${problem.letter} = …` : 'Got an answer? The missing probability is…'} check={(s) => checkProbability(s, target, problem.letter ?? 'P')} />}
        </>
      }
      aside={
        <Panel title="Probability table">
          <div className="overflow-x-auto">
            <table className="w-full text-center text-sm">
              <tbody>
                <tr className="border-b border-line">
                  <th className="py-2 pr-2 text-left text-xs font-medium text-muted">Outcome</th>
                  {problem.outcomes.map((o, i) => (
                    <th key={i} className="px-2 py-2 font-medium">
                      <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: COLOURS[i % COLOURS.length] }} />
                      {o.label}
                    </th>
                  ))}
                </tr>
                <tr>
                  <th className="py-3 pr-2 text-left text-xs font-medium text-muted">Probability</th>
                  {problem.outcomes.map((o, i) => (
                    <td key={i} className="px-2 py-3 text-base">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span key={filled && o.unknown ? 'v' : 'g'} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} className={cx(filled && o.unknown && 'font-semibold text-accent')}>
                          <Tex math={filled || !o.unknown ? o.value.toLatex(opt) : o.given} />
                        </motion.span>
                      </AnimatePresence>
                    </td>
                  ))}
                </tr>
                {problem.trials && stepper.done && (
                  <tr className="border-t border-line">
                    <th className="py-2 pr-2 text-left text-xs font-medium text-muted">Expected in {problem.trials}</th>
                    {problem.outcomes.map((o, i) => (
                      <td key={i} className="px-2 py-2 font-semibold text-good">
                        <Tex math={o.value.mul(problem.trials!).toLatex(opt)} />
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {filled && (
            <div className="mt-4 flex h-4 overflow-hidden rounded-full bg-surface-2">
              {problem.outcomes.map((o, i) => (
                <motion.div
                  key={i}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(0, o.value.toNumber()) * 100}%` }}
                  transition={{ duration: 0.7, delay: i * 0.12 }}
                  style={{ background: COLOURS[i % COLOURS.length] }}
                  title={o.label}
                />
              ))}
            </div>
          )}
          {filled && <p className="mt-2 text-center text-xs text-muted">Together they make one whole bar: they add up to 1.</p>}
        </Panel>
      }
    />
  );
}

// ─── Bag / tree diagram ─────────────────────────────────────────────────────

function BagScene({ problem }: { problem: BagSolution }) {
  const stepper = useStepper(problem.steps);
  const [q, setQ] = useState(0);
  const question = problem.questions[q];
  return (
    <Layout
      stage={
        <>
          <Stage stepper={stepper} start={problem.start} />
          <div className="trickle flex flex-wrap gap-1.5">
            {problem.questions.map((x, i) => (
              <button
                key={x.label}
                type="button"
                onClick={() => setQ(i)}
                className={cx('rounded-full border px-3 py-1 text-[13px] transition', i === q ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:text-fg')}
              >
                P({x.label})
              </button>
            ))}
          </div>
          <CheckBar key={q} placeholder={`Got an answer? P(${question.label}) = …`} check={(s) => checkProbability(s, question.p, `P(${question.label})`)} />
        </>
      }
      aside={
        <Panel title="Tree diagram">
          <TreeDiagram problem={problem} stage={stepper.index} highlight={stepper.index >= 3 ? question.cells : []} />
        </Panel>
      }
    />
  );
}

function TreeDiagram({ problem, stage, highlight }: { problem: BagSolution; stage: number; highlight: [number, number][] }) {
  const k = problem.colours.length;
  const H = Math.max(300, k * k * 62);
  const W = 400;
  const y1 = (i: number) => (H * (i + 0.5)) / k;
  const y2 = (i: number, j: number) => (H / k) * i + ((H / k) * (j + 0.5)) / k;
  const [x0, x1, x2] = [10, 135, 262];
  const isHit = (i: number, j: number) => highlight.some(([a, b]) => a === i && b === j);
  const Label = ({ x, y, tex, show }: { x: number; y: number; tex: string; show: boolean }) => (
    <AnimatePresence>
      {show && (
        <motion.foreignObject x={x - 26} y={y - 22} width={52} height={44} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
          <div className="flex h-full items-center justify-center rounded-lg bg-surface/90 text-[17px]">
            <Tex math={tex} />
          </div>
        </motion.foreignObject>
      )}
    </AnimatePresence>
  );
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Probability tree diagram">
      {problem.colours.map((c, i) => (
        <g key={i}>
          <motion.line x1={x0} y1={H / 2} x2={x1 - 8} y2={y1(i)} stroke={COLOURS[i % COLOURS.length]} strokeWidth={2.5} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: i * 0.1 }} />
          <text x={x1} y={y1(i) + 5} fontSize={15} fontWeight={600} fill="var(--fg)">
            {c.name}
          </text>
          <Label x={(x0 + x1) / 2} y={(H / 2 + y1(i)) / 2} tex={problem.first[i].toLatex()} show={stage >= 0} />
          {problem.colours.map((d, j) => {
            const hit = isHit(i, j);
            return (
              <g key={j}>
                <motion.line
                  x1={x1 + 42}
                  y1={y1(i)}
                  x2={x2 - 8}
                  y2={y2(i, j)}
                  stroke={hit ? 'var(--good)' : COLOURS[j % COLOURS.length]}
                  strokeWidth={hit ? 3.5 : 2}
                  strokeOpacity={stage >= 1 ? 1 : 0.25}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.5, delay: 0.4 + j * 0.08 }}
                />
                <text x={x2} y={y2(i, j) + 5} fontSize={14} fill={hit ? 'var(--good)' : 'var(--muted)'} fontWeight={hit ? 700 : 400}>
                  {d.name}
                </text>
                <Label x={(x1 + 42 + x2) / 2} y={(y1(i) + y2(i, j)) / 2 - 4} tex={problem.second[i][j].toLatex()} show={stage >= 1} />
                <AnimatePresence>
                  {stage >= 2 && (
                    <motion.foreignObject x={x2 + 44} y={y2(i, j) - 20} width={W - x2 - 44} height={40} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: (i * k + j) * 0.06 }}>
                      <div className={cx('flex h-full items-center rounded-lg px-1.5 text-[16px]', hit ? 'bg-good-soft font-semibold text-good' : 'text-muted')}>
                        <Tex math={problem.outcomes[i * k + j].p.toLatex()} />
                      </div>
                    </motion.foreignObject>
                  )}
                </AnimatePresence>
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}

// ─── Dice ───────────────────────────────────────────────────────────────────

function DiceScene({ problem }: { problem: DiceSolution }) {
  const stepper = useStepper(problem.steps);
  const n = problem.sides;
  const sym = problem.op === 'sum' ? '+' : problem.op === 'product' ? '×' : '−';
  return (
    <Layout
      stage={
        <>
          <Stage stepper={stepper} start={problem.start} />
          <CheckBar placeholder={`Got an answer? P(${problem.event}) = …`} check={(s) => checkProbability(s, problem.p, `P(${problem.event})`)} />
        </>
      }
      aside={
        <Panel title="Sample space">
          <div className="grid gap-1 text-center text-sm tabular-nums" style={{ gridTemplateColumns: `repeat(${n + 1}, minmax(0, 1fr))` }}>
            <div className="flex aspect-square items-center justify-center font-semibold text-muted">{sym}</div>
            {[...Array(n)].map((_, j) => (
              <div key={`h${j}`} className="flex aspect-square items-center justify-center rounded-lg bg-surface-2 font-semibold">
                {j + 1}
              </div>
            ))}
            {problem.grid.map((row, i) => [
              <div key={`r${i}`} className="flex aspect-square items-center justify-center rounded-lg bg-surface-2 font-semibold">
                {i + 1}
              </div>,
              ...row.map((v, j) => {
                const hit = stepper.index >= 1 && problem.hits[i][j];
                return (
                  <motion.div
                    key={`${i}-${j}`}
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: stepper.index >= 0 ? 1 : 0.15, scale: hit ? [1, 1.15, 1] : 1 }}
                    transition={{ delay: hit ? (i + j) * 0.03 : stepper.index === 0 ? (i * n + j) * 0.012 : 0 }}
                    className={cx('flex aspect-square items-center justify-center rounded-lg border transition-colors', hit ? 'border-good bg-good-soft font-semibold text-good' : 'border-line')}
                  >
                    {v}
                  </motion.div>
                );
              }),
            ])}
          </div>
          {stepper.index >= 1 && (
            <p className="mt-3 text-center text-sm text-muted">
              <Tex math={`${problem.count}`} /> of <Tex math={`${n * n}`} /> outcomes
            </p>
          )}
        </Panel>
      }
    />
  );
}
