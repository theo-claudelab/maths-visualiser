import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useNow } from '@/core/live/useNow';
import { useRefresh } from '@/core/live/useRefresh';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE, uk } from '@/core/region';
import { AnswerLayout, Headline, Waiting } from '@/core/ui/Answer';
import { SPRING } from '@/core/ui/motion';
import { Panel, Segmented, cx } from '@/core/ui/primitives';
import { MapView } from '@/topics/maps/components/MapView';
import { Whereabouts } from '@/topics/weather/components/Whereabouts';
import { useSpot } from '@/topics/weather/logic/spot';
import { settleSpot } from '@/topics/weather/logic/weather';
import type { Location } from '@/core/live/places';
import { fetchQuakes, fetchWarnings, fetchWorst, iconOf, inAmerica, milesTo, sizeColor, sizeWord, warnColor } from '../logic/quakes';
import type { DangerQuery, Quake, Warning } from '../logic/quakes';

export function DangerScene({ problem: p }: { problem: DangerQuery }) {
  const { spot, key } = useSpot(p.place);
  const at = useRemote(`spot:${key}`, (signal) => settleSpot(spot, signal), 300);
  const like = p.about === 'quakes' ? 'earthquakes' : 'weather warnings';
  return (
    <AnswerLayout>
      {!at.data || at.error ? <Waiting remote={at} what="the place" /> : p.about === 'quakes' ? <Quakes at={at.data} /> : <Warnings at={at.data} />}
      {!p.place && <Whereabouts like={like} />}
    </AnswerLayout>
  );
}

const ago = (at: number, now: number) => {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} day${Math.round(m / 1440) === 1 ? '' : 's'} ago`;
};
const far = (miles: number) => (uk ? `${Math.round(miles).toLocaleString(LOCALE)} miles` : `${Math.round(miles).toLocaleString(LOCALE)} mi`);

function Quakes({ at }: { at: Location }) {
  const [span, setSpan] = useState<'day' | 'week'>('day');
  const [sort, setSort] = useState<'new' | 'near' | 'big'>('new');
  const [picked, setPicked] = useState<string | null>(null);
  const q = useRemote(`quakes:${span}`, (signal) => fetchQuakes(span, signal), 0);
  useRefresh(q.retry, 2);
  const now = useNow(20_000).getTime();
  if (!q.data || q.error) return <Waiting remote={q} what="the latest earthquakes" />;
  const all = q.data.map((x) => ({ ...x, miles: milesTo(x, at) }));
  const near = [...all].sort((a, b) => a.miles - b.miles)[0];
  const list = [...all].sort((a, b) => (sort === 'near' ? a.miles - b.miles : sort === 'big' ? b.size - a.size : b.at - a.at));
  const open = all.find((x) => x.id === picked);
  // Big enough and close enough to have been felt
  const close = near && near.miles < 30 * 2 ** (near.size - 2.5);
  return (
    <>
      <Headline dim={q.stale} label={close ? `Nearest to ${at.name}` : span === 'day' ? 'In the last day' : 'Big ones in the last week'} value={close ? <>{near.size.toFixed(1)} <span className="text-[0.5em] font-medium">{far(near.miles)} away</span></> : `${all.length} earthquake${all.length === 1 ? '' : 's'}`} note={close ? `${near.place}, ${ago(near.at, now)}` : near ? `The nearest to ${at.name} was ${far(near.miles)} away` : undefined} />
      <div className="flex justify-center"><Segmented size="sm" label="How far back" value={span} onChange={(v) => (setSpan(v), setPicked(null))} options={[{ value: 'day', label: 'Last day, 2.5 and up' }, { value: 'week', label: 'Last week, 4.5 and up' }]} /></div>
      <MapView pins={[{ lat: at.latitude, lon: at.longitude, label: at.name }]} middle={open ? [open.lat, open.lon] : [at.latitude, at.longitude]} zoom={open ? 5 : near && near.miles < 1200 ? 3 : 1} height={330} picked={picked} onPick={setPicked} spots={[...all].sort((a, b) => b.size - a.size).map((x) => ({ id: x.id, lat: x.lat, lon: x.lon, r: 3 + 1.55 ** x.size, color: sizeColor(x.size), label: x.place }))} />
      <AnimatePresence mode="popLayout">{open && <motion.div key={open.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING}><One x={open} now={now} /></motion.div>}</AnimatePresence>
      <Panel title={`${list.length} in all`} actions={<Segmented size="sm" label="Order" value={sort} onChange={setSort} options={[{ value: 'new', label: 'Newest' }, { value: 'near', label: 'Nearest' }, { value: 'big', label: 'Biggest' }]} />}>
        <ul className="divide-y divide-line">
          {list.slice(0, 40).map((x) => (
            <li key={x.id}>
              <button type="button" aria-pressed={x.id === picked} onClick={() => (setPicked(x.id), window.scrollTo({ top: 120, behavior: 'smooth' }))} className="flex w-full items-center gap-3.5 py-2.5 text-left">
                <span className="grid size-11 shrink-0 place-items-center rounded-full font-semibold tabular-nums" style={{ background: `color-mix(in srgb, ${sizeColor(x.size)} 24%, transparent)`, boxShadow: `inset 0 0 0 2px ${sizeColor(x.size)}` }}>{x.size.toFixed(1)}</span>
                <span className="min-w-0 flex-1"><span className="block truncate">{x.place}</span><span className="block text-sm text-muted">{ago(x.at, now)} · {far(x.miles)} away</span></span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      <p className="text-center text-xs text-muted">From the <a href="https://earthquake.usgs.gov/" target="_blank" rel="noreferrer" className="underline hover:text-fg">US Geological Survey</a>, checked every two minutes. Smaller ones outside America may be missing.</p>
    </>
  );
}
function One({ x, now }: { x: Quake & { miles: number }; now: number }) {
  return (
    <Panel>
      <p className="font-semibold">{x.size.toFixed(1)}, {x.place}</p>
      <p className="mt-1 text-sm text-muted">{sizeWord(x.size)}. {new Date(x.at).toLocaleString(LOCALE, { weekday: 'long', hour: 'numeric', minute: '2-digit' })} your time, {ago(x.at, now)}, {uk ? `${Math.round(x.depth)} km` : `${Math.round(x.depth / 1.609344)} miles`} down.{x.felt > 0 && ` ${x.felt.toLocaleString(LOCALE)} ${x.felt === 1 ? 'person has' : 'people have'} reported feeling it.`}</p>
      {x.wave && <p className="mt-2 text-sm text-warn">It was big enough, and close enough to the sea, for a tsunami check. Look at the <a href="https://www.tsunami.gov/" target="_blank" rel="noreferrer" className="underline">official tsunami warnings</a>.</p>}
      <a href={x.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-accent hover:underline">Report feeling it, or see more</a>
    </Panel>
  );
}

function Warnings({ at }: { at: Location }) {
  const here = inAmerica(at);
  const near = useRemote(here ? `warnings:${at.latitude.toFixed(2)},${at.longitude.toFixed(2)}` : null, (signal) => fetchWarnings(at, signal), 0);
  const worst = useRemote('warnings', fetchWorst, 0);
  useRefresh(() => (near.retry(), worst.retry()), 3);
  const [picked, setPicked] = useState<string | null>(null);
  const mine = near.data ?? [];
  const areas = (worst.data ?? []).flatMap((w) => w.shapes.filter((s) => s.length > 2).map((points) => ({ id: w.id, color: warnColor(w), points })));
  const top = mine[0];
  const counts = [...(worst.data ?? []).reduce((m, w) => m.set(w.event, (m.get(w.event) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  return (
    <>
      {!here ? <Headline label={at.name} value="No warnings from here" note="These come from America's National Weather Service, so they only cover the US. Your own weather service will have them." /> : !near.data || near.error ? <Waiting remote={near} what="warnings near you" /> : (
        <Headline label={`Weather warnings for ${at.name}`} value={top ? <>{iconOf(top.event)} {top.event}</> : 'All clear'} note={top ? mine.length > 1 ? `And ${mine.length - 1} more` : top.until && `Until ${until(top.until)}` : 'Nothing in force right now'} />
      )}
      {mine.length > 0 && <ul className="space-y-3">{mine.map((w) => <Notice key={w.id} w={w} first={w === top} />)}</ul>}
      {worst.data && !worst.error ? (
        <Panel title="Across the country">
          {counts.length ? <p className="mb-3 text-sm text-muted">{counts.slice(0, 4).map(([e, n]) => `${n} ${e.toLowerCase()}${n === 1 ? '' : 's'}`).join(', ')}{counts.length > 4 && ' and others'}.</p> : <p className="mb-3 text-sm text-muted">No severe warnings anywhere in the US.</p>}
          <MapView pins={here ? [{ lat: at.latitude, lon: at.longitude, label: at.name }] : []} middle={[38.5, -96.5]} zoom={3} height={260} areas={areas} picked={picked} />
          <ul className="mt-2 divide-y divide-line">
            {(worst.data ?? []).slice(0, 12).map((w) => (
              <li key={w.id}><button type="button" aria-pressed={picked === w.id} onClick={() => setPicked(w.id)} className="flex w-full items-center gap-3 py-2.5 text-left"><span aria-hidden className="text-xl">{iconOf(w.event)}</span><span className="min-w-0 flex-1"><span className="block font-medium">{w.event}</span><span className="block truncate text-sm text-muted">{w.where}</span></span></button></li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">The map shows the ones with an exact outline. Wider ones, given county by county, are only in the list.</p>
        </Panel>
      ) : <Waiting remote={worst} what="warnings across the US" />}
      <p className="text-center text-xs text-muted">From the <a href="https://www.weather.gov/" target="_blank" rel="noreferrer" className="underline hover:text-fg">National Weather Service</a>, checked every three minutes. Don't rely on this page alone in an emergency: keep your phone's emergency alerts on.</p>
    </>
  );
}
const until = (t: number) => new Date(t).toLocaleString(LOCALE, { weekday: 'long', hour: 'numeric', minute: '2-digit' });
function Notice({ w, first }: { w: Warning; first: boolean }) {
  const [open, setOpen] = useState(first);
  return (
    <li className="overflow-hidden rounded-3xl border border-line bg-surface/80">
      <div className="h-1.5" style={{ background: warnColor(w) }} />
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-4 py-3 text-left"><span aria-hidden className="text-2xl">{iconOf(w.event)}</span><span className="min-w-0 flex-1"><span className="block font-semibold">{w.event}</span>{w.until && <span className="block text-sm text-muted">Until {until(w.until)}</span>}</span><span aria-hidden className={cx('text-muted transition-transform', open && 'rotate-90')}>›</span></button>
      <AnimatePresence initial={false}>
        {open && <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={SPRING} className="overflow-hidden"><div className="space-y-3 px-4 pb-4 text-sm whitespace-pre-line">{w.todo && <p className="font-medium">{w.todo}</p>}{w.what && <p className="text-muted">{w.what}</p>}<p className="text-xs text-muted">{w.where}</p></div></motion.div>}
      </AnimatePresence>
    </li>
  );
}
