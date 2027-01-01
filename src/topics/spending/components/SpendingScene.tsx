import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useAsk, useEnter } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { dateOf, dayOf } from '@/core/log';
import { LOCALE, by } from '@/core/region';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { NumberField, TextField } from '@/core/ui/fields';
import { SPRING } from '@/core/ui/motion';
import { Button, Chip, Panel, Segmented, cx } from '@/core/ui/primitives';
import { SeriesChart } from '@/core/viz/SeriesChart';
import { KINDS, about, addSpent, between, byKind, cash, kindOf, limits, periods, spent, startOf, total } from '../logic/spending';
import type { Kind, Limit, SpendQuery, Spent } from '../logic/spending';

const sayDay = (day: number, today: number) => (day === today ? 'Today' : day === today - 1 ? 'Yesterday' : dateOf(day).toLocaleDateString(LOCALE, { weekday: 'short', month: 'short', day: 'numeric' }));

export function SpendingScene({ problem: p }: { problem: SpendQuery }) {
  const today = dayOf(useNow(60_000));
  return (
    <AnswerLayout>
      {p.kind === 'add' && <Confirm q={p} today={today} />}
      {p.kind === 'limit' && <SetLimit q={p} />}
      <Sums p={p} today={today} />
    </AnswerLayout>
  );
}

function Confirm({ q, today }: { q: Extract<SpendQuery, { kind: 'add' }>; today: number }) {
  const ask = useAsk();
  const guess = kindOf(q.what);
  const [picked, setPicked] = useState<{ what: string; kind: Kind } | null>(null);
  const kind = picked?.what === q.what ? picked.kind : guess;
  const add = () => {
    addSpent(q, kind);
    ask('my spending');
  };
  useEnter(add);
  return (
    <Panel className="text-center">
      <p className="text-sm text-muted">{q.what}, {sayDay(q.day, today).replace(/^(?:To|Ye)/, (s) => s.toLowerCase())}</p>
      <p className="my-1 text-5xl font-semibold tracking-tight tabular-nums">{cash(q.amount)}</p>
      <div role="group" aria-label="What kind of thing" className="my-4 flex flex-wrap justify-center gap-1.5">{(Object.keys(KINDS) as Kind[]).map((k) => <Chip key={k} active={k === kind} onClick={() => setPicked({ what: q.what, kind: k })}>{KINDS[k].icon} {KINDS[k].name}</Chip>)}</div>
      <Button variant="primary" className="px-8!" onClick={add}>Add it</Button>
    </Panel>
  );
}
function SetLimit({ q }: { q: Limit }) {
  const ask = useAsk();
  const save = () => {
    limits.set([{ amount: q.amount, every: q.every }]);
    ask('my spending');
  };
  useEnter(save);
  return <Panel className="text-center"><p className="text-sm text-muted">Spending limit</p><p className="my-1 text-4xl font-semibold tracking-tight">{cash(q.amount)} a {q.every}</p><Button variant="primary" className="mt-4" onClick={save}>Set this limit</Button></Panel>;
}

function Sums({ p, today }: { p: SpendQuery; today: number }) {
  const everything = spent.use();
  const limit = limits.use()[0];
  const ask = useAsk();
  const [chosen, setEvery] = useState<'week' | 'month' | null>(null);
  const asked = p.kind === 'list' ? p.every : p.kind === 'limit' ? p.every : null;
  useEffect(() => setEvery(null), [asked]);
  const every = chosen ?? asked ?? limit?.every ?? 'week';
  const topic = p.kind === 'list' ? p.about : null;
  const all = about(everything, topic);
  const from = startOf(today, every);
  const these = between(all, from, today);
  const sum = total(these);
  const past = periods(all, today, every, every === 'week' ? 8 : 6);
  const kinds = byKind(these);
  const capped = limit && limit.every === every && !topic ? limit : null;
  const left = capped ? Math.round((capped.amount - sum) * 100) / 100 : 0;
  const name = (i: number) => (i === past.length - 1 ? `This ${every}` : dateOf(past[i].from).toLocaleDateString(LOCALE, every === 'week' ? { month: 'short', day: 'numeric' } : { month: 'long' }));
  if (!everything.length)
    return p.kind === 'list' ? (
      <Panel className="py-8! text-center">
        <p aria-hidden className="text-4xl">💸</p>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight">See where your money goes</h2>
        <p className="mx-auto mt-2 mb-5 max-w-sm text-sm text-balance text-muted">Type what you spent straight into the box, like “spent {by('$', '£')}12 on lunch”, and it adds up here by week and by kind.</p>
        <AddForm today={today} />
      </Panel>
    ) : null;
  return (
    <>
      <div className="flex justify-center"><Segmented size="sm" label="How far back" value={every} onChange={setEvery} options={[{ value: 'week', label: 'This week' }, { value: 'month', label: 'This month' }]} /></div>
      <Headline label={topic ? `Spent on ${topic} this ${every}` : `Spent this ${every}`} value={cash(sum)} note={capped ? <span className={left < 0 ? 'text-bad' : left < capped.amount * 0.15 ? 'text-warn' : ''}>{left < 0 ? `${cash(-left)} over your limit` : `${cash(left)} left of ${cash(capped.amount)}`}</span> : undefined} />
      {capped && <div role="meter" aria-label="Spent out of your limit" aria-valuemin={0} aria-valuemax={capped.amount} aria-valuenow={Math.min(sum, capped.amount)} aria-valuetext={`${cash(sum)} of ${cash(capped.amount)}`} className="mx-auto h-3 max-w-md overflow-hidden rounded-full bg-line"><div className={cx('h-full rounded-full transition-[width] duration-700', left < 0 ? 'bg-bad' : left < capped.amount * 0.15 ? 'bg-warn' : 'bg-accent')} style={{ width: `${Math.min(1, sum / capped.amount) * 100}%` }} /></div>}
      {kinds.length > 0 && !topic && (
        <Panel title="What on">
          <ul className="space-y-3">
            {kinds.map((k) => (
              <li key={k.kind}>
                <button type="button" onClick={() => ask(`how much have I spent on ${KINDS[k.kind].name.toLowerCase()} this ${every}`)} className="w-full text-left">
                  <span className="flex justify-between gap-3 text-sm"><span>{KINDS[k.kind].icon} {KINDS[k.kind].name}</span><span className="font-medium tabular-nums">{cash(k.sum)}</span></span>
                  <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-surface-2"><span className="grow-across block h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(k.sum / kinds[0].sum) * 100}%` }} /></span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {past.filter((x) => x.sum).length > 1 && <Panel title={every === 'week' ? 'Week by week' : 'Month by month'}><SeriesChart title={`Spent each ${every}`} kind="bar" values={past.map((x) => x.sum)} format={cash} scale={(v) => v.toLocaleString(LOCALE, { style: 'currency', currency: by('USD', 'GBP'), notation: 'compact', maximumSignificantDigits: 3 })} name={name} marks={past.map((x, i) => ({ at: i, text: i === past.length - 1 ? 'Now' : dateOf(x.from).toLocaleDateString(LOCALE, every === 'week' ? { month: 'numeric', day: 'numeric' } : { month: 'short' }) }))} /></Panel>}
      <List list={all.slice(0, 60)} today={today} />
      {p.kind === 'list' && <Panel title="Add something"><AddForm today={today} /></Panel>}
      {p.kind !== 'limit' && <LimitRow limit={limit} every={every} />}
    </>
  );
}

function List({ list, today }: { list: Spent[]; today: number }) {
  const [gone, setGone] = useState<Spent | null>(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const drop = (x: Spent) => {
    spent.set(spent.get().filter((y) => y.id !== x.id));
    setGone(x);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setGone(null), 6000);
  };
  if (!list.length && !gone) return <p className="text-center text-sm text-muted">Nothing here yet.</p>;
  return (
    <Panel title="Lately">
      {gone && <p role="status" className="mb-2 flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2 text-sm">Removed {gone.what} <Button size="sm" onClick={() => (spent.set([gone, ...spent.get()].sort((a, b) => b.day - a.day || b.at - a.at)), setGone(null))}>Undo</Button></p>}
      <ul className="divide-y divide-line">
        <AnimatePresence initial={false}>
          {list.map((x) => (
            <motion.li key={x.id} layout exit={{ opacity: 0, x: -30 }} transition={SPRING} className="flex items-center gap-3 py-2.5">
              <span aria-hidden className="text-xl">{KINDS[x.kind]?.icon ?? '🛍️'}</span>
              <span className="min-w-0 flex-1"><span className="block truncate">{x.what}</span><span className="block text-xs text-muted">{sayDay(x.day, today)}</span></span>
              <span className="font-medium tabular-nums">{cash(x.amount)}</span>
              <button type="button" aria-label={`Remove ${x.what}`} onClick={() => drop(x)} className="-mr-2 size-9 rounded-full text-lg text-muted hover:bg-surface-2 hover:text-fg">×</button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </Panel>
  );
}
function AddForm({ today }: { today: number }) {
  const [what, setWhat] = useState('');
  const [amount, setAmount] = useState('');
  const n = Number(amount.replace(/[$£,]/g, ''));
  const ready = what.trim() && n > 0 && n < 1e7;
  return (
    <form className="grid grid-cols-[6rem_minmax(0,1fr)_auto] items-end gap-2 text-left" onSubmit={(e) => { e.preventDefault(); if (!ready) return; addSpent({ what: what.trim(), amount: Math.round(n * 100) / 100, day: today }); setWhat(''); setAmount(''); }}>
      <TextField label="How much" inputMode="decimal" value={amount} placeholder={by('$5', '£5')} onChange={(e) => setAmount(e.target.value)} />
      <TextField label="What on" value={what} maxLength={80} placeholder="Snacks" onChange={(e) => setWhat(e.target.value)} />
      <Button type="submit" variant="primary" className="h-11!" disabled={!ready}>Add</Button>
    </form>
  );
}
function LimitRow({ limit, every }: { limit: Limit | undefined; every: 'week' | 'month' }) {
  if (!limit) return <p className="text-center"><Button size="sm" variant="ghost" onClick={() => limits.set([{ amount: every === 'week' ? 50 : 200, every }])}>Set a limit</Button></p>;
  return (
    <Panel title="Limit">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
        <NumberField label="Limit" prefix={by('$', '£')} min={1} max={1e7} value={limit.amount} onChange={(amount) => limits.set([{ ...limit, amount }])} />
        <Segmented size="sm" label="Every" value={limit.every} onChange={(e) => limits.set([{ ...limit, every: e }])} options={[{ value: 'week', label: 'A week' }, { value: 'month', label: 'A month' }]} />
        <Button size="sm" variant="ghost" onClick={() => limits.set([])}>Remove</Button>
      </div>
    </Panel>
  );
}
