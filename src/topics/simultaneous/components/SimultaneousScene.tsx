import { AnimatePresence, motion } from 'motion/react';
import { useMemo } from 'react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { Panel } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { Plot } from '@/core/viz/Plot';
import type { PlotViewport } from '@/core/viz/Plot';
import { checkSimultaneous } from '../logic/simultaneous';
import type { SimultaneousSolution, StdEq } from '../logic/simultaneous';

const COLOURS = ['var(--s1)', 'var(--s2)'];

export function SimultaneousScene({ problem }: { problem: SimultaneousSolution }) {
  const stepper = useStepper(problem.steps);
  const atAnswer = stepper.index >= problem.steps.length - 1;
  const [v1, v2] = problem.vars;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={`Got an answer? e.g. ${v1} = 5, ${v2} = 1`} check={(s) => checkSimultaneous(s, problem)} />
      </div>
      <Panel title="Both lines">
        <LinesGraph problem={problem} showPoint={atAnswer} />
        <div className="mt-3 space-y-1 text-sm">
          {problem.equations.map((e, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="h-1 w-5 rounded-full" style={{ background: COLOURS[i] }} />
              <Tex math={eqTex(e, problem.vars)} />
              <span className="text-muted">({i + 1})</span>
            </div>
          ))}
        </div>
        <AnimatePresence>
          {atAnswer && problem.solution.kind === 'unique' && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-sm text-muted">
              The solution is where the lines cross.
            </motion.p>
          )}
        </AnimatePresence>
      </Panel>
    </div>
  );
}

function eqTex(e: StdEq, [v1, v2]: [string, string]): string {
  const parts: string[] = [];
  if (!e.a.isZero()) parts.push(`${e.a.eq(-1) ? '-' : e.a.eq(1) ? '' : e.a.toLatex()}${v1}`);
  if (!e.b.isZero()) {
    const mag = e.b.abs().eq(1) ? v2 : `${e.b.abs().toLatex()}${v2}`;
    parts.push(parts.length ? `${e.b.isNegative() ? '-' : '+'} ${mag}` : `${e.b.isNegative() ? '-' : ''}${mag}`);
  }
  return `${parts.join(' ')} = ${e.c.toLatex()}`;
}

function LinesGraph({ problem, showPoint }: { problem: SimultaneousSolution; showPoint: boolean }) {
  const sol = problem.solution;
  const vp: PlotViewport = useMemo(() => {
    const cx = sol.kind === 'unique' ? sol.x.toNumber() : 0;
    const cy = sol.kind === 'unique' ? sol.y.toNumber() : 0;
    const half = Math.max(5, Math.ceil(Math.max(Math.abs(cx), Math.abs(cy)) * 0.5) + 3);
    const r = (n: number) => Math.round(n);
    return { xMin: r(cx) - half, xMax: r(cx) + half, yMin: r(cy) - half, yMax: r(cy) + half };
  }, [sol]);
  return (
    <Plot viewport={vp} ariaLabel="Graph of both equations" xLabel={problem.vars[0]} yLabel={problem.vars[1]}>
      {(s) => (
        <g>
          {problem.equations.map((e, i) => {
            const [a, b, c] = [e.a, e.b, e.c].map((f) => f.toNumber());
            const pts =
              b !== 0
                ? [vp.xMin - 1, vp.xMax + 1].map((x) => [x, (c - a * x) / b])
                : [vp.yMin - 1, vp.yMax + 1].map((y) => [c / a, y]);
            return (
              <motion.path
                key={i}
                d={`M${s.sx(pts[0][0])} ${s.sy(pts[0][1])} L${s.sx(pts[1][0])} ${s.sy(pts[1][1])}`}
                stroke={COLOURS[i]}
                strokeWidth={3}
                strokeLinecap="round"
                fill="none"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.8, delay: 0.3 * i }}
              />
            );
          })}
          <AnimatePresence>
            {showPoint && sol.kind === 'unique' && (
              <motion.g initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 18 }}>
                <circle cx={s.sx(sol.x.toNumber())} cy={s.sy(sol.y.toNumber())} r={8} fill="var(--good)" stroke="var(--surface)" strokeWidth={3} />
                <text x={s.sx(sol.x.toNumber()) + 12} y={s.sy(sol.y.toNumber()) - 12} fontSize={16} fontWeight={600} fill="var(--good)">
                  ({sol.x.toString()}, {sol.y.toString()})
                </text>
              </motion.g>
            )}
          </AnimatePresence>
        </g>
      )}
    </Plot>
  );
}
