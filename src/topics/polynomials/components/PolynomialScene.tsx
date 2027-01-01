import { AnimatePresence, motion } from 'motion/react';
import { useMemo } from 'react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { Panel } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { Plot } from '@/core/viz/Plot';
import type { PlotViewport } from '@/core/viz/Plot';
import { checkPolynomial } from '../logic/check';
import type { PolySolution } from '../logic/polynomial';

export function PolynomialScene({ problem }: { problem: PolySolution }) {
  const stepper = useStepper(problem.steps);
  const v = problem.variable;
  const showRoots = problem.kind === 'equation' && stepper.index >= problem.rootsStep;
  const placeholder = problem.kind === 'equation' ? `Got an answer? e.g. ${v} = 1, ${v} = 2 or ${v} = 3` : `Got an answer? e.g. (${v} - 1)(${v} + 2)(${v} + 3)`;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkPolynomial(s, problem)} />
      </div>
      <CurvePanel problem={problem} showRoots={showRoots} />
    </div>
  );
}

const f = (c: number[], x: number) => c.reduceRight((acc, k) => acc * x + k, 0);

/** Where the curve turns (the derivative changes sign), found by scanning. */
function turningPoints(c: number[], from: number, to: number): number[] {
  const d = c.slice(1).map((k, i) => k * (i + 1));
  const out: number[] = [];
  const N = 2000;
  for (let i = 0; i < N; i++) {
    const [a, b] = [from + ((to - from) * i) / N, from + ((to - from) * (i + 1)) / N];
    if (Math.sign(f(d, a)) !== Math.sign(f(d, b))) out.push((a + b) / 2);
  }
  return out;
}

function viewportFor(p: PolySolution): PlotViewport {
  const c = p.coefs;
  const lead = c[c.length - 1];
  const bound = 1 + Math.max(...c.slice(0, -1).map((k) => Math.abs(k / lead)));
  const roots = p.kind === 'equation' ? p.roots.map((r) => r.value) : [];
  const turns = turningPoints(c, -bound, bound);
  const xs = [...roots, ...turns, 0];
  let xMin = Math.floor(Math.min(...xs) - 1.5);
  let xMax = Math.ceil(Math.max(...xs) + 1.5);
  if (xMax - xMin < 8) {
    const extra = 8 - (xMax - xMin);
    xMin -= Math.floor(extra / 2);
    xMax += Math.ceil(extra / 2);
  }
  // Keep the turning points and crossings big rather than the arms shooting off
  const ys = [0, f(c, 0), ...turns.map((x) => f(c, x))];
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const pad = Math.max(2, (hi - lo) * 0.2);
  let yMin = Math.floor(lo - pad);
  let yMax = Math.ceil(hi + pad);
  if (yMax - yMin < 8) yMax = yMin + 8;
  return { xMin, xMax, yMin, yMax };
}

function CurvePanel({ problem: p, showRoots }: { problem: PolySolution; showRoots: boolean }) {
  const vp = useMemo(() => viewportFor(p), [p]);
  const v = p.variable;
  const title = useMemo(() => {
    const terms: string[] = [];
    for (let d = p.coefs.length - 1; d >= 0; d--) {
      const k = p.coefs[d];
      if (!k) continue;
      const mag = Math.abs(k);
      const body = d === 0 ? `${mag}` : `${mag === 1 ? '' : mag}${v}${d > 1 ? `^{${d}}` : ''}`;
      terms.push(terms.length ? `${k < 0 ? '-' : '+'} ${body}` : `${k < 0 ? '-' : ''}${body}`);
    }
    return terms.join(' ');
  }, [p.coefs, v]);
  return (
    <Panel title={<span className="normal-case tracking-normal">y = <Tex math={title} /></span>}>
      <Plot viewport={vp} ariaLabel="Graph of the polynomial" xLabel={v}>
        {(s) => {
          const N = 240;
          const pts = Array.from({ length: N + 1 }, (_, i) => vp.xMin + ((vp.xMax - vp.xMin) * i) / N);
          const span = vp.yMax - vp.yMin;
          const d = pts.map((x, i) => `${i ? 'L' : 'M'}${s.sx(x).toFixed(1)} ${s.sy(Math.max(vp.yMin - span, Math.min(vp.yMax + span, f(p.coefs, x)))).toFixed(1)}`).join(' ');
          return (
            <g>
              <motion.path d={d} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease: 'easeInOut' }} />
              <AnimatePresence>
                {showRoots &&
                  p.roots.map((r, i) => (
                    <motion.circle
                      key={r.tex}
                      initial={{ opacity: 0, scale: 0 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ delay: 0.15 * i, type: 'spring', stiffness: 400, damping: 18 }}
                      cx={s.sx(r.value)}
                      cy={s.sy(0)}
                      r={8}
                      fill="var(--good)"
                      stroke="var(--surface)"
                      strokeWidth={3}
                    />
                  ))}
              </AnimatePresence>
            </g>
          );
        }}
      </Plot>
      <AnimatePresence>
        {showRoots && p.roots.length > 0 && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-center text-sm text-muted">
            Crosses the {v}-axis at{' '}
            {p.roots.map((r, i) => (
              <span key={i}>
                {i ? (i === p.roots.length - 1 ? ' and ' : ', ') : ''}
                <Tex math={`${v} ${r.exact ? '=' : '\\approx'} ${r.tex}`} className="text-good" />
              </span>
            ))}
          </motion.p>
        )}
      </AnimatePresence>
    </Panel>
  );
}
