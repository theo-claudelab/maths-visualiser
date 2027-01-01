import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Fraction } from '@/core/math/fraction';
import { REL_LATEX } from '@/core/math/latex';
import { evaluate } from '@/core/math/linear';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import type { Line } from '@/core/steps/types';
import { CheckBar } from '@/core/ui/CheckBar';
import { CheckIcon, XIcon } from '@/core/ui/icons';
import { Panel, Toggle, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { Plot } from '@/core/viz/Plot';
import type { PlotScale } from '@/core/viz/Plot';
import { autoViewport, checkPoints, clipPolygon, lineInViewport, pointLatex, regionPolygon, satisfies, solveGraphical, viewportPolygon } from '../logic/graphical';
import type { GraphVisual, HalfPlane, Point } from '../logic/graphical';
import { isStrict } from '../logic/types';

export const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];

export function GraphScene({ problem }: { problem: { hps: HalfPlane[] } }) {
  const { hps } = problem;
  const [zoom, setZoom] = useState(0);
  const [follow, setFollow] = useState(true);
  const [test, setTest] = useState<{ x: number; y: number } | null>(null);
  const base = useMemo(() => autoViewport(hps), [hps]);
  const vp = { xMin: base.xMin - zoom, xMax: base.xMax + zoom, yMin: base.yMin - zoom, yMax: base.yMax + zoom };
  // vp is derived from base and zoom, so those are the real dependencies
  const solution = useMemo(() => solveGraphical(hps, vp), [hps, base, zoom]);
  const stepper = useStepper(solution.steps);
  const full: GraphVisual = { lines: hps.length, shaded: hps.length, overlap: hps.length > 1, points: solution.points.length > 0 && solution.points.length <= 40 };
  const visual = follow ? (stepper.index < 0 ? solution.initial : solution.visuals[stepper.index]) : full;
  const start: Line = hps.map((h, i) => ({ id: `q${i}`, tex: (i ? ',\\quad ' : '') + h.latex }));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <div className="space-y-4 lg:order-2">
        <Stage stepper={stepper} start={start} />
        {solution.bounded && solution.points.length > 0 && (
          <CheckBar placeholder="List the integer points, e.g. (1, 2), (2, 2)" check={(t) => checkPoints(t, hps, solution)} />
        )}
      </div>

      <div className="space-y-4 lg:order-1">
        <Panel
          title="Graph"
          actions={
            <>
              <Toggle checked={follow} onChange={setFollow} label={<span className="text-xs">Follow steps</span>} />
              <button type="button" onClick={() => setZoom((z) => Math.max(z - 2, -Math.floor((base.xMax - base.xMin) / 2) + 3))} aria-label="Zoom in" className="h-8 w-8 rounded-lg text-muted hover:bg-surface-2">
                +
              </button>
              <button type="button" onClick={() => setZoom((z) => Math.min(z + 2, 20))} aria-label="Zoom out" className="h-8 w-8 rounded-lg text-muted hover:bg-surface-2">
                −
              </button>
            </>
          }
        >
          <Plot viewport={vp} onPick={(x, y) => setTest({ x, y })} ariaLabel="Graph of the inequalities">
            {(s) => <Region hps={hps} visual={visual} s={s} test={test} points={solution.points} />}
          </Plot>
          <div className="trickle mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
            {hps.map((hp, i) => (
              <span key={i} className={cx('flex items-center gap-2 transition-opacity', i >= visual.lines && 'opacity-35')}>
                <svg width="22" height="6" aria-hidden>
                  <line x1="1" x2="21" y1="3" y2="3" stroke={SERIES[i % SERIES.length]} strokeWidth="2.5" strokeDasharray={isStrict(hp.rel) ? '5 4' : undefined} />
                </svg>
                <Tex math={hp.latex} />
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">Tap any point on the grid to test it.</p>
        </Panel>
        <AnimatePresence>{test && <TestPanel point={test} hps={hps} onClose={() => setTest(null)} />}</AnimatePresence>
      </div>
    </div>
  );
}

function Region({ hps, visual, s, test, points }: { hps: HalfPlane[]; visual: GraphVisual; s: PlotScale; test: { x: number; y: number } | null; points: Point[] }) {
  const poly = (pts: Point[]) => pts.map((p) => `${s.sx(p.x.toNumber())},${s.sy(p.y.toNumber())}`).join(' ');
  const overlap = visual.overlap ? regionPolygon(hps, s.vp) : [];
  const base = viewportPolygon(s.vp);
  return (
    <g>
      <AnimatePresence>
        {hps.slice(0, visual.shaded).map((hp, i) => (
          <motion.polygon
            key={`shade-${hp.latex}-${i}`}
            points={poly(clipPolygon(base, hp))}
            fill={SERIES[i % SERIES.length]}
            initial={{ opacity: 0 }}
            animate={{ opacity: visual.overlap ? 0.07 : 0.16 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
          />
        ))}
        {overlap.length >= 3 && (
          <motion.polygon key="overlap" points={poly(overlap)} fill="var(--accent)" fillOpacity={0.3} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }} />
        )}
      </AnimatePresence>
      {hps.slice(0, visual.lines).map((hp, i) => {
        const seg = lineInViewport(hp, s.vp);
        if (!seg) return null;
        const [p, q] = seg;
        return (
          <motion.path
            key={`line-${hp.latex}-${i}`}
            d={`M${s.sx(p.x.toNumber())} ${s.sy(p.y.toNumber())} L${s.sx(q.x.toNumber())} ${s.sy(q.y.toNumber())}`}
            stroke={SERIES[i % SERIES.length]}
            strokeWidth={3}
            strokeDasharray={isStrict(hp.rel) ? '10 8' : undefined}
            strokeLinecap="round"
            fill="none"
            // Drawing-on uses the dash pattern itself, so dashed (strict) lines fade in instead
            initial={isStrict(hp.rel) ? { opacity: 0 } : { pathLength: 0, opacity: 0 }}
            animate={isStrict(hp.rel) ? { opacity: 1 } : { pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
        );
      })}
      {visual.points &&
        points.map((p, i) => {
          const cx = s.sx(p.x.toNumber());
          const cy = s.sy(p.y.toNumber());
          return (
            <motion.path
              key={`pt-${pointLatex(p)}`}
              d={`M${cx - 5} ${cy - 5} L${cx + 5} ${cy + 5} M${cx + 5} ${cy - 5} L${cx - 5} ${cy + 5}`}
              stroke="var(--fg)"
              strokeWidth={2.2}
              strokeLinecap="round"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.04 * i }}
            />
          );
        })}
      {test && (
        <motion.circle
          key={`${test.x},${test.y}`}
          cx={s.sx(test.x)}
          cy={s.sy(test.y)}
          r={7}
          fill={hps.every((hp) => satisfies(hp, { x: Fraction.of(test.x), y: Fraction.of(test.y) })) ? 'var(--good)' : 'var(--bad)'}
          stroke="var(--surface)"
          strokeWidth={2.5}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
        />
      )}
    </g>
  );
}

function TestPanel({ point, hps, onClose }: { point: { x: number; y: number }; hps: HalfPlane[]; onClose: () => void }) {
  const p = { x: Fraction.of(point.x), y: Fraction.of(point.y) };
  const all = hps.every((hp) => satisfies(hp, p));
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
      <Panel
        title={
          <span className="normal-case tracking-normal">
            Testing <Tex math={pointLatex(p)} />
          </span>
        }
        actions={
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-muted hover:bg-surface-2">
            <XIcon size={15} />
          </button>
        }
      >
        <ul className="trickle space-y-1.5">
          {hps.map((hp, i) => {
            const ok = satisfies(hp, p);
            return (
              <li key={i} className="flex items-center gap-3 text-sm">
                <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', ok ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad')}>{ok ? <CheckIcon size={14} /> : <XIcon size={14} />}</span>
                <Tex math={hp.latex} />
                <span className="text-muted">→</span>
                <Tex math={`${evaluate(hp.left, p).toLatex()} ${REL_LATEX[hp.rel]} ${evaluate(hp.right, p).toLatex()}`} />
              </li>
            );
          })}
        </ul>
        <p className={cx('mt-3 text-sm font-medium', all ? 'text-good' : 'text-bad')}>{all ? 'In the region.' : 'Not in the region.'}</p>
      </Panel>
    </motion.div>
  );
}
