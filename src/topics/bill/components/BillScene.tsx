import { LOCALE, by } from '@/core/region';
import { useAsk } from '@/core/ask';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { NumberField, Slider } from '@/core/ui/fields';
import { Chip, Panel } from '@/core/ui/primitives';
import { billQuestion, settle } from '../logic/bill';
import type { Bill } from '../logic/bill';

export function BillScene({ problem: b }: { problem: Bill }) {
  const ask = useAsk();
  const set = (x: Partial<Bill>) => ask(billQuestion({ ...b, ...x }));
  const r = settle(b);
  const cash = (v: number) => `${b.sign}${v.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return (
    <AnswerLayout>
      <Headline label={b.people > 1 ? 'Each person pays' : 'Total to pay'} value={cash(r.each)} />
      <Panel>
        <div className="space-y-6">
          <NumberField big label="Bill" prefix={b.sign} value={b.amount} min={0} max={1e9} onChange={(amount) => set({ amount })} />
          <div>
            <Slider label="Tip" value={b.tip} min={0} max={30} onChange={(tip) => set({ tip })} show={`${b.tip}%`} />
            <div className="trickle mt-3 flex flex-wrap gap-2">
              {by([0, 15, 18, 20, 25], [0, 10, 12.5, 15, 20]).map((t) => <Chip key={t} active={b.tip === t} onClick={() => set({ tip: t })}>{t ? `${t}%` : 'No tip'}</Chip>)}
            </div>
          </div>
          <Slider label="People" value={b.people} min={1} max={20} onChange={(people) => set({ people })} />
        </div>
      </Panel>
      <Facts items={[{ label: 'Bill', value: cash(b.amount) }, { label: 'Tip', value: cash(r.tip) }, { label: 'Total', value: cash(r.total) }]} />
    </AnswerLayout>
  );
}
