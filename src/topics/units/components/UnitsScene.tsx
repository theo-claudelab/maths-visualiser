import { useAsk } from '@/core/ask';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { NumberField, Select, plain } from '@/core/ui/fields';
import { Button, Chip, Panel } from '@/core/ui/primitives';
import { KINDS, unitQuestion, unitsOf, convert, rule, ticks, tidy, unitsLike } from '../logic/units';
import type { Conversion, Unit } from '../logic/units';

/** What to convert to when nothing's been said: the other system's nearest unit. */
const PARTNER: Record<string, string> = { mm: 'in', cm: 'in', m: 'ft', km: 'mi', in: 'cm', ft: 'm', yd: 'm', mi: 'km', g: 'oz', kg: 'lb', oz: 'g', lb: 'kg', st: 'kg', ml: 'fl oz', l: 'pt', pt: 'l', gal: 'l', '°C': '°F', '°F': '°C', K: '°C', mph: 'km/h', 'km/h': 'mph', 'm²': 'sq ft', 'sq ft': 'm²', acre: 'm²', min: 's', h: 'min', day: 'h', MB: 'GB', GB: 'MB', kcal: 'kJ', kJ: 'kcal' };

export function UnitsScene({ problem }: { problem: Conversion }) {
  const { value, from, to, written } = problem;
  const ask = useAsk();
  const all = unitsLike(from);
  const other = to ?? all.find((u) => u.id === PARTNER[from.id]) ?? all.find((u) => u !== from)!;
  const said = written ?? `${tidy(value, 12)} ${from.id}`;
  const change = (v: number, a: Unit, b: Unit) => ask(unitQuestion(plain(v), a, b));
  const pick = (label: string, u: Unit, set: (u: Unit) => void) => (
    <Select label={label} value={u.id} onChange={(id) => set(all.find((x) => x.id === id)!)}>
      {all.map((x) => <option key={x.id} value={x.id}>{x.name[0].toUpperCase() + x.name.slice(1)} ({x.id})</option>)}
    </Select>
  );
  return (
    <AnswerLayout
      side={
        <Panel title="Side by side">
          {value !== 0 && other !== from ? <Rulers value={value} from={from} to={other} /> : <p className="text-sm text-muted">Pick two different units to see them lined up.</p>}
        </Panel>
      }
    >
      <Headline label={`${said} is`} value={`${tidy(convert(value, from, other))} ${other.id}`} note={rule(from, other)} />
      <Panel>
        <div className="-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-2 [scrollbar-width:none]" role="group" aria-label="What to convert">
          {KINDS.map((k) => <Chip key={k} active={k === from.kind} onClick={() => { const a = unitsOf(k).find((u) => PARTNER[u.id])!; change(value, a, unitsOf(k).find((u) => u.id === PARTNER[a.id])!); }}>{k}</Chip>)}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
          <div className="space-y-2">
            <NumberField big label={from.name} value={value} onChange={(v) => change(v, from, other)} />
            {pick('From', from, (u) => change(value, u, u === other ? from : other))}
          </div>
          <Button aria-label="Swap units" onClick={() => change(value, other, from)}>⇄</Button>
          <div className="space-y-2">
            {/* Typing on this side works backwards */}
            <NumberField big label={other.name} value={Number(convert(value, from, other).toPrecision(8))} onChange={(v) => change(convert(v, other, from), from, other)} />
            {pick('To', other, (u) => change(value, u === from ? other : from, u))}
          </div>
        </div>
      </Panel>
      <Facts items={all.filter((u) => u !== from || written).map((u) => ({ label: u.name[0].toUpperCase() + u.name.slice(1), value: `${tidy(convert(value, from, u))} ${u.id}`, copy: String(Number(convert(value, from, u).toPrecision(12))), active: u === other }))} />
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
