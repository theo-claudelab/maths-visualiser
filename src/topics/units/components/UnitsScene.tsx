import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { Panel } from '@/core/ui/primitives';
import { convert, rule, ticks, tidy, unitsLike } from '../logic/units';
import type { Conversion, Unit } from '../logic/units';

export function UnitsScene({ problem }: { problem: Conversion }) {
  const { value, from, to, written } = problem;
  const said = written ?? `${tidy(value, 12)} ${from.id}`;
  const others = unitsLike(from).filter((u) => u !== from || written);
  return (
    <AnswerLayout
      side={
        to && to !== from && value !== 0 ? (
          <Panel title="Side by side">
            <Rulers value={value} from={from} to={to} />
          </Panel>
        ) : undefined
      }
    >
      {to ? <Headline label={`${said} is`} value={`${tidy(convert(value, from, to))} ${to.id}`} note={rule(from, to)} /> : <Headline label={from.kind} value={said} note="Add “in” and a unit, like “in cm”, for just one" />}
      <Facts items={others.map((u) => ({ label: u.name[0].toUpperCase() + u.name.slice(1), value: `${tidy(convert(value, from, u))} ${u.id}`, copy: String(Number(convert(value, from, u).toPrecision(12))), active: u === to }))} />
    </AnswerLayout>
  );
}

/** Two rulers for the same amount, lined up, with a marker across both. */
function Rulers({ value, from, to }: { value: number; from: Unit; to: Unit }) {
  const W = 340;
  const P = 18;
  const far = value * 1.35;
  const [lo, hi] = from.kind === 'Temperature' ? [Math.min(0, value - Math.abs(value) * 0.35), Math.max(10, value + Math.abs(value) * 0.35)] : [Math.min(0, far), Math.max(0, far)];
  const x = (v: number) => P + ((v - lo) / (hi - lo)) * (W - 2 * P);
  const [a, b] = [convert(lo, from, to), convert(hi, from, to)];
  const other = (v: number) => P + ((v - a) / (b - a)) * (W - 2 * P);
  const row = (marks: number[], at: (v: number) => number, y: number, dir: 1 | -1, unit: Unit) => (
    <g>
      <line x1={P} x2={W - P} y1={y} y2={y} stroke="var(--axis)" strokeWidth={2} strokeLinecap="round" />
      {marks.map((m) => (
        <g key={m}>
          <line x1={at(m)} x2={at(m)} y1={y} y2={y + 8 * dir} stroke="var(--axis)" strokeWidth={1.5} />
          <text x={at(m)} y={y + 20 * dir} textAnchor="middle" dominantBaseline="central" fontSize={11} fill="var(--muted)">
            {tidy(m, 4)}
          </text>
        </g>
      ))}
      <text x={W - P} y={y + 38 * dir} textAnchor="end" dominantBaseline="central" fontSize={12} fontWeight={600} fill="var(--fg)">
        {unit.name}
      </text>
    </g>
  );
  return (
    <svg viewBox={`0 0 ${W} 150`} className="w-full select-none" role="img" aria-label={`${tidy(value)} ${from.id} lined up with ${tidy(convert(value, from, to))} ${to.id}`}>
      <rect x={Math.min(x(value), x(Math.max(lo, 0)))} y={62} width={Math.abs(x(value) - x(Math.max(lo, 0)))} height={26} fill="var(--accent)" fillOpacity={0.22} />
      {row(ticks(lo, hi), x, 62, -1, from)}
      {row(ticks(Math.min(a, b), Math.max(a, b)), other, 88, 1, to)}
      <line x1={x(value)} x2={x(value)} y1={54} y2={96} stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}
