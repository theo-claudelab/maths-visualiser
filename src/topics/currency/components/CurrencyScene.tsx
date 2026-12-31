import { LOCALE, by } from '@/core/region';
import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { useRemote } from '@/core/live/useRemote';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { NumberField, Select, plain } from '@/core/ui/fields';
import { Button, Panel, Segmented } from '@/core/ui/primitives';
import { SeriesChart } from '@/core/viz/SeriesChart';
import { HOME, CURRENCIES, RANGES, exchange, fetchHistory, fetchRates, money, moneyQuestion } from '../logic/currency';
import type { Money, Range } from '../logic/currency';

const MAIN = [HOME, 'EUR', by('GBP', 'USD'), 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 'INR', 'NZD'];
const day = (d: string, year = true) => new Date(`${d}T12:00`).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', ...(year && { year: 'numeric' }) });

export function CurrencyScene({ problem }: { problem: Money }) {
  const { amount, from } = problem;
  const to = problem.to ?? (from === HOME ? 'EUR' : HOME);
  const ask = useAsk();
  const rates = useRemote('rates', fetchRates, 0);
  if (!rates.data) return <AnswerLayout><Headline label={CURRENCIES[from][0]} value={money(amount, from)} /><Waiting remote={rates} what="today's exchange rates" /></AnswerLayout>;
  const r = rates.data;
  const result = exchange(amount, from, to, r);
  const one = exchange(1, from, to, r);
  const change = (v: number, a: string, b: string) => ask(moneyQuestion(plain(v), a, b));
  const pick = (label: string, code: string, set: (c: string) => void) => (
    <Select label={label} value={code} onChange={set}>
      {Object.entries(CURRENCIES).filter(([c]) => r.perEuro[c] || c === code).map(([c, [name]]) => <option key={c} value={c}>{c} {name}</option>)}
    </Select>
  );
  return (
    <AnswerLayout side={<History from={from} to={to} />}>
      <Headline label={`${money(amount, from)} is`} value={result === null ? 'No rate today' : money(result, to)} note={one !== null && `1 ${from} = ${Number(one.toPrecision(5))} ${to}`} />
      <Panel>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
          <div className="space-y-2">
            <NumberField big label={CURRENCIES[from][0]} value={amount} min={0} onChange={(v) => change(v, from, to)} />
            {pick('From', from, (c) => change(amount, c, c === to ? from : to))}
          </div>
          <Button aria-label="Swap currencies" onClick={() => change(amount, to, from)}>⇄</Button>
          <div className="space-y-2">
            <NumberField big label={CURRENCIES[to][0]} value={Number((result ?? 0).toFixed(2))} min={0} onChange={(v) => { const back = exchange(v, to, from, r); if (back !== null) change(Number(back.toFixed(4)), from, to); }} />
            {pick('To', to, (c) => change(amount, c === from ? to : from, c))}
          </div>
        </div>
      </Panel>
      <Facts
        items={MAIN.filter((c) => c !== from && r.perEuro[c]).map((c) => {
          const v = exchange(amount, from, c, r) ?? 0;
          return { label: CURRENCIES[c][0], value: money(v, c), copy: v.toFixed(2), active: c === to };
        })}
      />
      <p className="text-center text-xs text-muted">European Central Bank rates from {day(r.date)}. They change once each working day; banks and cards charge a bit more.</p>
    </AnswerLayout>
  );
}

function History({ from, to }: { from: string; to: string }) {
  const [range, setRange] = useState<Range>('1Y');
  const h = useRemote(`history:${from}:${to}:${range}`, (s) => fetchHistory(from, to, range, s), 250);
  const d = h.error ? undefined : h.data;
  const digits = d && Math.max(...d.values) >= 20 ? 1 : d && Math.max(...d.values) < 0.1 ? 5 : 3;
  const [first, last] = d?.values.length ? [d.values[0], d.values.at(-1)!] : [0, 0];
  const moved = first ? ((last - first) / first) * 100 : 0;
  const every = d ? Math.ceil(d.dates.length / 4) : 1;
  return (
    <Panel title={`1 ${from} in ${to}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Segmented size="sm" label="Time range" value={range} onChange={setRange} options={(Object.keys(RANGES) as Range[]).map((x) => ({ value: x, label: x }))} />
        {d && !h.stale && <span className="text-sm tabular-nums">{moved >= 0 ? '▲ up' : '▼ down'} {Math.abs(moved).toFixed(1)}%</span>}
      </div>
      {d ? (
        <SeriesChart title={`1 ${from} in ${to}`} dim={h.stale} values={d.values} format={(v) => v.toFixed(digits)} name={(i) => day(d.dates[i])} marks={d.dates.flatMap((x, i) => (i % every === Math.floor(every / 2) ? [{ at: i, text: range === '5Y' ? x.slice(0, 4) : day(x, false) }] : []))} />
      ) : h.error ? (
        <div className="flex items-center justify-between gap-3 text-sm text-warn">{h.error}<Button size="sm" onClick={h.retry}>Try again</Button></div>
      ) : (
        <p className="animate-pulse py-16 text-center text-sm text-muted">Getting the history…</p>
      )}
    </Panel>
  );
}
