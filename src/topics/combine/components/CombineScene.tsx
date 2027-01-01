import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { hereZone } from '@/core/live/places';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE } from '@/core/region';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { NumberField, Slider } from '@/core/ui/fields';
import { Button, Panel, Segmented } from '@/core/ui/primitives';
import { SeriesChart } from '@/core/viz/SeriesChart';
import { exchange, fetchRates, money as inMoney } from '@/topics/currency/logic/currency';
import { fetchTeam } from '@/topics/sports/logic/sports';
import { fetchShare, price } from '@/topics/stocks/logic/stocks';
import { grow } from '../logic/combine';
import type { Asset, CombineQuery } from '../logic/combine';

type Of<K extends CombineQuery['kind']> = Extract<CombineQuery, { kind: K }>;
/** Cents only when there are some. */
const usd = (v: number) => price(Math.round(v * 100) / 100, 'USD', LOCALE).replace(/\.00$/, '');
const plain = (v: number, most = 2) => v.toLocaleString(LOCALE, { maximumFractionDigits: most });
const plural = (v: number, w: string, most = 1) => `${plain(v, most)} ${w}${Number(v.toFixed(most)) === 1 ? '' : 's'}`;

export function CombineScene({ problem: p }: { problem: CombineQuery }) {
  if (p.kind === 'invest') return <Invest p={p} />;
  if (p.kind === 'afford' || p.kind === 'worth') return <Trade p={p} />;
  if (p.kind === 'hours') return <Hours key={p.thing ?? ''} p={p} />;
  if (p.kind === 'save') return <Save key={p.thing ?? ''} p={p} />;
  return <GameTime p={p} />;
}
const askFor = (a: Asset) => (a.symbol ? { symbol: a.symbol } : { text: a.name });
const keyOf = (a: Asset) => a.symbol ?? a.name;

function Invest({ p }: { p: Of<'invest'> }) {
  const ask = useAsk();
  const past = useRemote(`share:${keyOf(p.asset)}:MAX`, (s) => fetchShare(askFor(p.asset), 'MAX', s));
  const d = past.stale ? undefined : past.data;
  if (!d) return <AnswerLayout><Waiting remote={past} what={`what ${p.asset.name} used to cost`} /></AnswerLayout>;
  const name = p.asset.symbol ? p.asset.name : d.name;
  const g = grow(d.points, p.amount, p.monthly, p.year, p.month);
  if (!g) return <AnswerLayout><Panel className="text-center"><p className="font-medium">There isn't enough history for {name} to work that out.</p></Panel></AnswerLayout>;
  const up = g.now - g.put;
  const years = (Date.now() / 1000 - g.from) / 31_557_600;
  const start = new Date(g.from * 1000).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const month = (t: number, o: Intl.DateTimeFormatOptions = { month: 'short', year: 'numeric' }) => new Date(t * 1000).toLocaleDateString(LOCALE, { ...o, timeZone: 'UTC' });
  const n = g.points.length;
  const again = (amount: number, year: number) => ask(`$${amount}${p.monthly ? ' a month' : ''} in ${p.asset.name}${p.asset.symbol ? '' : ' stock'} ${p.monthly ? 'since' : 'in'} ${year}`);
  const ys = [...new Set([2000, 2005, 2010, 2015, 2018, 2020, 2022, 2024, p.year])].filter((y) => Date.UTC(y, 1, 1) / 1000 >= d.points[0][0] && y < new Date().getFullYear()).sort();
  return (
    <AnswerLayout side={
      <Panel title="Try something else">
        <div className="space-y-4">
          <NumberField label={p.monthly ? 'Put in each month' : 'Put in'} prefix="$" min={1} max={1e9} value={p.amount} onChange={(v) => v > 0 && again(v, p.year)} />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Starting in">{ys.map((y) => <Button key={y} size="sm" variant={y === p.year ? 'soft' : 'secondary'} aria-pressed={y === p.year} onClick={() => again(p.amount, y)}>{y}</Button>)}</div>
          <Segmented size="sm" label="How often" value={p.monthly ? 'month' : 'once'} onChange={(v) => ask(`$${p.amount}${v === 'month' ? ' a month' : ''} in ${p.asset.name}${p.asset.symbol ? '' : ' stock'} ${v === 'month' ? 'since' : 'in'} ${p.year}`)} options={[{ value: 'once', label: 'Once' }, { value: 'month', label: 'Every month' }]} />
        </div>
      </Panel>
    }>
      <Headline label={p.monthly ? `${usd(p.amount)} a month in ${name} since ${start}` : `${usd(p.amount)} in ${name} at the start of ${start}`} value={usd(g.now)} note={<><span className={up >= 0 ? 'text-good' : 'text-bad'}>{up >= 0 ? '▲' : '▼'} {usd(Math.abs(up))} ({plain((Math.abs(up) / g.put) * 100, 0)}%)</span> {up >= 0 ? 'more' : 'less'} than you'd have put in</>} />
      {g.late && <p className="text-center text-sm text-warn">The prices only go back to {start}, so that's where this starts.</p>}
      <Panel title="What it would have been worth">
        <SeriesChart title={`${usd(p.amount)} in ${name}`} zero values={g.points.map((x) => x[1])} format={usd} scale={(v) => v.toLocaleString(LOCALE, { notation: v >= 10_000 ? 'compact' : 'standard', maximumSignificantDigits: 3 })} name={(i) => (i === n - 1 ? 'Now' : month(g.points[i][0]))} marks={[0.06, 0.35, 0.65, 0.95].map((f) => Math.round(f * (n - 1))).filter((x, i, a) => a.indexOf(x) === i).map((at) => ({ at, text: month(g.points[at][0], years > 2.5 ? { year: 'numeric' } : { month: 'short' }) }))} />
      </Panel>
      <Facts items={[{ label: 'Put in', value: usd(g.put) }, { label: 'For every $1', value: usd(g.now / g.put) }, ...(!p.monthly && years > 1 ? [{ label: 'A year, on average', value: `${plain(((g.now / g.put) ** (1 / years) - 1) * 100, 1)}%` }] : []), { label: `${p.asset.coin ? 'One' : 'A share'} now`, value: price(d.price, d.currency, LOCALE) }]} />
      <p className="text-center text-xs text-balance text-muted">From Yahoo Finance's monthly prices, allowing for share splits but not dividends or fees. What happened before says nothing about what happens next.</p>
    </AnswerLayout>
  );
}

function Trade({ p }: { p: Of<'afford'> | Of<'worth'> }) {
  const ask = useAsk();
  const quote = useRemote(`share:${keyOf(p.asset)}:1D`, (s) => fetchShare(askFor(p.asset), '1D', s));
  const d = quote.stale ? undefined : quote.data;
  const other = p.kind === 'worth' ? p.to : 'USD';
  const rates = useRemote(other !== 'USD' || (d && d.currency !== 'USD') ? 'rates' : null, fetchRates, 0);
  if (!d) return <AnswerLayout><Waiting remote={quote} what={`the price of ${p.asset.name}`} /></AnswerLayout>;
  const each = d.currency === other ? d.price : rates.data ? exchange(d.price, d.currency === 'GBp' ? 'GBP' : d.currency, other, rates.data) : null;
  if (each === null) return <AnswerLayout><Waiting remote={rates} what="today's exchange rate" /></AnswerLayout>;
  const one = d.currency === 'GBp' ? each / 100 : each;
  const name = p.asset.symbol ? p.asset.name : d.name;
  const what = p.asset.coin ? name : `${name} ${p.kind === 'worth' && p.count === 1 ? 'share' : 'shares'}`;
  if (p.kind === 'worth')
    return (
      <AnswerLayout>
        <Headline label={`${plain(p.count, 8)} ${what}`} value={inMoney(one * p.count, p.to)} note={`${inMoney(one, p.to)} each, or ${price(d.price, d.currency, LOCALE)}`} />
        <Source rates />
      </AnswerLayout>
    );
  const whole = Math.floor(p.amount / one + 1e-9);
  return (
    <AnswerLayout>
      <Headline label={`${usd(p.amount)} buys`} value={p.asset.coin ? `${plain(p.amount / one, 6)} ${name}` : plural(p.amount / one, 'share', 3)} note={p.asset.coin ? `At ${usd(one)} each` : `of ${name} at ${usd(one)} each. ${whole ? `That's ${plural(whole, 'whole share', 0)}, with ${usd(p.amount - whole * one)} left over.` : 'Not quite a whole one.'}`} />
      <Panel><Slider label="Spend" min={10} max={Math.max(1000, Math.ceil((p.amount * 2) / 100) * 100)} step={10} value={p.amount} onChange={(v) => ask(`how many ${p.asset.name}${p.asset.coin ? '' : ' shares'} can I buy with $${v}`)} show={usd(p.amount)} /></Panel>
      <Source />
    </AnswerLayout>
  );
}
const Source = ({ rates }: { rates?: boolean }) => <p className="text-center text-xs text-muted">Prices from Yahoo Finance, up to 15 minutes behind{rates && '. Exchange rates from the European Central Bank'}.</p>;

/** What something costs, which can always be typed over. */
function Cost({ thing, value, set, usual }: { thing: string | null; value: number | null; set: (v: number) => void; usual: boolean }) {
  return (
    <div>
      <p aria-hidden className="mb-2 text-sm text-muted">{thing ? 'What it costs' : 'The amount'}</p>
      <NumberField label={thing ? `What ${/^[A-Z]|s$/.test(thing) ? '' : 'the '}${thing} costs` : 'To make'} prefix="$" min={0.01} max={1e9} value={value ?? 0} onChange={(v) => v > 0 && set(v)} />
      {thing && <p className="mt-1.5 text-xs text-muted">{usual ? 'About what they cost new. Change it to the price you’ve seen.' : value === null ? 'Put in the price you’ve seen.' : ''}</p>}
    </div>
  );
}
const TAX = 12;
function Hours({ p }: { p: Of<'hours'> }) {
  const [typed, setTyped] = useState<number | null>(null);
  const [rate, setRate] = useState<number | null>(null);
  const [tax, setTax] = useState(0);
  const cost = typed ?? p.cost;
  const pay = (rate ?? p.rate) * (1 - tax / 100);
  const hours = cost === null ? null : cost / pay;
  return (
    <AnswerLayout>
      <Headline label={`${p.thing ? `To buy ${/s$/.test(p.thing) ? '' : /^[aeiou]/i.test(p.thing) ? 'an ' : 'a '}${nice(p.thing)}` : `To make ${usd(cost ?? 0)}`} at ${usd(rate ?? p.rate)} an hour`} value={hours === null ? '?' : hoursText(hours)} note={hours === null ? 'What does it cost?' : `${plural(hours / 8, 'full day')} of 8 hours${hours > 40 ? `, or ${plural(hours / 40, 'week')} of full-time work` : ''}`} />
      <Panel>
        <div className="grid gap-5 sm:grid-cols-2">
          <Cost thing={p.thing && nice(p.thing)} value={cost} set={setTyped} usual={typed === null && p.cost !== null} />
          <Slider label="An hour" min={5} max={Math.max(60, p.rate * 1.5)} step={0.25} value={rate ?? p.rate} onChange={setRate} show={usd(rate ?? p.rate)} />
          <Slider label="Taken off for tax" min={0} max={40} value={tax} onChange={setTax} show={tax ? `${tax}%` : 'Nothing'} />
        </div>
        {!tax && <p className="mt-4 text-xs text-muted">Before tax. <button type="button" className="underline underline-offset-2 hover:text-fg" onClick={() => setTax(TAX)}>Take off about {TAX}%</button></p>}
      </Panel>
    </AnswerLayout>
  );
}
const nice = (s: string) => s.replace(/\bps(\d)\b/i, 'PS$1').replace(/\bxbox\b/i, 'Xbox').replace(/\bip(ad|hone)\b/i, (_, r: string) => `iP${r}`).replace(/\bairpods\b/i, 'AirPods').replace(/\bmacbook\b/i, 'MacBook').replace(/\b(nintendo|switch|playstation|apple|jordans)\b/gi, (w) => w[0].toUpperCase() + w.slice(1)).replace(/\b(pro|air)\b/g, (w) => w[0].toUpperCase() + w.slice(1));
function hoursText(h: number) {
  const [whole, mins] = [Math.floor(h + 1 / 120), Math.round((h - Math.floor(h + 1 / 120)) * 60)];
  return whole >= 100 ? `${plain(h, 0)} hours` : `${whole ? `${whole} hr ` : ''}${mins > 0 || !whole ? `${Math.max(mins, 1)} min` : ''}`.trim();
}

const DAYS = { day: 1, week: 7, month: 30.4375 };
function Save({ p }: { p: Of<'save'> }) {
  const [typed, setTyped] = useState<number | null>(null);
  const [put, setPut] = useState<number | null>(null);
  const goal = typed ?? p.goal;
  const amount = put ?? p.amount;
  const times = goal === null ? null : Math.ceil(goal / amount - 1e-9);
  const done = times === null ? null : new Date(Date.now() + times * DAYS[p.every] * 86_400_000);
  return (
    <AnswerLayout>
      <Headline label={`Saving ${usd(amount)} a ${p.every} for ${p.thing ? nice(p.thing) : usd(goal ?? 0)}`} value={times === null ? '?' : plural(times, p.every, 0)} note={times === null || !done ? 'What does it cost?' : done.getFullYear() > 2200 ? 'That’s a very long time.' : `You'd have it by ${done.toLocaleDateString(LOCALE, { month: 'long', day: 'numeric', year: 'numeric' })}`} />
      <Panel>
        <div className="grid gap-5 sm:grid-cols-2">
          <Cost thing={p.thing && nice(p.thing)} value={goal} set={setTyped} usual={typed === null && p.goal !== null} />
          <Slider label={`Each ${p.every}`} min={1} max={Math.max(100, p.amount * 4)} value={amount} onChange={setPut} show={usd(amount)} />
        </div>
      </Panel>
      {goal !== null && <Facts items={[1.5, 2, 3].map((k) => ({ label: `With ${usd(amount * k)} a ${p.every}`, value: plural(Math.ceil(goal / (amount * k)), p.every, 0) }))} />}
    </AnswerLayout>
  );
}

function GameTime({ p }: { p: Of<'gametime'> }) {
  const ask = useAsk();
  const games = useRemote(`team:${p.team.id}`, (s) => fetchTeam(p.team, s));
  const d = games.stale ? undefined : games.data;
  if (!d) return <AnswerLayout><Waiting remote={games} what={`when ${p.team.name} play`} /></AnswerLayout>;
  const g = d.now ?? d.next;
  if (!g?.at) return <AnswerLayout><Panel className="text-center"><p className="font-medium">{p.team.name} don't have a next game listed yet. New ones usually show up within a day.</p></Panel></AnswerLayout>;
  const at = new Date(g.at);
  const show = (zone: string, o: Intl.DateTimeFormatOptions) => at.toLocaleString(LOCALE, { ...o, timeZone: zone });
  const full: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };
  return (
    <AnswerLayout>
      <Headline label={`${g.away.name} at ${g.home.name}, in ${p.place.name}`} value={show(p.place.zone, { hour: 'numeric', minute: '2-digit' })} note={show(p.place.zone, full)} />
      <Facts items={[{ label: 'Where you are', value: `${show(hereZone(), { hour: 'numeric', minute: '2-digit' })}, ${show(hereZone(), { weekday: 'short' })}` }, ...(g.venue ? [{ label: 'At', value: g.venue }] : []), { label: 'In', value: g.league }]} />
      <div className="flex justify-center"><Button onClick={() => ask(`tell me when the ${p.team.name} game starts`)}>Tell me when it starts</Button></div>
    </AnswerLayout>
  );
}
