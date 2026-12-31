import { useRemote } from '@/core/live/useRemote';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { CURRENCIES, exchange, fetchRates, money } from '../logic/currency';
import type { Money } from '../logic/currency';

const MAIN = ['GBP', 'USD', 'EUR', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 'INR', 'NZD'];

export function CurrencyScene({ problem }: { problem: Money }) {
  const { amount, from, to } = problem;
  const rates = useRemote('rates', fetchRates, 0);
  const said = money(amount, from);
  if (!rates.data) return <AnswerLayout><Headline label={CURRENCIES[from][0]} value={said} /><Waiting remote={rates} what="today's exchange rates" /></AnswerLayout>;
  const r = rates.data;
  const result = to ? exchange(amount, from, to, r) : null;
  const one = to ? exchange(1, from, to, r) : null;
  const list = [...new Set([...(to ? [to] : []), ...MAIN])].filter((c) => c !== from && r.perEuro[c]);
  return (
    <AnswerLayout>
      {to ? (
        <Headline label={`${said} is`} value={result === null ? 'No rate today' : money(result, to)} note={one !== null && `1 ${from} = ${Number(one.toPrecision(5))} ${to}`} />
      ) : (
        <Headline label={CURRENCIES[from][0]} value={said} note="Add “in” and a currency for just one" />
      )}
      <Facts
        items={list.flatMap((c) => {
          const v = exchange(amount, from, c, r);
          return v === null ? [] : [{ label: CURRENCIES[c]?.[0] ?? c, value: money(v, c), copy: v.toFixed(2), active: c === to }];
        })}
      />
      <p className="text-center text-xs text-muted">European Central Bank rates from {new Date(`${r.date}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. They change once each working day; banks and cards charge a bit more.</p>
    </AnswerLayout>
  );
}
