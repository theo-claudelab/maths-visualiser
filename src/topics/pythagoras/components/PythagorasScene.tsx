import { motion } from 'motion/react';
import { useMemo } from 'react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { Panel } from '@/core/ui/primitives';
import { checkPythagoras, fmt } from '../logic/pythagoras';
import type { Leg, PythagorasSolution } from '../logic/pythagoras';

export function PythagorasScene({ problem }: { problem: PythagorasSolution }) {
  const stepper = useStepper(problem.steps);
  const done = stepper.index >= problem.steps.length - 1;
  const placeholder = problem.kind === 'check' ? 'Right-angled? Type yes or no' : 'Got an answer? e.g. 6.4 or √41';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkPythagoras(s, problem)} />
      </div>
      <Panel title="Squares on the sides">
        <SquaresDiagram sol={problem} squares={stepper.index >= problem.squaresFrom} done={done} />
        <p className="mt-2 text-center text-sm text-muted">
          {problem.rightAngled === false ? "Here they don't match, so it isn't a right angle." : 'The two smaller squares fill the big one exactly.'}
        </p>
      </Panel>
    </div>
  );
}

type Pt = { x: number; y: number };
const COLOURS: Record<Leg, string> = { a: 'var(--s2)', b: 'var(--s3)', c: 'var(--accent)' };
const W = 360;
const H = 340;

/**
 * The right angle at the bottom left, a along the bottom and b up the side, with a square
 * built outwards on every side: the classic picture of a² + b² = c².
 */
function SquaresDiagram({ sol, squares, done }: { sol: PythagorasSolution; squares: boolean; done: boolean }) {
  const { a, b, c } = sol.sides;
  const geo = useMemo(() => {
    const A: Pt = { x: 0, y: 0 };
    const B: Pt = { x: a, y: 0 };
    const C: Pt = { x: 0, y: b };
    const sq: Record<Leg, Pt[]> = {
      a: [A, B, { x: a, y: -a }, { x: 0, y: -a }],
      b: [A, C, { x: -b, y: b }, { x: -b, y: 0 }],
      c: [B, C, { x: b, y: b + a }, { x: a + b, y: a }],
    };
    const all = [...sq.a, ...sq.b, ...sq.c];
    const [x0, x1] = [Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.x))];
    const [y0, y1] = [Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y))];
    const s = Math.min((W - 30) / (x1 - x0), (H - 30) / (y1 - y0));
    const ox = (W - (x1 - x0) * s) / 2;
    const oy = (H - (y1 - y0) * s) / 2;
    const P = (p: Pt): Pt => ({ x: ox + (p.x - x0) * s, y: H - oy - (p.y - y0) * s });
    return { tri: [A, B, C].map(P), sq: { a: sq.a.map(P), b: sq.b.map(P), c: sq.c.map(P) } };
  }, [a, b, c]);
  const centre = (ps: Pt[]) => ({ x: ps.reduce((t, p) => t + p.x, 0) / ps.length, y: ps.reduce((t, p) => t + p.y, 0) / ps.length });
  const known = (k: Leg) => sol.given[k] !== undefined || done;
  const sideText = (k: Leg) => (known(k) ? fmt(+sol.sides[k].toFixed(1)) : sol.kind === 'distance' && k === 'c' ? 'd' : k);
  const areaText = (k: Leg) => (known(k) ? fmt(+(sol.sides[k] ** 2).toFixed(2)) : '?');
  const [A, B, C] = geo.tri;
  const mids: Record<Leg, Pt> = { a: { x: (A.x + B.x) / 2, y: A.y + 18 }, b: { x: A.x + 8, y: (A.y + C.y) / 2 + 5 }, c: { x: (B.x + C.x) / 2 + 10, y: (B.y + C.y) / 2 - 8 } };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="A right triangle with a square on each side">
      {(['a', 'b', 'c'] as const).map((k, i) => {
        const ps = geo.sq[k];
        const m = centre(ps);
        const hasSide = sol.sides[k] > 0.001;
        return (
          hasSide && (
            <motion.g key={k} initial={false} animate={{ opacity: squares ? 1 : 0.18 }} transition={{ duration: 0.5, delay: squares ? i * 0.25 : 0 }}>
              <motion.polygon
                points={ps.map((p) => `${p.x},${p.y}`).join(' ')}
                fill={COLOURS[k]}
                fillOpacity={0.16}
                stroke={COLOURS[k]}
                strokeWidth={2}
                style={{ transformOrigin: `${(ps[0].x + ps[1].x) / 2}px ${(ps[0].y + ps[1].y) / 2}px` }}
                initial={false}
                animate={{ scale: squares ? 1 : 0.85 }}
                transition={{ type: 'spring', stiffness: 220, damping: 20, delay: squares ? i * 0.25 : 0 }}
              />
              {squares && (
                <text x={m.x} y={m.y + 6} textAnchor="middle" fontSize={16} fontWeight={700} fill={COLOURS[k]}>
                  {k === 'c' && sol.kind === 'distance' ? 'd' : k}² = {areaText(k)}
                </text>
              )}
            </motion.g>
          )
        );
      })}
      <polygon points={geo.tri.map((p) => `${p.x},${p.y}`).join(' ')} fill="var(--surface)" stroke="var(--fg)" strokeWidth={2.5} strokeLinejoin="round" />
      <polyline points={`${A.x + 13},${A.y} ${A.x + 13},${A.y - 13} ${A.x},${A.y - 13}`} fill="none" stroke="var(--muted)" strokeWidth={1.5} />
      {(['a', 'b', 'c'] as const).map((k) => (
        <text key={k} x={mids[k].x} y={mids[k].y} textAnchor={k === 'a' ? 'middle' : 'start'} fontSize={15} fontWeight={700} fill={sol.find === k && !done ? 'var(--accent)' : 'var(--fg)'}>
          {sideText(k)}
        </text>
      ))}
    </svg>
  );
}
