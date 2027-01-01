import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useAsk, useEnter } from '@/core/ask';
import { geocode, exactPlace } from '@/core/live/places';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE } from '@/core/region';
import { AnswerLayout, Waiting } from '@/core/ui/Answer';
import { NumberField } from '@/core/ui/fields';
import { SPRING } from '@/core/ui/motion';
import { Button, Chip, Panel, Segmented, Toggle, cx } from '@/core/ui/primitives';
import { fetchShare, price } from '@/topics/stocks/logic/stocks';
import { homeCity } from '@/topics/weather/logic/weather';
import { localTime, nextDate } from '../logic/check';
import type { Alert, Watch } from '../logic/check';
import { MOST, mine, refresh, save, support } from '../logic/device';
import type { AlertQuery, Wanted } from '../logic/read';

const IDEAS = ['tell me when Apple hits $400', 'tell me when bitcoin drops 5%', 'tell me when the Lakers game starts', "tell me if it'll rain tomorrow", 'tell me when it drops below freezing'];
const deg = (c: number, f: boolean) => `${Math.round(f ? c * 1.8 + 32 : c)}°`;
/** "Apple reaches $400", to go after "Tell me when". */
export function describe(w: Watch): { icon: string; what: string; when: string } {
  if (w.kind === 'price') return { icon: w.way === 'above' ? '📈' : '📉', what: `${w.name} ${w.way === 'above' ? 'reaches' : 'drops to'} ${price(w.at, 'USD', LOCALE)}`, when: 'Once' };
  if (w.kind === 'move') return { icon: '⚡', what: `${w.name} ${w.way === 'up' ? 'rises' : w.way === 'down' ? 'falls' : 'moves'} ${w.by}% in a day`, when: 'Once' };
  if (w.kind === 'game') return { icon: '🏟️', what: w.when === 'start' ? `${w.name} are about to play` : `${w.name} finish a game`, when: w.every ? 'Every game' : 'Next game' };
  const what = { rain: 'rain is likely', snow: 'snow is likely', hot: `it gets up to ${deg(w.at ?? 0, w.f)}`, cold: `it gets down to ${deg(w.at ?? 0, w.f)}` }[w.what];
  return { icon: { rain: '🌧️', snow: '🌨️', hot: '🔥', cold: '🥶' }[w.what], what: `${what} in ${w.place}`, when: w.date ? new Date(`${w.date}T12:00`).toLocaleDateString(LOCALE, { weekday: 'long', month: 'short', day: 'numeric' }) : 'Every morning it is' };
}

export function AlertsScene({ problem }: { problem: AlertQuery }) {
  const all = mine.use();
  useEffect(() => void refresh(), []);
  return (
    <AnswerLayout>
      {problem.kind === 'new' ? <New key={JSON.stringify(problem.wanted)} wanted={problem.wanted} /> : problem.kind === 'part' ? <Part text={problem.text} /> : !all.length && <Empty />}
      {all.length > 0 && <List all={all} />}
      {problem.kind === 'list' && <Ideas />}
      <p className="text-center text-xs text-balance text-muted">Asyou checks about every 10 minutes, sometimes a little longer, so don't count on one to the minute. To do that it keeps what you've asked for and how to reach this device, and nothing about who you are.</p>
    </AnswerLayout>
  );
}
function Empty() {
  return (
    <div className="py-3 text-center">
      <p aria-hidden className="text-5xl">🔔</p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Tell me when…</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-balance text-muted">Ask for a price, a game or the weather, and you'll get a notification when it happens, even with Asyou closed.</p>
    </div>
  );
}
function Part({ text }: { text: string }) {
  return (
    <>
      <div className="py-3 text-center">
        <h2 className="text-2xl font-semibold tracking-tight">Tell you when what?</h2>
        {text && <p className="mt-2 text-sm text-balance text-muted">I can watch prices, games and the weather, but I can't make out “{text}” yet.</p>}
      </div>
      <Ideas />
    </>
  );
}
function Ideas() {
  const ask = useAsk();
  return <div className="trickle flex flex-wrap justify-center gap-2">{IDEAS.map((q) => <Chip key={q} onClick={() => ask(q)}>{q}</Chip>)}</div>;
}

/** Looks up whatever's missing, then offers to turn it on. */
function New({ wanted }: { wanted: Wanted }) {
  const symbol = 'symbol' in wanted ? wanted.symbol : null;
  const market = wanted.kind === 'price' || wanted.kind === 'move';
  const quote = useRemote(market ? `share:${symbol ?? wanted.name}:1D` : null, (s) => fetchShare(symbol ? { symbol } : { text: (wanted as { name: string }).name }, '1D', s));
  const city = wanted.kind === 'sky' ? (wanted.place ? (exactPlace(wanted.place)?.name ?? wanted.place) : homeCity()) : null;
  const spot = useRemote(city && `place:${city.toLowerCase()}`, (s) => geocode(city!, s));
  if (market) {
    if (!quote.data || quote.stale) return <Waiting remote={quote} what={`the price of ${wanted.name}`} />;
    const q = quote.data;
    const name = symbol ? wanted.name : q.name;
    if (wanted.kind === 'move') return <Offer start={{ kind: 'move', symbol: q.symbol, name, way: wanted.way, by: wanted.by }} now={`It's ${price(q.price, q.currency, LOCALE)} now${q.before ? `, ${q.price >= q.before ? 'up' : 'down'} ${Math.abs((q.price / q.before - 1) * 100).toFixed(1)}% today` : ''}.`} />;
    return <Offer start={{ kind: 'price', symbol: q.symbol, name, way: wanted.way ?? (q.price < wanted.at ? 'above' : 'below'), at: wanted.at }} price={q.price} now={`It's ${price(q.price, q.currency, LOCALE)} now.`} />;
  }
  if (wanted.kind === 'game') return <Offer start={{ ...wanted }} now={wanted.when === 'start' ? 'You’ll hear a few minutes before it starts.' : 'You’ll get the final score soon after it ends.'} />;
  if (!spot.data || spot.stale) return <Waiting remote={spot} what={`where ${city} is`} />;
  const at = spot.data;
  const date = wanted.tomorrow ? nextDate(localTime(at.zone, Date.now()).date) : null;
  return <Offer start={{ kind: 'sky', place: at.name, lat: Number(at.latitude.toFixed(2)), lon: Number(at.longitude.toFixed(2)), zone: at.zone, what: wanted.what, at: wanted.at, f: wanted.f, date }} now={`${date ? "I'll look this evening, and only tell you if it is." : "I'll look at the forecast each morning, and only tell you on the days it is."}${wanted.place ? '' : ` Going by your time zone, so add a place if you're not near ${at.name}.`}`} />;
}

function Offer({ start, now, price: today }: { start: Watch; now: string; price?: number }) {
  const ask = useAsk();
  const all = mine.use();
  const [w, setW] = useState(start);
  const [state, setState] = useState<'ready' | 'busy' | 'on'>('ready');
  const [wrong, setWrong] = useState<string | null>(null);
  const can = support();
  const d = describe(w);
  const already = w.kind === 'price' && today !== undefined && (w.way === 'above' ? today >= w.at : today <= w.at);
  const full = all.filter((a) => !a.over).length >= MOST;
  const go = async () => {
    if (state !== 'ready' || can !== 'ok' || full) return;
    setState('busy');
    setWrong(null);
    try {
      // Ones that have been and gone make room
      await save([{ id: crypto.randomUUID(), watch: w, made: Date.now() }, ...all.filter((a) => !a.over), ...all.filter((a) => a.over)].slice(0, MOST));
      setState('on');
    } catch (e) {
      setWrong(e instanceof Error ? e.message : 'That didn’t work. Try again.');
      setState('ready');
    }
  };
  useEnter(() => void go());
  return (
    <Panel className="py-7! text-center">
      <motion.p aria-hidden className="text-5xl" animate={state === 'on' ? { rotate: [0, -18, 15, -10, 6, 0] } : {}} transition={{ duration: 0.7 }}>{state === 'on' ? '🔔' : d.icon}</motion.p>
      <h2 className="mx-auto mt-3 max-w-lg text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{state === 'on' ? "I'll tell you when" : 'Tell me when'} {d.what}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-balance text-muted">{now}</p>
      {state !== 'on' && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {w.kind === 'price' && <><Segmented size="sm" label="Which way" value={w.way} onChange={(way) => setW({ ...w, way })} options={[{ value: 'above', label: 'Goes up to' }, { value: 'below', label: 'Drops to' }]} /><NumberField label="Price" prefix="$" min={0.000001} value={w.at} onChange={(at) => at > 0 && setW({ ...w, at })} /></>}
          {w.kind === 'move' && <><Segmented size="sm" label="Which way" value={w.way} onChange={(way) => setW({ ...w, way })} options={[{ value: 'up', label: 'Up' }, { value: 'down', label: 'Down' }, { value: 'either', label: 'Either way' }]} /><NumberField label="Percent" suffix="%" min={0.1} max={100} value={w.by} onChange={(by) => by > 0 && setW({ ...w, by })} /></>}
          {w.kind === 'game' && <><Segmented size="sm" label="When" value={w.when} onChange={(when) => setW({ ...w, when })} options={[{ value: 'start', label: 'Before it starts' }, { value: 'end', label: 'The final score' }]} /><Toggle checked={w.every} onChange={(every) => setW({ ...w, every })} label="Every game" /></>}
        </div>
      )}
      {already && state !== 'on' && <p className="mt-4 text-sm text-warn">It's already there, so this would go off right away.</p>}
      {can === 'ok' ? (
        <div className="mt-6 flex justify-center gap-2">
          {state === 'on' ? <Button onClick={() => ask('my alerts')}>See my alerts</Button> : <Button variant="primary" className="h-12! px-6! text-base!" disabled={state === 'busy' || full} onClick={() => void go()}>{state === 'busy' ? 'Turning it on…' : 'Turn on this alert'}</Button>}
        </div>
      ) : <Cannot why={can} />}
      {full && <p className="mt-3 text-sm text-warn">You have {MOST} alerts on, which is the most. Remove one first.</p>}
      {wrong && <p role="alert" className="mx-auto mt-3 max-w-sm text-sm text-balance text-warn">{wrong}</p>}
    </Panel>
  );
}
function Cannot({ why }: { why: 'install' | 'blocked' | 'no' }) {
  return (
    <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-line bg-surface-2/60 px-4 py-3.5 text-left text-sm">
      {why === 'install' ? <><p className="font-medium">On an iPhone or iPad, put Asyou on your home screen first</p><p className="mt-1 text-muted">Apple only lets apps there send notifications. In Safari, tap Share, then Add to Home Screen. Open Asyou from there and ask again.</p></> : why === 'blocked' ? <><p className="font-medium">Notifications are blocked for Asyou</p><p className="mt-1 text-muted">Allow them for this site in your browser's settings, then reload the page.</p></> : <p className="text-muted">This browser can't get notifications. Try Asyou on your phone, or in another browser.</p>}
    </div>
  );
}

function List({ all }: { all: Alert[] }) {
  const ask = useAsk();
  const [busy, setBusy] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const drop = async (id: string) => {
    setBusy(id);
    setWrong(null);
    await save(all.filter((a) => a.id !== id)).catch((e: unknown) => setWrong(e instanceof Error ? e.message : 'That didn’t work.'));
    setBusy(null);
  };
  const order = [...all].sort((a, b) => Number(!!a.over) - Number(!!b.over) || b.made - a.made);
  return (
    <Panel title="Your alerts">
      <ul className="divide-y divide-line">
        <AnimatePresence initial={false}>
          {order.map((a) => {
            const d = describe(a.watch);
            return (
              <motion.li key={a.id} layout exit={{ opacity: 0, x: 40 }} transition={SPRING} className="flex items-center gap-3 py-3">
                <span aria-hidden className={cx('text-2xl', a.over && 'opacity-50 grayscale')}>{d.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block font-medium', a.over && 'text-muted')}>{d.what[0].toUpperCase() + d.what.slice(1)}</span>
                  <span className="block text-sm text-muted">{a.last ? `${new Date(a.last.at).toLocaleString(LOCALE, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}: ${a.last.text}` : a.over ? "It didn't happen" : d.when}</span>
                </span>
                <Button size="sm" variant="ghost" aria-label={`Remove: ${d.what}`} disabled={busy !== null} onClick={() => void drop(a.id)}>{busy === a.id ? '…' : 'Remove'}</Button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {wrong && <p role="alert" className="mt-2 text-sm text-warn">{wrong}</p>}
      <div className="mt-3"><Button size="sm" onClick={() => ask('tell me when ')}>Add another</Button></div>
    </Panel>
  );
}
