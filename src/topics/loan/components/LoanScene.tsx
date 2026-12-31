import { LOCALE } from '@/core/region';
import { useAsk } from '@/core/ask';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { NumberField, Slider } from '@/core/ui/fields';
import { Panel } from '@/core/ui/primitives';
import { SeriesChart } from '@/core/viz/SeriesChart';
import { loanQuestion, repay } from '../logic/loan';
import type { Loan } from '../logic/loan';

export function LoanScene({ problem: l }: { problem: Loan }) {
  const ask = useAsk();
  const set = (x: Partial<Loan>) => ask(loanQuestion({ ...l, ...x }));
  const r = repay(l);
  const cash = (v: number, dp = 0) => `${l.sign}${v.toLocaleString(LOCALE, { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
  const years = r.balance.length - 1;
  const every = Math.max(1, Math.ceil(years / 6));
  return (
    <AnswerLayout
      side={
        <Panel title="Your loan">
          <div className="space-y-6">
            <NumberField big label="Amount borrowed" prefix={l.sign} value={l.amount} min={1} max={1e9} onChange={(amount) => set({ amount })} />
            <Slider label="Interest rate" value={l.rate} min={0} max={l.mortgage ? 12 : 30} step={0.1} onChange={(rate) => set({ rate: Number(rate.toFixed(2)) })} show={`${l.rate}% a year`} />
            <Slider label="Paid back over" value={l.years} min={1} max={l.mortgage ? 40 : 15} onChange={(y) => set({ years: y })} show={Number.isInteger(l.years) ? `${l.years} year${l.years === 1 ? '' : 's'}` : `${r.months} months`} />
          </div>
        </Panel>
      }
    >
      <Headline label="Monthly payment" value={cash(r.monthly, 2)} />
      <Facts items={[{ label: 'Borrowed', value: cash(l.amount) }, { label: 'Interest', value: cash(r.interest) }, { label: 'Paid back in total', value: cash(r.total) }]} />
      <Panel title="Still owed at the end of each year">
        <SeriesChart title="Still owed" zero values={r.balance} format={(v) => cash(v)} scale={(v) => `${l.sign}${v.toLocaleString(LOCALE, { notation: 'compact' })}`} name={(i) => (i ? `After ${i === years && r.months % 12 ? `${r.months} months` : `year ${i}`}` : 'At the start')} marks={r.balance.flatMap((_, i) => (i % every === 0 ? [{ at: i, text: String(i) }] : []))} />
      </Panel>
      <p className="text-center text-xs text-muted">For a fixed rate and equal payments, without fees. A guide, not a quote.</p>
    </AnswerLayout>
  );
}
