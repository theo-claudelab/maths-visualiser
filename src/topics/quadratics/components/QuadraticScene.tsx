import { AnimatePresence, motion } from 'motion/react';
import { useMemo } from 'react';
import { Fraction } from '@/core/math/fraction';
import type { Poly } from '@/core/math/poly';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { CheckIcon } from '@/core/ui/icons';
import { Panel, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { Plot } from '@/core/viz/Plot';
import type { PlotViewport } from '@/core/viz/Plot';
import { checkQuadraticAnswer, vertexOf } from '../logic/check';
import type { PairSearch, QuadraticSolution } from '../logic/solve';
import { rootTex, rootValue } from '../logic/solve';

export function QuadraticScene({ problem }: { problem: QuadraticSolution }) {
  const stepper = useStepper(problem.steps);
  const atAnswer = stepper.index >= problem.steps.length - 1;
  const showVertex = problem.vertexStep !== undefined && stepper.index >= problem.vertexStep;
  const showPairs = problem.pairSearch && problem.pairStep !== undefined && stepper.index >= problem.pairStep;
  const v = problem.variable;
  const placeholder =
    problem.kind === 'equation'
      ? `Got an answer? e.g. ${v} = 2 or ${v} = -3`
      : problem.kind === 'square'
        ? `Got an answer? e.g. (${v} + 3)^2 - 4`
        : problem.kind === 'factorise' ? 'Got an answer? e.g. (x + 2)(x + 3)' : 'Got an answer? e.g. x^2 + 5x + 6';

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkQuadraticAnswer(s, problem)} />
      </div>
      <div className="cascade space-y-5">
        <AnimatePresence>{showPairs && <PairPanel search={problem.pairSearch!} />}</AnimatePresence>
        {problem.poly && <ParabolaPanel poly={problem.poly} v={v} roots={problem.kind === 'equation' && atAnswer ? problem.roots.map((r) => ({ x: rootValue(r), tex: rootTex(r) })) : []} vertex={showVertex ? vertexOf(problem) : null} />}
      </div>
    </div>
  );
}

function PairPanel({ search }: { search: PairSearch }) {
  const fmt = (n: bigint) => (n < 0n ? `(${n})` : `${n}`);
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <Panel title="Two numbers that…">
        <div className="mb-3 grid grid-cols-2 gap-2 text-center text-sm">
          <div className="rounded-xl bg-surface-2 py-2">
            multiply to <Tex math={`${search.product}`} className="font-semibold" />
          </div>
          <div className="rounded-xl bg-surface-2 py-2">
            add to <Tex math={`${search.sum}`} className="font-semibold" />
          </div>
        </div>
        <ul className="trickle grid grid-cols-1 gap-1">
          {search.pairs.map(([p, q], i) => {
            const hit = search.found && ((p === search.found[0] && q === search.found[1]) || (p === search.found[1] && q === search.found[0]));
            return (
              <motion.li
                key={`${p},${q}`}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0, scale: hit ? [1, 1.04, 1] : 1 }}
                transition={{ delay: 0.06 * i, scale: { delay: 0.06 * search.pairs.length + 0.2 } }}
                className={cx('flex items-center justify-between rounded-xl px-3 py-1.5 text-sm', hit ? 'bg-good-soft font-semibold text-good ring-1 ring-good/40' : 'text-muted')}
              >
                <Tex math={`${fmt(p)} \\times ${fmt(q)}`} />
                <span className="flex items-center gap-2">
                  <Tex math={`${fmt(p)} + ${fmt(q)} = ${p + q}`} />
                  {hit && <CheckIcon size={15} />}
                </span>
              </motion.li>
            );
          })}
        </ul>
      </Panel>
    </motion.div>
  );
}

function viewportFor(poly: Poly, roots: number[]): PlotViewport {
  const a = poly.coef(2).toNumber();
  const b = poly.coef(1).toNumber();
  const xv = -b / (2 * a);
  const f = (x: number) => poly.evaluate(Fraction.from(Math.round(x * 1000) / 1000)).toNumber();
  const xs = [xv, ...roots, 0];
  let xMin = Math.floor(Math.min(...xs) - 2);
  let xMax = Math.ceil(Math.max(...xs) + 2);
  if (xMax - xMin < 8) {
    const extra = 8 - (xMax - xMin);
    xMin -= Math.floor(extra / 2);
    xMax += Math.ceil(extra / 2);
  }
  const yv = f(xv);
  const edge = a > 0 ? Math.max(f(xMin), f(xMax)) : Math.min(f(xMin), f(xMax));
  // Keep the interesting part (vertex and roots) big rather than showing the arms shooting off
  const reach = Math.max(8, 2.5 * Math.abs(yv) + 4);
  const cap = (y: number) => Math.max(yv - reach, Math.min(yv + reach, y));
  // Leave room beyond the turning point for its label
  const room = Math.max(1.5, reach * 0.15);
  let yMin = Math.floor(Math.min(a > 0 ? yv - room : yv, 0, cap(edge)) - 1);
  let yMax = Math.ceil(Math.max(a < 0 ? yv + room : yv, 0, cap(edge)) + 1);
  if (yMax - yMin < 8) yMax = yMin + 8;
  return { xMin, xMax, yMin, yMax };
}

function ParabolaPanel({ poly, v, roots, vertex }: { poly: Poly; v: string; roots: { x: number; tex: string }[]; vertex: [Fraction, Fraction] | null }) {
  const allRoots = useMemo(() => {
    const [a, b, c] = [poly.coef(2), poly.coef(1), poly.coef(0)].map((f) => f.toNumber());
    const D = b * b - 4 * a * c;
    return D < 0 ? [] : [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)];
  }, [poly]);
  const vp = useMemo(() => viewportFor(poly, allRoots), [poly, allRoots]);
  const f = (x: number) => {
    const [a, b, c] = [poly.coef(2), poly.coef(1), poly.coef(0)].map((k) => k.toNumber());
    return a * x * x + b * x + c;
  };
  return (
    <Panel title={<span className="normal-case tracking-normal">y = <Tex math={poly.toLatex(v)} /></span>}>
      <Plot viewport={vp} ariaLabel="Graph of the quadratic" xLabel={v}>
        {(s) => {
          const N = 160;
          const pts = Array.from({ length: N + 1 }, (_, i) => vp.xMin + ((vp.xMax - vp.xMin) * i) / N);
          const d = pts.map((x, i) => `${i ? 'L' : 'M'}${s.sx(x).toFixed(1)} ${s.sy(Math.max(vp.yMin - 50, Math.min(vp.yMax + 50, f(x)))).toFixed(1)}`).join(' ');
          return (
            <g>
              <motion.path d={d} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: 'easeInOut' }} />
              <AnimatePresence>
                {vertex && (
                  <motion.g key="vertex" initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 18 }}>
                    <line x1={s.sx(vertex[0].toNumber())} x2={s.sx(vertex[0].toNumber())} y1={s.sy(vp.yMin)} y2={s.sy(vp.yMax)} stroke="var(--warn)" strokeWidth={1.5} strokeDasharray="5 5" opacity={0.7} />
                    <circle cx={s.sx(vertex[0].toNumber())} cy={s.sy(vertex[1].toNumber())} r={8} fill="var(--warn)" stroke="var(--surface)" strokeWidth={3} />
                    <text
                      x={s.sx(vertex[0].toNumber()) + 12}
                      y={s.sy(vertex[1].toNumber()) + (poly.coef(2).isNegative() ? -14 : 24)}
                      fontSize={16}
                      fontWeight={600}
                      fill="var(--warn)"
                    >
                      ({vertex[0].toString().replace('-', '−')}, {vertex[1].toString().replace('-', '−')})
                    </text>
                  </motion.g>
                )}
                {roots.map((r, i) => (
                  <motion.g key={r.tex} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.2 * i, type: 'spring', stiffness: 400, damping: 18 }}>
                    <circle cx={s.sx(r.x)} cy={s.sy(0)} r={8} fill="var(--good)" stroke="var(--surface)" strokeWidth={3} />
                  </motion.g>
                ))}
              </AnimatePresence>
            </g>
          );
        }}
      </Plot>
      <AnimatePresence>
        {roots.length > 0 && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-center text-sm text-muted">
            Crosses the {v}-axis at {roots.map((r, i) => (
              <span key={i}>
                {i ? ' and ' : ''}
                <Tex math={`${v} = ${r.tex}`} className="text-good" />
              </span>
            ))}
          </motion.p>
        )}
      </AnimatePresence>
    </Panel>
  );
}
