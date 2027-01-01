import { useState } from 'react';
import type { ReactNode } from 'react';
import { useAsk } from '@/core/ask';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE, say, uk } from '@/core/region';
import { AnswerLayout, Waiting } from '@/core/ui/Answer';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { LinesChart } from '@/core/viz/LinesChart';
import { short } from '@/topics/countries/logic/countries';
import { flagOf } from '@/topics/countries/logic/data';
import { KINDS, elementQuestion } from '@/topics/elements/logic/elements';
import { fetchShare, price } from '@/topics/stocks/logic/stocks';
import type { Range } from '@/topics/stocks/logic/stocks';
import { describe, fetchWeather } from '@/topics/weather/logic/weather';
import { together } from '../logic/compare';
import type { CompareQuery } from '../logic/compare';

type Of<K extends CompareQuery['kind']> = Extract<CompareQuery, { kind: K }>;
const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)'];
/** `n` is for a bar; without one it's only words. */
interface Cell { text: ReactNode; n?: number | null }
interface Row { label: string; cells: Cell[] }
const n0 = (v: number) => v.toLocaleString(LOCALE, { maximumFractionDigits: 0 });
const n1 = (v: number) => v.toLocaleString(LOCALE, { maximumSignificantDigits: 3 });
const times = (a: number, b: number) => (b ? n1(a / b) : '');

export function CompareScene({ problem: p }: { problem: CompareQuery }) {
  const names = p.items.map((i) => i.name);
  const key = `${p.kind} ${names.join()}`;
  if (p.kind === 'market') return <Market key={key} p={p} />;
  if (p.kind === 'weather') return <Sky key={key} p={p} />;
  if (p.kind === 'states') return <States p={p} />;
  if (p.kind === 'countries') return <Countries p={p} />;
  if (p.kind === 'elements') return <Elements p={p} />;
  return <Planets p={p} />;
}

function Heads({ items }: { items: { name: string; top?: ReactNode; q?: string }[] }) {
  const ask = useAsk();
  return (
    <div className="grid gap-3 text-center" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((i, k) => {
        const inside = <>{i.top && <span className="mb-2 flex h-12 items-center justify-center text-4xl">{i.top}</span>}<span className={cx('block font-semibold tracking-tight text-balance break-words', items.length > 2 ? 'text-lg sm:text-2xl' : 'text-xl sm:text-3xl')}>{i.name}</span><span aria-hidden className="mx-auto mt-2 block h-1 w-10 rounded-full" style={{ background: COLORS[k] }} /></>;
        return i.q ? <button key={i.name} type="button" onClick={() => ask(i.q!)} className="rounded-2xl py-2 transition hover:bg-surface-2/60">{inside}</button> : <div key={i.name} className="py-2">{inside}</div>;
      })}
    </div>
  );
}
/** A row for each thing they have in common, with bars where it's a number, so the gap can be seen. */
function Rows({ rows, names }: { rows: Row[]; names: string[] }) {
  return (
    <Panel>
      <dl className="divide-y divide-line">
        {rows.map((r) => {
          const ns = r.cells.map((c) => (typeof c.n === 'number' ? Math.abs(c.n) : null));
          const top = Math.max(...ns.map((x) => x ?? 0));
          return (
            <div key={r.label} className="py-3.5 first:pt-0 last:pb-0">
              <dt className="mb-2 text-center text-sm text-muted">{r.label}</dt>
              <dd className="grid gap-3" style={{ gridTemplateColumns: `repeat(${r.cells.length}, minmax(0, 1fr))` }}>
                {r.cells.map((c, i) => (
                  <div key={i} className="min-w-0 text-center">
                    <span className="sr-only">{names[i]}: </span>
                    <span className={cx('block break-words tabular-nums', ns[i] !== null && ns[i] === top && top > 0 ? 'font-semibold' : 'font-medium text-fg/85')}>{c.text}</span>
                    {ns.some((x) => x !== null) && <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2">{ns[i] !== null && <span className="grow-x block h-full rounded-full" style={{ width: `${Math.max(1.5, (ns[i]! / (top || 1)) * 100)}%`, background: COLORS[i] }} />}</span>}
                  </div>
                ))}
              </dd>
            </div>
          );
        })}
      </dl>
    </Panel>
  );
}
const Sum = ({ children }: { children: ReactNode }) => <p className="text-center text-balance text-muted">{children}</p>;
const From = ({ children }: { children: ReactNode }) => <p className="text-center text-xs text-balance text-muted">{children}</p>;
/** "Texas is 1.64 times as big as California." */
const bigger = <T extends { name: string }>(items: T[], of: (x: T) => number, word: string) => {
  const s = [...items].sort((a, b) => of(b) - of(a));
  const [a, b] = [s[0], s.at(-1)!];
  return of(a) / of(b) < 1.02 ? `${a.name} and ${b.name} are about as ${word.replace(/^as /, '')} as each other.` : `${a.name} is ${times(of(a), of(b))} times ${word} ${b.name}.`;
};

const miles = (km2: number) => km2 / 2.589988;
const area = (km2: number) => (uk ? `${short(Math.round(km2))} km²` : `${short(Math.round(miles(km2) / 100) * 100)} sq mi`);
function States({ p: { items } }: { p: Of<'states'> }) {
  const density = (x: (typeof items)[number]) => x.people / x.miles;
  return (
    <AnswerLayout>
      <Heads items={items.map((x) => ({ name: x.name }))} />
      <Sum>{bigger(items, (x) => x.miles, 'as big as')} {bigger(items, (x) => x.people, 'as many people as').replace(/ is (\S+) times as many/, ' has $1 times as many')}</Sum>
      <Rows names={items.map((x) => x.name)} rows={[
        { label: 'People (2020 census)', cells: items.map((x) => ({ text: n0(x.people), n: x.people })) },
        { label: 'Size, water included', cells: items.map((x) => ({ text: uk ? `${n0(x.miles * 2.589988)} km²` : `${n0(x.miles)} sq mi`, n: x.miles })) },
        { label: uk ? 'People per km²' : 'People per square mile', cells: items.map((x) => ({ text: n1(uk ? density(x) / 2.589988 : density(x)), n: density(x) })) },
        { label: 'Capital', cells: items.map((x) => ({ text: x.capital })) },
        { label: 'Joined the US', cells: items.map((x) => ({ text: x.joined })) },
      ]} />
      <From>From the US Census Bureau</From>
    </AnswerLayout>
  );
}
function Countries({ p: { items } }: { p: Of<'countries'> }) {
  return (
    <AnswerLayout>
      <Heads items={items.map((x) => ({ name: x.name, q: `country ${x.name}`, top: <img src={flagOf(x)} alt="" className="h-12 rounded-md shadow ring-1 ring-line" /> }))} />
      <Sum>{bigger(items, (x) => x.area, 'as big as')} {bigger(items, (x) => x.people, 'as many people as').replace(/ is (\S+) times as many/, ' has $1 times as many')}</Sum>
      <Rows names={items.map((x) => x.name)} rows={[
        { label: 'People', cells: items.map((x) => ({ text: short(x.people), n: x.people })) },
        { label: 'Size', cells: items.map((x) => ({ text: area(x.area), n: x.area })) },
        { label: uk ? 'People per km²' : 'People per square mile', cells: items.map((x) => ({ text: n1(x.people / (uk ? x.area : miles(x.area))), n: x.people / x.area })) },
        { label: 'Capital', cells: items.map((x) => ({ text: x.capital })) },
        { label: 'Money', cells: items.map((x) => ({ text: x.money })) },
        { label: 'Languages', cells: items.map((x) => ({ text: x.languages })) },
        { label: 'Continent', cells: items.map((x) => ({ text: x.continent })) },
      ]} />
      <From>2024 figures, rounded</From>
    </AnswerLayout>
  );
}
const STATE = { g: 'Gas', l: 'Liquid', s: 'Solid', '?': 'Not known' };
function Elements({ p: { items } }: { p: Of<'elements'> }) {
  const mass = (m: string) => Number(m.replace(/[()[\]]/g, ''));
  return (
    <AnswerLayout>
      <Heads items={items.map((x) => ({ name: say(x.name), q: elementQuestion(x), top: <b className="font-semibold">{x.symbol}</b> }))} />
      <Sum>{bigger(items.map((x) => ({ ...x, name: `An atom of ${say(x.name).toLowerCase()}` })), (x) => mass(x.mass), 'as heavy as').replace(/ as an atom/i, ' as an atom').replace(/as heavy as An/, 'as heavy as an')}</Sum>
      <Rows names={items.map((x) => say(x.name))} rows={[
        { label: 'Atomic number (protons)', cells: items.map((x) => ({ text: x.number, n: x.number })) },
        { label: 'Atomic mass', cells: items.map((x) => ({ text: x.mass, n: mass(x.mass) })) },
        { label: 'Kind', cells: items.map((x) => ({ text: say(KINDS[x.kind]) })) },
        { label: 'At room temperature', cells: items.map((x) => ({ text: STATE[x.state] })) },
        { label: 'Group and period', cells: items.map((x) => ({ text: `${x.group ?? '–'}, ${x.period}` })) },
        { label: 'Electrons in each shell', cells: items.map((x) => ({ text: x.shells.join(', ') })) },
      ]} />
    </AnswerLayout>
  );
}
function Planets({ p: { items } }: { p: Of<'planets'> }) {
  const top = Math.max(...items.map((x) => x.across));
  const long = (v: number) => (uk ? `${n0(v)} km` : `${n0(v / 1.609344)} miles`);
  const turn = (h: number) => (h < 72 ? `${n1(h)} hours` : `${n0(h / 24)} days`);
  return (
    <AnswerLayout>
      <div className="grid items-center gap-3" aria-hidden style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>{items.map((x, i) => <span key={x.name} className="mx-auto block aspect-square rounded-full" style={{ width: `${Math.max(4, (x.across / top) * 85)}%`, maxWidth: (x.across / top) * 190, background: `radial-gradient(circle at 35% 30%, color-mix(in oklab, ${COLORS[i]} 60%, white), ${COLORS[i]} 45%, color-mix(in oklab, ${COLORS[i]} 45%, black))` }} />)}</div>
      <Heads items={items.map((x) => ({ name: x.name }))} />
      <Sum>{bigger(items, (x) => x.across, 'as wide as')} If you weigh 100 pounds on Earth, you'd weigh {items.filter((x) => x.name !== 'Earth').map((x) => `${n0((x.gravity / 9.8) * 100)} on ${x.name}`).join(' and ')}.</Sum>
      <Rows names={items.map((x) => x.name)} rows={[
        { label: 'Width', cells: items.map((x) => ({ text: long(x.across), n: x.across })) },
        { label: 'Gravity', cells: items.map((x) => ({ text: `${x.gravity} m/s²`, n: x.gravity })) },
        { label: 'One turn', cells: items.map((x) => ({ text: turn(x.day), n: x.day })) },
        { label: 'One year', cells: items.map((x) => ({ text: x.year < 800 ? `${n0(x.year)} Earth days` : `${n1(x.year / 365.25)} Earth years`, n: x.year })) },
        { label: 'From the Sun', cells: items.map((x) => ({ text: uk ? `${short(x.far * 1e6)} km` : `${short(Math.round((x.far * 1e6) / 1.609344 / 1e5) * 1e5)} miles`, n: x.far })) },
        { label: 'Kind', cells: items.map((x) => ({ text: x.kind })) },
      ]} />
      <From>From NASA's planetary fact sheet</From>
    </AnswerLayout>
  );
}

const RANGES: { value: Range; label: string }[] = [{ value: '1M', label: '1 month' }, { value: '1Y', label: '1 year' }, { value: '5Y', label: '5 years' }, { value: 'MAX', label: 'All' }];
function Market({ p: { items } }: { p: Of<'market'> }) {
  const [range, setRange] = useState<Range>('1Y');
  const ask = useAsk();
  const load = (i: number) => (s: AbortSignal) => fetchShare({ symbol: items[i].symbol }, range, s);
  const k = (i: number) => (items[i] ? `share:${items[i].symbol}:${range}` : null);
  const all = [useRemote(k(0), load(0)), useRemote(k(1), load(1)), useRemote(k(2), load(2))].slice(0, items.length);
  const waiting = all.find((r) => !r.data || r.stale);
  const quotes = all.map((r) => r.data);
  const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${n0(Math.abs(v))}%`;
  const exact = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString(LOCALE, { maximumFractionDigits: 1 })}%`;
  const lines = waiting ? [] : together(quotes.map((q) => q!.points)).map((points, i) => ({ name: items[i].name, color: COLORS[i], points }));
  const long = range === '5Y' || range === 'MAX';
  const day = (t: number, o: Intl.DateTimeFormatOptions) => new Date(t * 1000).toLocaleDateString(LOCALE, o);
  const moved = lines.map((l) => l.points.at(-1)?.[1] ?? 0);
  const best = moved.indexOf(Math.max(...moved));
  return (
    <AnswerLayout>
      <Heads items={items.map((x) => ({ name: x.name, q: `${x.name} ${x.index ? '' : 'price'}`.trim() }))} />
      <Panel title="How much each has moved" actions={<Segmented size="sm" label="How far back" value={range} onChange={setRange} options={RANGES} />}>
        {waiting ? <Waiting remote={waiting} what="the prices" /> : <LinesChart title={`${items.map((x) => x.name).join(' and ')}, percent change`} lines={lines} format={pct} when={(t) => day(t, { month: 'short', year: 'numeric', ...(!long && { day: 'numeric' }) })} marks={(a, b) => [0.1, 0.5, 0.9].map((f) => { const at = a + f * (b - a); return { at, text: day(at, long ? { year: 'numeric' } : range === '1Y' ? { month: 'short' } : { month: 'short', day: 'numeric' }) }; })} />}
      </Panel>
      {!waiting && <>
        <Sum>{items[best].name} did best over this time. $100 in each would now be {items.map((x, i) => `${price(100 + moved[i], 'USD', LOCALE)} in ${x.name}`).join(' and ')}.</Sum>
        <Rows names={items.map((x) => x.name)} rows={[
          { label: 'Price now', cells: quotes.map((q, i) => ({ text: items[i].index ? n0(q!.price) : price(q!.price, q!.currency, LOCALE) })) },
          { label: 'Over this time', cells: moved.map((v) => ({ text: <span className={v >= 0 ? 'text-good' : 'text-bad'}>{v >= 0 ? '▲' : '▼'} {exact(v)}</span> })) },
        ]} />
      </>}
      {range === 'MAX' && lines.length > 0 && <From>Starting from when they were all being traded.</From>}
      {!items.some((x) => x.index) && <div className="flex justify-center"><Button onClick={() => ask(`if I'd put $500 in ${items[best]?.name ?? items[0].name} in 2020`)}>What if I'd bought some?</Button></div>}
      <From>Prices from Yahoo Finance. Starting from the same place shows which grew more, whatever one share costs.</From>
    </AnswerLayout>
  );
}

function Sky({ p: { items } }: { p: Of<'weather'> }) {
  const [f] = useStoredState('temp-f', !uk);
  const k = (i: number) => (items[i] ? `compare-weather:${items[i].name}` : null);
  const load = (i: number) => (s: AbortSignal) => fetchWeather({ place: items[i].name }, s);
  const all = [useRemote(k(0), load(0)), useRemote(k(1), load(1)), useRemote(k(2), load(2))].slice(0, items.length);
  const waiting = all.find((r) => !r.data || r.stale);
  if (waiting) return <AnswerLayout><Waiting remote={waiting} what="the weather" /></AnswerLayout>;
  const w = all.map((r) => r.data!);
  const t = (c: number) => `${Math.round(f ? c * 1.8 + 32 : c)}°`;
  const fast = f || uk;
  const warm = [...items.keys()].sort((a, b) => w[b].now.temp - w[a].now.temp);
  const gap = Math.round(Math.abs(w[warm[0]].now.temp - w[warm.at(-1)!].now.temp) * (f ? 1.8 : 1));
  return (
    <AnswerLayout>
      <Heads items={items.map((x, i) => ({ name: x.name, q: `weather in ${x.name}`, top: describe(w[i].now.code, w[i].now.day)[0] }))} />
      <Sum>{gap ? `${items[warm[0]].name} is ${gap}° warmer than ${items[warm.at(-1)!].name} right now.` : 'They’re the same temperature right now.'}</Sum>
      <Rows names={items.map((x) => x.name)} rows={[
        { label: 'Now', cells: w.map((x) => ({ text: <span className="text-2xl font-semibold">{t(x.now.temp)}</span> })) },
        { label: 'It is', cells: w.map((x) => ({ text: describe(x.now.code, x.now.day)[1] })) },
        { label: 'Feels like', cells: w.map((x) => ({ text: t(x.now.feels) })) },
        { label: 'Today', cells: w.map((x) => ({ text: `${t(x.days[0].max)} / ${t(x.days[0].min)}` })) },
        { label: 'Chance of rain today', cells: w.map((x) => ({ text: `${x.days[0].rain}%`, n: x.days[0].rain })) },
        { label: 'Wind', cells: w.map((x) => ({ text: `${n0(fast ? x.now.wind / 1.609344 : x.now.wind)} ${fast ? 'mph' : 'km/h'}`, n: x.now.wind })) },
        { label: 'Tomorrow', cells: w.map((x) => ({ text: `${describe(x.days[1].code)[0]} ${t(x.days[1].max)} / ${t(x.days[1].min)}` })) },
      ]} />
      <From>From Open-Meteo</From>
    </AnswerLayout>
  );
}
