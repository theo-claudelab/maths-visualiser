import { AnimatePresence, motion } from 'motion/react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { Panel, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { checkTrig } from '../logic/check';
import { fmt } from '../logic/trig';
import type { Fn, TrigSolution } from '../logic/trig';

export function TrigScene({ problem }: { problem: TrigSolution }) {
  const stepper = useStepper(problem.steps);
  const at = stepper.index;
  const done = at >= problem.steps.length - 1;
  const placeholder =
    problem.kind === 'equation' ? 'Got an answer? e.g. 30, 150' : problem.kind === 'value' ? 'Got an answer? e.g. 1/2 or √3/2' : problem.unit === '°' ? 'Got an answer? e.g. 36.9' : 'Got an answer? e.g. 6.7';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkTrig(s, problem)} />
      </div>
      <Panel title={problem.kind === 'right' ? 'Right-angled triangle' : problem.kind === 'triangle' ? 'The triangle' : `y = ${problem.fn} x`}>
        {problem.kind === 'right' && <RightDiagram sol={problem} lit={at >= problem.usesFrom + 1} done={done} />}
        {problem.kind === 'triangle' && <TriangleDiagram sol={problem} lit={at >= 0} done={done} />}
        {(problem.kind === 'equation' || problem.kind === 'value') && <TrigGraph sol={problem} done={done} />}
      </Panel>
    </div>
  );
}

const W = 360;
const H = 270;
const PAD = 46;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

function SideLabel({ x, y, name, value, lit, anchor = 'middle' }: { x: number; y: number; name?: string; value: string; lit: boolean; anchor?: 'start' | 'middle' | 'end' }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={15} fontWeight={600} fill={lit ? 'var(--accent)' : 'var(--fg)'}>
      {name && (
        <tspan fontSize={12} fontWeight={500} fill="var(--muted)">
          {name}{' '}
        </tspan>
      )}
      {value}
    </text>
  );
}

/** A right-angled triangle, θ at the bottom left, right angle at the bottom right. Not to scale for very thin triangles. */
function RightDiagram({ sol, lit, done }: { sol: Extract<TrigSolution, { kind: 'right' }>; lit: boolean; done: boolean }) {
  const shown = clamp(sol.tri.angle, 18, 72);
  const ratio = Math.tan((shown * Math.PI) / 180);
  const s = Math.min((W - 2 * PAD - 30) / 1, (H - 2 * PAD) / ratio);
  const [w, h] = [s, s * ratio];
  const A = { x: (W - w) / 2 - 10, y: H - PAD + 6 };
  const C = { x: A.x + w, y: A.y };
  const D = { x: C.x, y: C.y - h };
  const used = new Set(lit ? sol.uses : []);
  const value = (k: 'opp' | 'adj' | 'hyp' | 'angle') =>
    sol.given[k] !== undefined ? `${fmt(sol.given[k]!)}${k === 'angle' ? '°' : ''}` : k === sol.find ? (done ? `${fmt(sol.tri[k])}${k === 'angle' ? '°' : ''}` : 'x') : '';
  const stroke = (k: 'opp' | 'adj' | 'hyp') => (used.has(k) ? 'var(--accent)' : 'var(--axis)');
  const side = (k: 'opp' | 'adj' | 'hyp', p: { x: number; y: number }, q: { x: number; y: number }) => (
    <motion.line
      x1={p.x}
      y1={p.y}
      x2={q.x}
      y2={q.y}
      animate={{ stroke: stroke(k), strokeWidth: used.has(k) ? 4.5 : 2.5 }}
      strokeLinecap="round"
      strokeDasharray={k === sol.find && !done ? '8 6' : undefined}
    />
  );
  const r = 34;
  const arcEnd = { x: A.x + r * Math.cos((shown * Math.PI) / 180), y: A.y - r * Math.sin((shown * Math.PI) / 180) };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Right-angled triangle">
      <motion.polygon points={`${A.x},${A.y} ${C.x},${C.y} ${D.x},${D.y}`} fill="var(--accent-soft)" initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} />
      {side('adj', A, C)}
      {side('opp', C, D)}
      {side('hyp', A, D)}
      <polyline points={`${C.x - 14},${C.y} ${C.x - 14},${C.y - 14} ${C.x},${C.y - 14}`} fill="none" stroke="var(--axis)" strokeWidth={1.5} />
      <path d={`M${A.x + r} ${A.y} A ${r} ${r} 0 0 0 ${arcEnd.x} ${arcEnd.y}`} fill="none" stroke={used.has('angle') ? 'var(--accent)' : 'var(--warn)'} strokeWidth={2.5} />
      <text x={A.x + r + 8} y={A.y - 10} fontSize={15} fontWeight={600} fill={used.has('angle') ? 'var(--accent)' : 'var(--warn)'}>
        θ{value('angle') ? ` = ${value('angle')}` : ''}
      </text>
      <SideLabel x={(A.x + C.x) / 2} y={A.y + 26} name="adj" value={value('adj')} lit={used.has('adj')} />
      <SideLabel x={C.x + 10} y={(C.y + D.y) / 2 + 5} name="opp" value={value('opp')} lit={used.has('opp')} anchor="start" />
      <SideLabel x={(A.x + D.x) / 2 - 14} y={(A.y + D.y) / 2 - 10} name="hyp" value={value('hyp')} lit={used.has('hyp')} anchor="end" />
    </svg>
  );
}

/** Any triangle, drawn from its sides and angles. */
function TriangleDiagram({ sol, lit, done }: { sol: Extract<TrigSolution, { kind: 'triangle' }>; lit: boolean; done: boolean }) {
  const t = sol.tri;
  const rad = (d: number) => (d * Math.PI) / 180;
  const raw = { A: { x: 0, y: 0 }, B: { x: t.c, y: 0 }, C: { x: t.b * Math.cos(rad(t.A)), y: t.b * Math.sin(rad(t.A)) } };
  const xs = [raw.A.x, raw.B.x, raw.C.x];
  const ys = [raw.A.y, raw.B.y, raw.C.y];
  const [x0, x1, y1] = [Math.min(...xs), Math.max(...xs), Math.max(...ys)];
  const s = Math.min((W - 2 * PAD) / (x1 - x0 || 1), (H - 2 * PAD) / (y1 || 1));
  const P = (p: { x: number; y: number }) => ({ x: PAD + (p.x - x0) * s + ((W - 2 * PAD) - (x1 - x0) * s) / 2, y: H - PAD - p.y * s });
  const pts = { A: P(raw.A), B: P(raw.B), C: P(raw.C) };
  const g = { x: (pts.A.x + pts.B.x + pts.C.x) / 3, y: (pts.A.y + pts.B.y + pts.C.y) / 3 };
  const used = new Set<string>(lit ? sol.uses : []);
  const out = (p: { x: number; y: number }, d: number) => {
    const [dx, dy] = [p.x - g.x, p.y - g.y];
    const n = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / n) * d, y: p.y + (dy / n) * d };
  };
  const label = (k: 'a' | 'b' | 'c' | 'A' | 'B' | 'C') =>
    sol.given[k] !== undefined ? `${fmt(sol.given[k]!)}${/[ABC]/.test(k) ? '°' : ''}` : k === sol.find ? (done ? `${fmt(t[k])}${/[ABC]/.test(k) ? '°' : ''}` : 'x') : '';
  const sides: ['a' | 'b' | 'c', { x: number; y: number }, { x: number; y: number }][] = [
    ['a', pts.B, pts.C],
    ['b', pts.A, pts.C],
    ['c', pts.A, pts.B],
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Triangle">
      <motion.polygon points={`${pts.A.x},${pts.A.y} ${pts.B.x},${pts.B.y} ${pts.C.x},${pts.C.y}`} fill="var(--accent-soft)" initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} />
      {sides.map(([k, p, q]) => {
        const m = out({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, 18);
        const v = label(k);
        return (
          <g key={k}>
            <motion.line x1={p.x} y1={p.y} x2={q.x} y2={q.y} strokeLinecap="round" animate={{ stroke: used.has(k) ? 'var(--accent)' : 'var(--axis)', strokeWidth: used.has(k) ? 4.5 : 2.5 }} strokeDasharray={k === sol.find && !done ? '8 6' : undefined} />
            <text x={m.x} y={m.y + 5} textAnchor="middle" fontSize={15} fontWeight={600} fill={used.has(k) ? 'var(--accent)' : 'var(--fg)'}>
              <tspan fontStyle="italic" fontWeight={500} fill="var(--muted)">
                {k}
              </tspan>
              {v && ` = ${v}`}
            </text>
          </g>
        );
      })}
      {(['A', 'B', 'C'] as const).map((k) => {
        const p = out(pts[k], 16);
        const v = label(k);
        return (
          <text key={k} x={p.x} y={p.y + 5} textAnchor="middle" fontSize={15} fontWeight={700} fill={used.has(k) ? 'var(--accent)' : 'var(--warn)'}>
            {k}
            {v && <tspan fontWeight={600}> {v}</tspan>}
          </text>
        );
      })}
      {sol.find === 'area' && done && (
        <text x={g.x} y={g.y + 5} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--good)">
          {fmt(sol.values[0])}
        </text>
      )}
    </svg>
  );
}

const f = (fn: Fn, d: number) => {
  const r = (d * Math.PI) / 180;
  return fn === 'sin' ? Math.sin(r) : fn === 'cos' ? Math.cos(r) : Math.tan(r);
};

/** The graph of sin, cos or tan from 0° to 360°, with the line y = k and where it crosses. */
function TrigGraph({ sol, done }: { sol: Extract<TrigSolution, { kind: 'equation' | 'value' }>; done: boolean }) {
  const fn = sol.fn;
  const yMax = fn === 'tan' ? 4 : 1.5;
  const L = 40;
  const R = 14;
  const sx = (d: number) => L + (d / 360) * (W - L - R);
  const sy = (y: number) => H / 2 - (y / yMax) * (H / 2 - 24);
  // Draw tan in pieces, breaking at its asymptotes
  const pieces: string[] = [];
  let cur = '';
  for (let d = 0; d <= 360; d += 1) {
    const y = f(fn, d);
    if (fn === 'tan' && (Math.abs(y) > yMax * 1.3 || d % 180 === 90)) {
      if (cur) pieces.push(cur);
      cur = '';
      continue;
    }
    cur += `${cur ? 'L' : 'M'}${sx(d).toFixed(1)} ${sy(clamp(y, -yMax * 1.3, yMax * 1.3)).toFixed(1)}`;
  }
  if (cur) pieces.push(cur);
  const k = sol.kind === 'equation' ? sol.k : null;
  const marks = sol.kind === 'equation' ? sol.solutions.map((x) => ({ x, y: sol.k })) : [{ x: ((sol.angle % 360) + 360) % 360, y: f(fn, sol.angle) }];
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`Graph of ${fn} x`}>
        {[-1, 1].map((y) => (
          <g key={y}>
            <line x1={L} x2={W - R} y1={sy(y)} y2={sy(y)} stroke="var(--grid)" />
            <text x={L - 6} y={sy(y) + 4} textAnchor="end" fontSize={12} fill="var(--muted)">
              {y < 0 ? '−1' : '1'}
            </text>
          </g>
        ))}
        {[90, 180, 270, 360].map((d) => (
          <g key={d}>
            <line x1={sx(d)} x2={sx(d)} y1={16} y2={H - 16} stroke="var(--grid)" />
            <text x={sx(d)} y={sy(0) + 16} textAnchor="middle" fontSize={12} fill="var(--muted)">
              {d}°
            </text>
          </g>
        ))}
        <line x1={L} x2={W - R} y1={sy(0)} y2={sy(0)} stroke="var(--axis)" strokeWidth={1.5} />
        <line x1={L} x2={L} y1={12} y2={H - 12} stroke="var(--axis)" strokeWidth={1.5} />
        {pieces.map((d, i) => (
          <motion.path key={i} d={d} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, delay: i * 0.3 }} />
        ))}
        {k !== null && Math.abs(k) <= yMax && (
          <motion.line x1={L} x2={W - R} y1={sy(k)} y2={sy(k)} stroke="var(--warn)" strokeWidth={2} strokeDasharray="6 5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} />
        )}
        <AnimatePresence>
          {(done || sol.kind === 'value') &&
            marks.map((m, i) => (
              <motion.g key={m.x} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.15 * i, type: 'spring', stiffness: 400, damping: 18 }}>
                <line x1={sx(m.x)} x2={sx(m.x)} y1={sy(m.y)} y2={sy(0)} stroke="var(--good)" strokeDasharray="4 4" />
                <circle cx={sx(m.x)} cy={sy(m.y)} r={7} fill="var(--good)" stroke="var(--surface)" strokeWidth={2.5} />
                <text x={sx(m.x)} y={m.y >= 0 ? sy(m.y) - 12 : sy(m.y) + 22} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--good)">
                  {fmt(m.x)}°
                </text>
              </motion.g>
            ))}
        </AnimatePresence>
      </svg>
      {sol.kind === 'equation' && (
        <p className={cx('mt-1 text-center text-sm text-muted')}>
          Where the curve meets <Tex math={`y = ${+sol.k.toFixed(4)}`} className="text-warn" />
        </p>
      )}
    </div>
  );
}
