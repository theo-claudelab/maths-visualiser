import { AnimatePresence, motion } from 'motion/react';
import { useMemo } from 'react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { Panel } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { Plot } from '@/core/viz/Plot';
import type { PlotScale, PlotViewport } from '@/core/viz/Plot';
import { checkLines, lineTex } from '../logic/lines';
import type { LinesSolution, StraightLine } from '../logic/lines';

const pop = { initial: { opacity: 0, scale: 0 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0 } };
const fmt = (n: number) => (Number.isInteger(n) ? `${n}`.replace('-', '−') : `${+n.toFixed(2)}`.replace('-', '−'));

export function LinesScene({ problem }: { problem: LinesSolution }) {
  const stepper = useStepper(problem.steps);
  const at = stepper.index;
  const placeholder = problem.kind === 'equation' && !('vertical' in problem.line) && problem.table ? 'Got an answer? e.g. m = 2, c = 1' : 'Got an answer? e.g. y = 2x + 1';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkLines(s, problem)} />
      </div>
      <Panel title={at >= problem.drawStep ? <span className="normal-case tracking-normal"><Tex math={lineTex(problem.line)} /></span> : 'The graph'}>
        <LineGraph problem={problem} at={at} />
        {problem.given && (
          <div className="mt-3 space-y-1 text-sm">
            <Key colour="var(--s2)" tex={lineTex(problem.given)} label="given" />
            <Key colour="var(--accent)" tex={at >= problem.drawStep ? lineTex(problem.line) : '?'} label={problem.kind} />
          </div>
        )}
      </Panel>
    </div>
  );
}

function Key({ colour, tex, label }: { colour: string; tex: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="h-1 w-5 rounded-full" style={{ background: colour }} />
      <Tex math={tex} />
      <span className="text-muted">({label})</span>
    </div>
  );
}

function viewportFor(p: LinesSolution): PlotViewport {
  const xs: number[] = [0];
  const ys: number[] = [0];
  const add = (x: number, y: number) => (xs.push(x), ys.push(y));
  p.points.forEach((q) => add(q.x.toNumber(), q.y.toNumber()));
  p.table?.xs.forEach((x, i) => add(x.toNumber(), p.table!.ys[i].toNumber()));
  if (p.triangle) {
    const { from, run, rise } = p.triangle;
    add(from.x.toNumber(), from.y.toNumber());
    add(from.x.add(run).toNumber(), from.y.add(rise).toNumber());
  }
  if ('vertical' in p.line) xs.push(p.line.vertical.toNumber());
  else ys.push(p.line.c.toNumber());
  // Square, so gradients look the way they really are
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const half = Math.max(5, Math.ceil(Math.max(x1 - x0, y1 - y0) / 2) + 2);
  const [cx, cy] = [Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2)];
  return { xMin: cx - half, xMax: cx + half, yMin: cy - half, yMax: cy + half };
}

function segment(l: StraightLine, vp: PlotViewport, s: PlotScale): string {
  if ('vertical' in l) {
    const x = s.sx(l.vertical.toNumber());
    return `M${x} ${s.sy(vp.yMin - 1)} L${x} ${s.sy(vp.yMax + 1)}`;
  }
  const [m, c] = [l.m.toNumber(), l.c.toNumber()];
  // Clip to the viewport in x, so a steep line's path length (and draw speed) stays sensible
  const span = [vp.xMin - 1, vp.xMax + 1].map((x) => [x, m * x + c]);
  return `M${s.sx(span[0][0])} ${s.sy(span[0][1])} L${s.sx(span[1][0])} ${s.sy(span[1][1])}`;
}

function LineGraph({ problem: p, at }: { problem: LinesSolution; at: number }) {
  const vp = useMemo(() => viewportFor(p), [p]);
  const line = 'vertical' in p.line ? null : p.line;
  const tri = p.triangle && at >= p.triangle.step && !p.triangle.rise.isZero() ? p.triangle : null;
  const showIntercept = line && p.interceptStep !== undefined && at >= p.interceptStep;
  const showTable = p.table && at >= p.table.step;

  return (
    <Plot viewport={vp} ariaLabel="Graph of the straight line">
      {(s) => (
        <g>
          {p.given && <path d={segment(p.given, vp, s)} stroke="var(--s2)" strokeWidth={2.5} strokeDasharray="7 6" fill="none" opacity={0.85} />}

          <AnimatePresence>
            {at >= p.drawStep && (
              <motion.path
                key="line"
                d={segment(p.line, vp, s)}
                stroke="var(--accent)"
                strokeWidth={3}
                strokeLinecap="round"
                fill="none"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, ease: 'easeInOut' }}
              />
            )}
          </AnimatePresence>

          {/* Rise over run: along first, then up (or down) */}
          <AnimatePresence>
            {tri && (
              <motion.g key="tri" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {(() => {
                  const [x0, y0] = [tri.from.x.toNumber(), tri.from.y.toNumber()];
                  const [x1, y1] = [x0 + tri.run.toNumber(), y0 + tri.rise.toNumber()];
                  const across = `M${s.sx(x0)} ${s.sy(y0)} L${s.sx(x1)} ${s.sy(y0)}`;
                  const up = `M${s.sx(x1)} ${s.sy(y0)} L${s.sx(x1)} ${s.sy(y1)}`;
                  const right = x1 >= x0;
                  return (
                    <>
                      <motion.path d={across} stroke="var(--warn)" strokeWidth={2.5} strokeDasharray="5 4" fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />
                      <motion.path d={up} stroke="var(--good)" strokeWidth={2.5} strokeDasharray="5 4" fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.5 }} />
                      <motion.text initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} x={(s.sx(x0) + s.sx(x1)) / 2} y={s.sy(y0) + 20} textAnchor="middle" fontSize={15} fontWeight={600} fill="var(--warn)">
                        {fmt(tri.run.toNumber())}
                      </motion.text>
                      <motion.text initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} x={s.sx(x1) + (right ? 8 : -8)} y={(s.sy(y0) + s.sy(y1)) / 2 + 5} textAnchor={right ? 'start' : 'end'} fontSize={15} fontWeight={600} fill="var(--good)">
                        {fmt(tri.rise.toNumber())}
                      </motion.text>
                    </>
                  );
                })()}
              </motion.g>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showTable &&
              p.table!.xs.map((x, i) => {
                const y = p.table!.ys[i];
                return (
                  <motion.circle key={`t${i}`} {...pop} transition={{ delay: 0.12 * i, type: 'spring', stiffness: 420, damping: 20 }} cx={s.sx(x.toNumber())} cy={s.sy(y.toNumber())} r={5.5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
                );
              })}
          </AnimatePresence>

          {p.points.map((q, i) => (
            <motion.g key={`p${i}`} {...pop} transition={{ delay: 0.2 * i, type: 'spring', stiffness: 400, damping: 18 }}>
              <circle cx={s.sx(q.x.toNumber())} cy={s.sy(q.y.toNumber())} r={6.5} fill="var(--fg)" stroke="var(--surface)" strokeWidth={2.5} />
              <text x={s.sx(q.x.toNumber()) + 10} y={s.sy(q.y.toNumber()) - 10} fontSize={15} fontWeight={600} fill="var(--fg)">
                ({fmt(q.x.toNumber())}, {fmt(q.y.toNumber())})
              </text>
            </motion.g>
          ))}

          <AnimatePresence>
            {showIntercept && line && (
              <motion.g key="c" {...pop} transition={{ type: 'spring', stiffness: 400, damping: 18 }}>
                <circle cx={s.sx(0)} cy={s.sy(line.c.toNumber())} r={8} fill="var(--good)" stroke="var(--surface)" strokeWidth={3} />
                <text x={s.sx(0) - 12} y={s.sy(line.c.toNumber()) + (line.m.isNegative() ? 20 : -12)} textAnchor="end" fontSize={15} fontWeight={600} fill="var(--good)">
                  (0, {fmt(line.c.toNumber())})
                </text>
              </motion.g>
            )}
          </AnimatePresence>

        </g>
      )}
    </Plot>
  );
}
