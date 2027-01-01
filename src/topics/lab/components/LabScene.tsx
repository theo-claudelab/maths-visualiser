import { motion } from 'motion/react';
import { useId } from 'react';
import { WorkedScene } from '@/core/steps/WorkedScene';
import { Panel, cx } from '@/core/ui/primitives';
import type { LabProblem } from '../index';
import type { ConfigProblem, ParticlesProblem } from '../logic/atoms';
import type { EmpiricalProblem, PhProblem } from '../logic/chem';
import { G } from '../logic/physics';
import type { HalfLifeProblem, ProjectileProblem, ResistorProblem } from '../logic/physics';
import type { HardyProblem, MarketProblem } from '../logic/society';

/** Each picture fills in as the working reaches it: `at` is the step that's showing, and `done` is the last. */
export function LabScene({ problem: p }: { problem: LabProblem }) {
  return (
    <WorkedScene
      problem={p}
      side={({ index }) => {
        const done = index >= p.steps.length - 1;
        switch (p.kind) {
          case 'config': return <Atom p={p} at={done ? 9 : index} />;
          case 'particles': return <Atom p={p} at={done ? 9 : index} />;
          case 'ph': return <PhScale p={p} done={done} />;
          case 'empirical': return <Ratio p={p} done={done || index >= p.steps.length - 2} />;
          case 'halflife': return <Decay p={p} done={done} />;
          case 'resistors': return <Circuit p={p} done={index >= (p.way === 'series' ? 2 : 3)} />;
          case 'projectile': return <Flight p={p} at={index} />;
          case 'hardy': return <Shares p={p} done={index >= p.steps.length - 2} />;
          case 'market': return <Market p={p} at={index} />;
        }
      }}
    />
  );
}

const num = (v: number) => String(Number(v.toPrecision(3)));

function Atom({ p, at }: { p: ConfigProblem | ParticlesProblem; at: number }) {
  const known = p.kind === 'config' ? at >= 2 : at >= 2;
  const rings = p.shells;
  const gap = Math.min(20, 90 / Math.max(rings.length, 1));
  return (
    <Panel title={p.kind === 'config' ? 'Electrons in shells' : 'Inside it'}>
      <svg viewBox="-120 -120 240 240" className="mx-auto block w-full max-w-72" role="img" aria-label={known ? `Shells of ${rings.join(', ')}` : 'An atom'}>
        {rings.map((n, i) => {
          const r = 24 + gap * (i + 0.6);
          return (
            <g key={i} className="lab-orbit" style={{ animationDuration: `${14 + i * 9}s`, animationDirection: i % 2 ? 'reverse' : undefined }}>
              <circle r={r} fill="none" stroke="var(--line)" />
              {known && Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2 - Math.PI / 2; return <motion.circle key={k} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.15 + k * 0.02 }} cx={r * Math.cos(a)} cy={r * Math.sin(a)} r={rings.length > 5 ? 2.6 : 3.6} fill="var(--accent)" />; })}
            </g>
          );
        })}
        <circle r={22} fill="var(--accent-soft)" stroke="var(--accent)" />
        <text textAnchor="middle" dy="0.35em" fontSize={16} fontWeight={700} fill="var(--fg)">{p.element.symbol}</text>
      </svg>
      {p.kind === 'config' ? (
        <p className="mt-2 text-center font-semibold tabular-nums">{known ? rings.join(', ') : '?'}</p>
      ) : (
        <dl className="trickle mt-3 grid grid-cols-3 gap-2 text-center">
          {[['Protons', p.protons, 0], ['Neutrons', p.neutrons, 1], ['Electrons', p.electrons, 2]].map(([k, v, i]) => <div key={k} className={cx('rounded-xl border py-2', at >= Number(i) ? 'border-accent/50 bg-accent-soft' : 'border-line')}><dd className="text-xl font-semibold tabular-nums">{at >= Number(i) ? v : '?'}</dd><dt className="text-xs text-muted">{k}</dt></div>)}
        </dl>
      )}
    </Panel>
  );
}

const PH = ['#e11d48', '#ea580c', '#f59e0b', '#eab308', '#a3b91c', '#65a30d', '#22a34a', '#0d9f6e', '#0d9488', '#0891b2', '#2563eb', '#4f46e5', '#6d28d9', '#7e22ce', '#581c87'];
function PhScale({ p, done }: { p: PhProblem; done: boolean }) {
  const x = Math.min(14, Math.max(0, p.ph));
  return (
    <Panel title="On the pH scale">
      <div className="relative pt-9">
        <motion.div className="absolute top-0 -translate-x-1/2 text-center font-semibold tabular-nums" initial={false} animate={{ left: `${((done ? x : 7) + 0.5) / 15 * 100}%` }} transition={{ type: 'spring', stiffness: 70, damping: 12 }}>
          {done ? Number(p.ph.toFixed(2)) : '?'}<span aria-hidden className="block text-xs leading-none">▼</span>
        </motion.div>
        <div className="trickle flex overflow-hidden rounded-xl">{PH.map((c, i) => <span key={i} className="flex h-12 flex-1 items-center justify-center text-xs font-semibold text-white" style={{ background: c }}>{i}</span>)}</div>
        <div className="mt-2 flex justify-between text-xs text-muted"><span>Acidic</span><span>Neutral</span><span>Basic</span></div>
      </div>
      <p className="mt-3 text-sm text-muted">One step to the left is ten times more H⁺.</p>
    </Panel>
  );
}

function Ratio({ p, done }: { p: EmpiricalProblem; done: boolean }) {
  return (
    <Panel title="Atoms for each other">
      <div className="space-y-3">
        {p.rows.map((r) => (
          <div key={r.el} className="flex items-center gap-3">
            <b className="w-7">{r.el}</b>
            <div className="flex min-h-7 flex-wrap gap-1">{done ? Array.from({ length: Math.min(r.n, 24) }, (_, i) => <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.06 }} className="h-6 w-6 rounded-full border border-accent/50 bg-accent-soft" />) : <span className="text-muted">?</span>}</div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function Decay({ p, done }: { p: HalfLifeProblem; done: boolean }) {
  const [W, H, L, B] = [320, 200, 36, 24];
  const end = Math.max(p.time * 1.15, p.half * 4);
  const X = (t: number) => L + (t / end) * (W - L - 8);
  const Y = (v: number) => 10 + (1 - v) * (H - B - 10);
  const path = Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${X((i / 60) * end).toFixed(1)} ${Y(0.5 ** (((i / 60) * end) / p.half)).toFixed(1)}`).join('');
  const lives = Array.from({ length: Math.min(5, Math.floor(end / p.half)) }, (_, i) => i + 1);
  return (
    <Panel title="Halving again and again">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Decay curve">
        {lives.map((k) => <path key={k} d={`M${L} ${Y(0.5 ** k)}H${X(p.half * k)}V${H - B}`} fill="none" stroke="var(--line)" strokeDasharray="3 3" />)}
        <path d={`M${L} 6V${H - B}H${W - 4}`} fill="none" stroke="var(--muted)" />
        <motion.path d={path} fill="none" stroke="var(--accent)" strokeWidth={2.5} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1 }} />
        {done && <motion.circle initial={{ scale: 0 }} animate={{ scale: 1 }} cx={X(p.time)} cy={Y(p.left / p.start0)} r={5} fill="var(--s2)" stroke="var(--surface)" strokeWidth={2} />}
        <g fontSize={10} fill="var(--muted)" textAnchor="middle">
          {lives.map((k) => <text key={k} x={X(p.half * k)} y={H - 8}>{p.half * k >= 1e5 ? (p.half * k).toExponential(1) : num(p.half * k)}</text>)}
          <text x={L - 18} y={Y(1) + 4}>{num(p.start0)}</text>
          <text x={L - 18} y={Y(0.5) + 4}>{num(p.start0 / 2)}</text>
        </g>
      </svg>
      <p className="text-center text-xs text-muted">Time in {p.unit}</p>
    </Panel>
  );
}

function Circuit({ p, done }: { p: ResistorProblem; done: boolean }) {
  const k = p.each.length;
  const series = p.way === 'series';
  const H = series ? 130 : 50 + k * 40;
  const box = (x: number, y: number, r: number, i: number) => (
    <g key={i}>
      <rect x={x - 17} y={y - 9} width={34} height={18} rx={3} fill="var(--surface)" stroke="var(--fg)" strokeWidth={1.6} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fill="var(--fg)">{r}</text>
    </g>
  );
  const wires = series ? [`M150 ${H - 20}H24V30H276V${H - 20}H162`] : p.each.map((_, i) => `M150 ${H - 20}H24V${24 + i * 40}H276V${H - 20}H162`);
  return (
    <Panel title={series ? 'One path' : `${k} paths`}>
      <svg viewBox={`0 0 300 ${H}`} className="w-full" role="img" aria-label={`${k} resistors in ${p.way}`}>
        {wires.map((d, i) => <g key={i}><path d={d} fill="none" stroke="var(--muted)" strokeWidth={1.6} /><path d={d} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" strokeDasharray="0.1 14" className="lab-flow" style={{ animationDuration: `${series ? 1.2 : 0.5 + p.each[i] / Math.min(...p.each) / 2}s` }} /></g>)}
        {p.each.map((r, i) => (series ? box(24 + ((i + 1) * 252) / (k + 1), 30, r, i) : box(150, 24 + i * 40, r, i)))}
        <path d={`M150 ${H - 32}v24M162 ${H - 27}v14`} stroke="var(--fg)" strokeWidth={2.4} />
        {p.volts && <text x={156} y={H - 36} textAnchor="middle" fontSize={11} fill="var(--muted)">{p.volts} V</text>}
      </svg>
      <p className="mt-2 text-center text-sm text-muted">All together: <b className="text-fg">{done ? `${num(p.total)} Ω` : '?'}</b></p>
    </Panel>
  );
}

function Flight({ p, at }: { p: ProjectileProblem; at: number }) {
  const [W, H] = [320, 190];
  const far = Math.max(p.range, p.top * 0.6, 1);
  const k = Math.min((W - 40) / far, (H - 44) / Math.max(p.top, 0.1));
  const r = (p.angle * Math.PI) / 180;
  const X = (x: number) => 22 + x * k;
  const Y = (y: number) => H - 22 - y * k;
  const pos = (t: number) => [X(p.speed * Math.cos(r) * t), Y(p.from + p.speed * Math.sin(r) * t - (G * t * t) / 2)];
  const pts = Array.from({ length: 49 }, (_, i) => pos((i / 48) * p.time));
  const id = useId();
  const up = (p.speed * Math.sin(r)) / G;
  return (
    <Panel title="Its path">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="The path it takes">
        <path d={`M4 ${Y(0)}H${W - 4}`} stroke="var(--muted)" />
        {p.from > 0 && <rect x={4} y={Y(p.from)} width={18} height={p.from * k} fill="var(--surface-2)" stroke="var(--line)" />}
        <motion.path id={id} d={pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeDasharray="5 5" />
        <motion.circle r={6} fill="var(--s2)" initial={false} animate={{ cx: pts.map((q) => q[0]), cy: pts.map((q) => q[1]) }} transition={{ duration: Math.min(3, Math.max(1, p.time)), ease: 'linear', repeat: Infinity, repeatDelay: 1 }} />
        <g fontSize={11} fill="var(--fg)" textAnchor="middle">
          {at >= 2 && p.angle > 0 && <><path d={`M${pos(up)[0]} ${pos(up)[1]}V${Y(0)}`} stroke="var(--line)" strokeDasharray="3 3" /><text x={Math.max(34, pos(up)[0])} y={pos(up)[1] - 7}>{num(p.top)} m up</text></>}
          {at >= 3 && <text x={Math.min(W - 40, Math.max(40, X(p.range / 2)))} y={H - 6}>{num(p.range)} m along</text>}
        </g>
      </svg>
    </Panel>
  );
}

function Shares({ p, done }: { p: HardyProblem; done: boolean }) {
  const parts: [string, string, number, string][] = [['AA', 'p²', p.p * p.p, 'var(--s1)'], ['Aa', '2pq', 2 * p.p * p.q, 'var(--s2)'], ['aa', 'q²', p.q * p.q, 'var(--s4)']];
  return (
    <Panel title="The population">
      <div className="flex h-14 gap-0.5 overflow-hidden rounded-xl bg-surface-2">
        {done && parts.map(([g, , v, c]) => <motion.div key={g} initial={{ width: 0 }} animate={{ width: `${v * 100}%` }} transition={{ type: 'spring', stiffness: 80, damping: 16 }} style={{ background: c }} />)}
      </div>
      <ul className="trickle mt-3 space-y-1.5 text-sm">
        {parts.map(([g, f, v, c]) => <li key={g} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: c }} /><b className="w-7">{g}</b><span className="text-muted">{f}{g === 'Aa' ? ' · carriers' : ''}</span><span className="ml-auto tabular-nums">{done ? `${Number((v * 100).toFixed(2))}%` : '?'}</span></li>)}
      </ul>
    </Panel>
  );
}

function Market({ p, at }: { p: MarketProblem; at: number }) {
  const [W, H, L, B] = [320, 250, 34, 30];
  const top = Math.max(p.price * 2, (p.fixed ?? 0) * 1.25);
  const wide = Math.max(p.quantity * 2, ...[0].map(() => p.demand[0] + p.demand[1] * p.price * 0.3));
  const X = (q: number) => L + (q / wide) * (W - L - 8);
  const Y = (v: number) => H - B - (v / top) * (H - B - 12);
  // Clipped to the axes, drawn from the lowest price on show to the highest
  const line = ([a, b]: [number, number]) => { const ps = [0, top, -a / b, (wide - a) / b].filter((v) => v >= -1e-9 && v <= top + 1e-9 && a + b * v >= -1e-6 && a + b * v <= wide + 1e-6).sort((x, y) => x - y); return `M${X(a + b * ps[0])} ${Y(ps[0])}L${X(a + b * ps.at(-1)!)} ${Y(ps.at(-1)!)}`; };
  const end = (l: [number, number]) => { const m = line(l).split('L')[1].split(' ').map(Number); return m; };
  const [d, s] = [end(p.demand), end(p.supply)];
  const cap = p.fixed !== null && at >= 4 ? p.fixed : null;
  const q = (l: [number, number]) => l[0] + l[1] * (cap ?? 0);
  return (
    <Panel title="Where they cross">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Supply and demand graph">
        <path d={`M${L} 6V${H - B}H${W - 4}`} fill="none" stroke="var(--muted)" />
        <g className="wipe"><path d={line(p.demand)} stroke="var(--s1)" strokeWidth={2.5} /><path d={line(p.supply)} stroke="var(--s2)" strokeWidth={2.5} /></g>
        <g fontSize={12} fontWeight={600} fill="var(--fg)"><text x={d[0] + 6} y={d[1] + 14}>Demand</text><text x={Math.min(s[0], W - 46) - 4} y={s[1] + 16} textAnchor="end">Supply</text></g>
        {at >= 1 && <path d={`M${L} ${Y(p.price)}H${X(p.quantity)}V${H - B}`} fill="none" stroke="var(--muted)" strokeDasharray="4 4" />}
        {cap !== null && <><path d={`M${L} ${Y(cap)}H${W - 6}`} stroke="var(--bad)" strokeDasharray="6 4" /><path d={`M${X(Math.max(0, Math.min(q(p.demand), q(p.supply))))} ${Y(cap)}H${X(Math.min(wide, Math.max(q(p.demand), q(p.supply))))}`} stroke="var(--bad)" strokeWidth={5} opacity={0.7} /></>}
        {at >= 2 && <motion.circle initial={{ scale: 0 }} animate={{ scale: 1 }} cx={X(p.quantity)} cy={Y(p.price)} r={6} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />}
        <g fontSize={11} fill="var(--muted)" textAnchor="middle">
          {at >= 1 && <text x={L - 16} y={Y(p.price) + 4}>{num(p.price)}</text>}
          {at >= 2 && <text x={X(p.quantity)} y={H - B + 14}>{num(p.quantity)}</text>}
          <text x={(W + L) / 2} y={H - 3}>Quantity</text><text x={12} y={12}>Price</text>
        </g>
      </svg>
    </Panel>
  );
}
