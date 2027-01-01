import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { useRemote } from '@/core/live/useRemote';
import type { Remote } from '@/core/live/useRemote';
import { LOCALE, say } from '@/core/region';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { Elsewhere } from '@/core/ui/Elsewhere';
import { Button, Panel, Segmented } from '@/core/ui/primitives';
import { apart, fetchRoute, fetchSights, findSpot, lasts } from '../logic/maps';
import type { By, MapQuery, Sight, Spot } from '../logic/maps';
import { MapView } from './MapView';

export function MapsScene({ problem: p }: { problem: MapQuery }) {
  if (p.kind === 'route') return <RouteView from={p.from} to={p.to} by={p.by} />;
  if (p.kind === 'nearby') return <Nearby what={p.what} where={p.where} />;
  if (p.kind === 'sights' && p.text === null) return <Here what="see what's around you">{(here) => <Sights at={here} near="you" />}</Here>;
  return <PlaceView text={p.text!} sights={p.kind === 'sights'} />;
}

const miles = (m: number) => `${m.toLocaleString(LOCALE, { maximumFractionDigits: m < 10 ? 1 : 0 })} mi`;
const km = (m: number) => `${(m * 1.609344).toLocaleString(LOCALE, { maximumFractionDigits: m < 10 ? 1 : 0 })} km`;

/** Asks where you are, but only once it's tapped: browsers ask permission, and that shouldn't come out of nowhere. */
function Here({ what, children }: { what: string; children: (at: Spot) => React.ReactNode }) {
  const [at, setAt] = useState<Spot | null>(null);
  const [state, setState] = useState<'ask' | 'finding' | 'no'>('ask');
  if (at) return children(at);
  const find = () => {
    setState('finding');
    if (!navigator.geolocation) return setState('no');
    navigator.geolocation.getCurrentPosition(
      (p) => setAt({ name: 'Where you are', region: '', lat: p.coords.latitude, lon: p.coords.longitude, town: false }),
      () => setState('no'),
      { maximumAge: 300_000, timeout: 15_000 },
    );
  };
  return (
    <AnswerLayout>
      <Panel className="py-8! text-center">
        <p className="text-balance">{state === 'no' ? "Your browser didn't share your location. You can allow it in its settings, or type where you're starting from." : `Share your location to ${what}.`}</p>
        <Button variant="primary" className="mt-4" onClick={find} disabled={state === 'finding'}>{state === 'finding' ? 'Finding you…' : state === 'no' ? 'Try again' : 'Use my location'}</Button>
        <p className="mt-3 text-xs text-muted">It's used for this answer and isn't saved.</p>
      </Panel>
    </AnswerLayout>
  );
}

const useSpot = (text: string | null): Remote<Spot> => useRemote(text === null ? null : `spot:${text}`, (s) => findSpot(text!, s), 400);

function PlaceView({ text, sights }: { text: string; sights: boolean }) {
  const ask = useAsk();
  const spot = useSpot(text);
  const at = spot.stale ? undefined : spot.data;
  if (!at) return <AnswerLayout><Waiting remote={spot} what={`a map of ${text}`} />{spot.error && <Elsewhere q={`${text} map`} />}</AnswerLayout>;
  if (sights) return <Sights at={at} near={at.name} />;
  return (
    <AnswerLayout>
      <Headline label={at.region} value={at.name} />
      <MapView pins={[{ lat: at.lat, lon: at.lon, label: at.name }]} zoom={at.town ? 11 : 15} height={380} />
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => ask(`directions to ${text}`)}>Directions</Button>
        <Button onClick={() => ask(`things to see in ${text}`)}>Things to see</Button>
        <Button onClick={() => ask(`weather in ${at.name}`)}>Weather</Button>
        <Button onClick={() => ask(`time in ${at.name}`)}>Time</Button>
      </div>
    </AnswerLayout>
  );
}

function RouteView({ from, to, by }: { from: string | null; to: string; by: By }) {
  if (from === null) return <Here what={`get directions to ${to}`}>{(here) => <Between key={to} start={here} to={to} by={by} />}</Here>;
  return <Found from={from} to={to} by={by} />;
}
function Found({ from, to, by }: { from: string; to: string; by: By }) {
  const a = useSpot(from);
  if (!a.data || a.stale) return <AnswerLayout><Waiting remote={a} what={`the way from ${from}`} />{a.error && <Elsewhere q={`${from} to ${to}`} />}</AnswerLayout>;
  return <Between start={a.data} to={to} by={by} />;
}
function Between({ start, to, by: asked }: { start: Spot; to: string; by: By }) {
  const ask = useAsk();
  const [pick, setPick] = useState<By | null>(null);
  const by = pick ?? asked;
  const b = useSpot(to);
  const end = b.stale ? undefined : b.data;
  const id = end && `${start.lat.toFixed(4)},${start.lon.toFixed(4)};${end.lat.toFixed(4)},${end.lon.toFixed(4)}`;
  // Nobody walks across a continent, and working it out is hard on a free service
  const far = end ? apart(start, end) : 0;
  const tooFar = far > (by === 'car' ? 4000 : by === 'bike' ? 500 : 150);
  const route = useRemote(end && !tooFar ? `route:${by}:${id}` : null, (s) => fetchRoute(start, end!, by, s), 200);
  const [all, setAll] = useState(false);
  if (!end) return <AnswerLayout><Waiting remote={b} what={`the way to ${to}`} />{b.error && <Elsewhere q={`${to} map`} />}</AnswerLayout>;
  const r = route.stale ? undefined : route.data;
  const none = tooFar || (!route.stale && route.data === null);
  const arrive = r && new Date(Date.now() + r.minutes * 60_000).toLocaleString(LOCALE, { ...(r.minutes > 600 && { weekday: 'short' }), hour: 'numeric', minute: '2-digit' });
  const steps = all ? r?.steps : r?.steps.slice(0, 8);
  return (
    <AnswerLayout>
      <Headline
        label={`${start.name} to ${end.name}`}
        value={r ? lasts(r.minutes) : none ? miles(far) : route.error ? miles(far) : '…'}
        note={r ? `${miles(r.miles)} (${km(r.miles)}), leaving now you'd arrive ${arrive}` : none ? `in a straight line (${km(far)}). ${tooFar && by !== 'car' ? `That's too far to ${by === 'foot' ? 'walk' : 'bike'} here.` : "There's no way by road."}` : route.error ? `in a straight line. ${route.error}` : 'Working out the way'}
      />
      <div className="text-center">
        <Segmented label="How you're going" value={by} onChange={setPick} options={[{ value: 'car', label: 'Drive' }, { value: 'bike', label: 'Bike' }, { value: 'foot', label: 'Walk' }]} />
      </div>
      <MapView pins={[{ lat: start.lat, lon: start.lon, label: start.name, end: false }, { lat: end.lat, lon: end.lon, label: end.name }]} line={r?.line} height={340} />
      <Facts items={[{ label: 'Straight line', value: miles(far) }, ...(far > 200 ? [{ label: 'Flying, about', value: lasts(30 + (far / 500) * 60) }] : []), ...(start.region ? [{ label: start.name, value: start.region }] : []), ...(end.region ? [{ label: end.name, value: end.region }] : [])]} />
      {r && steps && (
        <Panel title="Directions">
          <ol className="divide-y divide-line">
            {steps.map((s, i) => <li key={i} className="flex items-baseline justify-between gap-4 py-2.5"><span className="min-w-0">{s.say}</span>{s.miles > 0.01 && <span className="shrink-0 text-sm text-muted tabular-nums">{s.miles < 0.1 ? `${Math.round(s.miles * 528) * 10} ft` : miles(s.miles)}</span>}</li>)}
          </ol>
          {r.steps.length > 8 && <Button size="sm" variant="ghost" className="mt-2" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${r.steps.length} steps`}</Button>}
        </Panel>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => ask(`weather in ${end.name}`)}>Weather in {end.name}</Button>
        <Button onClick={() => ask(`things to see in ${to}`)}>Things to see there</Button>
      </div>
      <p className="text-center text-xs text-balance text-muted">Routes by OSRM from OpenStreetMap. Times don't include traffic or stops.</p>
    </AnswerLayout>
  );
}

function Sights({ at, near }: { at: Spot; near: string }) {
  const ask = useAsk();
  const got = useRemote<Sight[]>(`sights:${at.lat.toFixed(3)},${at.lon.toFixed(3)}`, (s) => fetchSights(at, s), 200);
  const list = got.stale ? undefined : got.data;
  return (
    <AnswerLayout>
      <h2 className="text-center text-2xl font-semibold text-balance sm:text-3xl">{say('Things to see near')} {near}</h2>
      {!list ? <><Waiting remote={got} what="places nearby" />{got.error && <Elsewhere q={`things to do in ${near}`} />}</> : list.length ? (
        <>
          <MapView pins={list.map((s) => ({ lat: s.lat, lon: s.lon, label: s.title }))} height={300} />
          <ul className="trickle grid grid-cols-2 gap-3 sm:grid-cols-3">
            {list.map((s) => (
              <li key={s.title}>
                <button type="button" onClick={() => ask(s.title)} className="block h-full w-full overflow-hidden rounded-2xl border border-line bg-surface/80 text-left transition hover:border-accent/50 active:scale-[0.98]">
                  {s.image && <img src={s.image} alt="" loading="lazy" className="h-28 w-full object-cover" />}
                  <span className="block p-3"><span className="block text-sm leading-tight font-medium">{s.title}</span><span className="mt-1 block text-xs text-muted">{s.about && `${s.about}, `}{miles(apart(at, s))} away</span></span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : <Panel className="text-center">Nothing well known within a few miles.</Panel>}
      <Elsewhere q={`things to do in ${near === 'you' ? 'my area' : near}`} small />
      <p className="text-center text-xs text-muted">Places with a Wikipedia article. Distances are in a straight line.</p>
    </AnswerLayout>
  );
}

/** Shops change all the time, and the lists of them aren't free: say so, and pass it on. */
function Nearby({ what, where }: { what: string; where: string | null }) {
  const q = `${what} ${where ? `in ${where}` : 'near me'}`;
  return (
    <AnswerLayout>
      <Panel className="py-8! text-center">
        <p className="text-xl font-semibold first-letter:uppercase">{q}</p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">I don't have a list of shops and restaurants. DuckDuckGo's map does, with opening hours.</p>
        <a href={`https://duckduckgo.com/?q=${encodeURIComponent(q)}&iaxm=maps`} target="_blank" rel="noreferrer" className="mt-5 inline-flex h-11 items-center rounded-xl bg-accent px-5 font-medium text-accent-fg transition hover:brightness-110 active:scale-[0.97]">Open the map</a>
      </Panel>
    </AnswerLayout>
  );
}
