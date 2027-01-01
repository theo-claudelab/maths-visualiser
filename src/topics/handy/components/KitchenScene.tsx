import { useAsk } from '@/core/ask';
import { by } from '@/core/region';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { NumberField, Select } from '@/core/ui/fields';
import { Button, Chip, Panel } from '@/core/ui/primitives';
import { FOODS, MEASURES, convertKitchen, kitchenQuestion } from '../logic/kitchen';
import type { Kitchen, Measure } from '../logic/kitchen';

/** Cooks want ⅓ of a cup, not 0.333. */
function nice(n: number, unit: Measure): string {
  if (unit === 'grams') return String(n < 10 ? Math.round(n * 10) / 10 : Math.round(n));
  if (unit === 'ounces') return String(Math.round(n * 10) / 10);
  const whole = Math.floor(n + 0.02);
  const part = n - whole;
  const near = ([[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾']] as const).find(([v]) => Math.abs(part - v) < 0.021);
  return near ? `${whole || (near[1] ? '' : 0)}${near[1]}` : String(Math.round(n * 100) / 100);
}
export function KitchenScene({ problem: k }: { problem: Kitchen }) {
  const ask = useAsk();
  const set = (x: Partial<Kitchen>) => { const n = { ...k, ...x }; if (n.from === n.to) n.to = x.from ? k.from : n.to; if (n.from === n.to) n.from = k.to; ask(kitchenQuestion(n)); };
  const f = FOODS[k.food];
  const units = (Object.keys(MEASURES) as Measure[]).filter((m) => m !== 'sticks' || (f.name === 'butter' && by(true, false)) || k.from === 'sticks' || k.to === 'sticks');
  const one = (m: Measure, n: number) => (n > 1 || ['grams', 'ounces'].includes(m) ? m : m.slice(0, -1));
  const answer = convertKitchen(k);
  return (
    <AnswerLayout>
      <Headline label={`${nice(k.amount, k.from)} ${one(k.from, k.amount)} of ${f.name}`} value={`${nice(answer, k.to)} ${one(k.to, answer)}`} />
      <Panel>
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Amount" value={k.amount} min={0} max={1e5} onChange={(amount) => set({ amount })} />
          <Select label="Measure" value={k.from} onChange={(v) => set({ from: v as Measure })}>{units.map((u) => <option key={u}>{u}</option>)}</Select>
          <Select label="What" value={f.name} onChange={(v) => set({ food: FOODS.findIndex((x) => x.name === v) })}>{FOODS.map((x) => <option key={x.name} value={x.name}>{x.name}</option>)}</Select>
          <Select label="Into" value={k.to} onChange={(v) => set({ to: v as Measure })}>{units.map((u) => <option key={u}>{u}</option>)}</Select>
        </div>
        <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" onClick={() => set({ amount: k.amount / 2 })}>Halve it</Button><Button size="sm" onClick={() => set({ amount: k.amount * 2 })}>Double it</Button><Button size="sm" onClick={() => ask(kitchenQuestion({ ...k, amount: answer, from: k.to, to: k.from }))}>Swap</Button></div>
      </Panel>
      <Facts items={units.filter((u) => u !== k.from && u !== k.to).map((u) => ({ label: u[0].toUpperCase() + u.slice(1), value: nice(convertKitchen(k, u), u) }))} />
      <p className="text-center text-sm text-muted">Spooned in and leveled off, not packed down. American cups: 237 ml.</p>
      <div className="trickle flex flex-wrap justify-center gap-2">{['flour', 'sugar', 'brown sugar', 'butter', 'milk', 'honey', 'oats', 'rice'].map((n) => <Chip key={n} active={n === f.name} onClick={() => set({ food: FOODS.findIndex((x) => x.name === n) })}>{n}</Chip>)}</div>
    </AnswerLayout>
  );
}
