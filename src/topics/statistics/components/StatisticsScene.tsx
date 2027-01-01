import { useState } from 'react';
import { say } from '@/core/region';
import { WorkedScene } from '@/core/steps/WorkedScene';
import { Panel } from '@/core/ui/primitives';
import { Chart } from '@/core/viz/Chart';
import { CurvePlot } from '@/core/viz/CurvePlot';
import { linear, niceStep, ticks } from '@/core/viz/scale';
import type { Picture, StatsProblem } from '../logic/statistics';

const r = (v: number, dp = 2) => String(Number(v.toFixed(dp)) + 0).replace('-', '−');
export function StatisticsScene({ problem }: { problem: StatsProblem }) {
  const p = problem.picture;
  return <WorkedScene problem={problem} side={() => (p.kind === 'box' ? <Box p={p} /> : p.kind === 'spread' ? <Spread p={p} /> : p.kind === 'normal' ? <Bell p={p} /> : <Scatter p={p} />)} />;
}
type Of<K> = Extract<Picture, { kind: K }>;
const [W, PAD] = [400, 24];
/** A plain number line under a picture. */
function Axis({ lo, hi, y, x }: { lo: number; hi: number; y: number; x: (v: number) => number }) {
  return (
    <>
      <line x1={PAD - 10} x2={W - PAD + 10} y1={y} y2={y} stroke="var(--axis)" strokeWidth={1.5} />
      {ticks(lo, hi, niceStep(hi - lo, 7)).map((k) => (
        <g key={k}>
          <line x1={x(k)} x2={x(k)} y1={y} y2={y + 5} stroke="var(--axis)" />
          <text x={x(k)} y={y + 21} textAnchor="middle" fontSize={13} fill="var(--muted)">{r(k, 4)}</text>
        </g>
      ))}
    </>
  );
}
function range(data: number[]): [number, number] {
  const [a, b] = [Math.min(...data), Math.max(...data)];
  const step = niceStep(b - a || 1, 7);
  return [Math.floor(a / step) * step, Math.ceil(b / step) * step];
}

function Box({ p }: { p: Of<'box'> }) {
  const [on, setOn] = useState<string | null>(null);
  const [lo, hi] = range(p.data);
  const x = linear(lo, hi, PAD, W - PAD);
  const [, q1, med, q3] = p.five;
  const inside = p.data.filter((v) => !p.outliers.includes(v));
  const [low, high] = [inside[0], inside[inside.length - 1]];
  const parts: [string, number][] = [[low === p.five[0] ? 'Minimum' : 'Lowest that is not an outlier', low], ['First quartile', q1], ['Median', med], ['Third quartile', q3], [high === p.five[4] ? 'Maximum' : 'Highest that is not an outlier', high], ...[...new Set(p.outliers)].map((v): [string, number] => ['Outlier', v])];
  return (
    <Panel title="Box plot">
      <svg viewBox={`0 0 ${W} 190`} className="w-full select-none" role="img" aria-label={say(`Box plot: ${parts.map(([n, v]) => `${n} ${r(v)}`).join(', ')}`)}>
        <g className="wipe" stroke="var(--g1)" strokeWidth={2.5} strokeLinecap="round">
          <line x1={x(low)} x2={x(q1)} y1={85} y2={85} />
          <line x1={x(q3)} x2={x(high)} y1={85} y2={85} />
          <line x1={x(low)} x2={x(low)} y1={70} y2={100} />
          <line x1={x(high)} x2={x(high)} y1={70} y2={100} />
          <rect x={x(q1)} y={52} width={Math.max(1, x(q3) - x(q1))} height={66} rx={4} fill="var(--g1)" fillOpacity={0.16} />
          <line x1={x(med)} x2={x(med)} y1={52} y2={118} strokeWidth={4} />
        </g>
        {p.outliers.map((v, i) => <circle key={i} cx={x(v)} cy={85} r={5.5} fill="none" stroke="var(--g2)" strokeWidth={2.5} />)}
        {parts.map(([n, v]) => (
          <rect key={`${n}${v}`} x={x(v) - 14} y={40} width={28} height={95} fill="transparent" tabIndex={0} aria-label={say(`${n}: ${r(v)}`)} onPointerEnter={() => setOn(`${n}: ${r(v)}`)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(`${n}: ${r(v)}`)} onBlur={() => setOn(null)} className="outline-none" />
        ))}
        <text x={W / 2} y={24} textAnchor="middle" fontSize={15} fontWeight={600} fill="var(--fg)">{on && say(on)}</text>
        <Axis lo={lo} hi={hi} y={150} x={x} />
      </svg>
      <dl className="trickle mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
        {parts.map(([n, v]) => (
          <div key={`${n}${v}`} className="contents"><dt className="text-muted">{say(n)}</dt><dd className="text-right text-fg tabular-nums">{r(v)}</dd></div>
        ))}
      </dl>
    </Panel>
  );
}

function Spread({ p }: { p: Of<'spread'> }) {
  const [lo, hi] = range([...p.data, p.mean - p.sd, p.mean + p.sd]);
  const x = linear(lo, hi, PAD, W - PAD);
  const seen = new Map<number, number>();
  const tall = Math.max(...p.data.map((v) => p.data.filter((k) => k === v).length));
  const gap = Math.min(17, 80 / tall);
  const [a, b] = [x(p.mean - p.sd), x(p.mean + p.sd)];
  return (
    <Panel title="How spread out they are">
      <svg viewBox={`0 0 ${W} 200`} className="w-full select-none" role="img" aria-label={say(`Dot plot. The mean is ${r(p.mean)} and the standard deviation is ${r(p.sd)}.`)}>
        <rect x={a} y={44} width={Math.max(2, b - a)} height={112} rx={4} fill="var(--g2)" fillOpacity={0.15} />
        <line x1={x(p.mean)} x2={x(p.mean)} y1={44} y2={156} stroke="var(--g2)" strokeWidth={2.5} strokeDasharray="6 5" />
        <text x={Math.max(60, Math.min(W - 60, x(p.mean)))} y={18} textAnchor="middle" fontSize={14} fontWeight={600} fill="var(--fg)">{say('mean')} {r(p.mean)}</text>
        <text x={Math.max(80, Math.min(W - 80, x(p.mean)))} y={36} textAnchor="middle" fontSize={13} fill="var(--muted)">± {r(p.sd)}</text>
        {p.data.map((v, i) => { const k = seen.get(v) ?? 0; seen.set(v, k + 1); return <circle key={i} className="drop" style={{ animationDelay: `${i * 45}ms` }} cx={x(v)} cy={147 - k * gap} r={Math.min(6.5, gap / 2 - 1)} fill="var(--g1)" stroke="var(--surface)" strokeWidth={1.5}><title>{r(v)}</title></circle>; })}
        <Axis lo={lo} hi={hi} y={156} x={x} />
      </svg>
      <p className="mt-2 text-sm text-muted">{say('The shaded part is one standard deviation each side of the mean. Most numbers usually fall inside it.')}</p>
    </Panel>
  );
}

function Bell({ p }: { p: Of<'normal'> }) {
  const f = (v: number) => Math.exp(-((v - p.mean) ** 2) / (2 * p.sd ** 2)) / (p.sd * Math.sqrt(2 * Math.PI));
  const far = Math.max(3.5, ...p.marks.map((m) => Math.abs(m - p.mean) / p.sd + 0.5));
  const [lo, hi] = [p.mean - far * p.sd, p.mean + far * p.sd];
  const at = (a: number, b: number) => Array.from({ length: 121 }, (_, i) => a + ((b - a) * i) / 120);
  const step = Math.ceil(far / 4);
  const marks = Array.from({ length: 2 * Math.floor(far / step) + 1 }, (_, i) => p.mean + (i - Math.floor(far / step)) * step * p.sd);
  return (
    <Panel title="On the normal curve">
      <Chart xMin={lo} xMax={hi} yMax={f(p.mean)} xTicks={marks.map((m) => ({ at: m, label: r(m) }))} ariaLabel={say('Normal curve')}>
        {({ sx, sy, y0 }) => {
          const [a, b] = [Math.max(lo, p.from), Math.min(hi, p.to)];
          return (
            <>
              {p.shaded && b > a && <path d={`M${sx(a)} ${y0}L${at(a, b).map((v) => `${sx(v)} ${sy(f(v))}`).join('L')}L${sx(b)} ${y0}Z`} fill="var(--g1)" fillOpacity={0.25} className="grow-up" style={{ animationDelay: '0.7s' }} />}
              <path d={`M${at(lo, hi).map((v) => `${sx(v)} ${sy(f(v))}`).join('L')}`} fill="none" stroke="var(--g1)" strokeWidth={3} className="wipe" />
              {p.marks.map((m) => (
                <g key={m}>
                  <line x1={sx(m)} x2={sx(m)} y1={y0} y2={sy(f(p.mean) * 1.02)} stroke="var(--g2)" strokeWidth={2.5} strokeDasharray="6 5" />
                  <text x={sx(m) + (sx(m) > 460 ? -8 : 8)} y={sy(f(p.mean)) + 6} textAnchor={sx(m) > 460 ? 'end' : 'start'} fontSize={17} fontWeight={600} fill="var(--fg)" stroke="var(--surface)" strokeWidth={4} paintOrder="stroke">{r(m)}</text>
                </g>
              ))}
            </>
          );
        }}
      </Chart>
      <p className="mt-2 text-sm text-muted">{p.shaded ? say('The shaded area is the share you asked for. The whole curve is 1.') : say(`Each mark along the bottom is ${step === 1 ? 'one' : step} standard deviation${step === 1 ? '' : 's'}.`)}</p>
    </Panel>
  );
}

function Scatter({ p }: { p: Of<'scatter'> }) {
  const [xs, ys] = [p.points.map((k) => k[0]), p.points.map((k) => k[1])];
  const room = (v: number[], zero = true): [number, number] => { const [a, b] = [Math.min(...v), Math.max(...v)]; const g = (b - a || 1) * 0.15; return [zero && a >= 0 && a < (b - a) * 1.2 ? -g / 2 : a - g, b + g]; };
  const [[xMin, xMax], [yMin, yMax]] = [room(xs), room([...ys, ...xs.map((x) => p.m * x + p.b)])];
  return <CurvePlot title="Scatter plot" viewport={{ xMin, xMax, yMin, yMax }} curves={[{ f: (x) => p.m * x + p.b, name: 'Line of best fit', color: 'var(--g2)' }]} points={p.points.map(([x, y]) => ({ x, y, color: 'var(--g1)' }))} note="The line keeps the total of the squared gaps, straight up or down from each point, as small as it can be." ariaLabel="Scatter plot with the line of best fit" />;
}
