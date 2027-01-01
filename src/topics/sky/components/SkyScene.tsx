import { useMemo, useState } from 'react';
import { useIsOff } from '@/core/features';
import { useNow } from '@/core/live/useNow';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE } from '@/core/region';
import { AnswerLayout, Headline, Waiting } from '@/core/ui/Answer';
import { Slider } from '@/core/ui/fields';
import { Panel, Segmented, cx } from '@/core/ui/primitives';
import { MapView } from '@/topics/maps/components/MapView';
import { useSpot } from '@/topics/weather/logic/spot';
import { describe, fetchWeather, settleSpot } from '@/topics/weather/logic/weather';
import type { Weather } from '@/topics/weather/logic/weather';
import { Whereabouts } from '@/topics/weather/components/Whereabouts';
import type { SkyQuery } from '../logic/ask';
import { LINES, highName, nextRise, nightOf, sights, skyAt, wayName } from '../logic/sky';
import type { Dot, Sight, Spot } from '../logic/sky';
import { fetchOrbit, over, passes } from '../logic/station';
import type { Pass } from '../logic/station';

const LOOKS: Record<Sight['name'], { color: string; size: number; how: string }> = {
  Mercury: { color: '#c9b8a6', size: 3, how: 'a small, steady dot close to where the sun went down or comes up' },
  Venus: { color: '#fff6d8', size: 6, how: 'the brightest dot by far, and white' },
  Mars: { color: '#ff8a5c', size: 4.5, how: 'a steady orange dot' },
  Jupiter: { color: '#ffe3b8', size: 5.5, how: 'very bright and creamy white. Binoculars show its moons' },
  Saturn: { color: '#f1d592', size: 4.5, how: 'a steady yellowish dot. You need a telescope for the rings' },
  Moon: { color: '#f4f4f5', size: 9, how: 'hard to miss' },
};

export function SkyScene({ problem: p }: { problem: SkyQuery }) {
  const { spot, key } = useSpot(p.place);
  // The forecast says where it is as well as how cloudy, unless it's been switched off
  const plain = useIsOff('weather');
  const w = useRemote<Where>(plain ? `spot-only:${key}` : `weather:${key}`, (signal) => {
    const bare = () => settleSpot(spot, signal).then((at) => ({ at, hours: [] }));
    // The stars are still there without a forecast
    return plain ? bare() : fetchWeather(spot, signal).catch(bare);
  }, 350);
  const [tab, setTab] = useState<{ for: string; to: 'sky' | 'station' } | null>(null);
  const show = tab?.for === p.about ? tab.to : p.about;
  return (
    <AnswerLayout>
      <div className="flex justify-center"><Segmented size="sm" label="Show" value={show} onChange={(to) => setTab({ for: p.about, to })} options={[{ value: 'sky', label: 'Planets and stars' }, { value: 'station', label: 'Space station' }]} /></div>
      {!w.data || w.error ? <Waiting remote={w} what="tonight's sky" /> : show === 'sky' ? <Night key={w.data.at.name} w={w.data} planet={p.planet} /> : <Station w={w.data} />}
      {!p.place && <Whereabouts like="night sky" />}
    </AnswerLayout>
  );
}

type Where = Pick<Weather, 'at' | 'hours'>;
const clockIn = (zone: string) => (d: Date) => d.toLocaleTimeString(LOCALE, { timeZone: zone, hour: 'numeric', minute: '2-digit' });
/** How clear it'll be, from the forecast for that hour. */
function cloudAt(w: Where, at: Date): string | null {
  const local = at.toLocaleString('sv-SE', { timeZone: w.at.zone }).replace(' ', 'T').slice(0, 13);
  const h = w.hours.find((x) => x.time.startsWith(local));
  return h ? (h.code <= 1 ? 'clear' : h.code === 2 ? 'some clouds' : describe(h.code)[1].toLowerCase()) : null;
}

function Night({ w, planet }: { w: Where; planet: SkyQuery['planet'] }) {
  const spot: Spot = w.at;
  const time = clockIn(w.at.zone);
  const tick = Math.floor(useNow(60_000).getTime() / 600_000) * 600_000;
  const night = useMemo(() => nightOf(new Date(tick), spot), [tick, spot.latitude, spot.longitude]);
  const all = useMemo(() => (night ? sights(night, spot) : []), [night, spot.latitude, spot.longitude]);
  const dark = night && tick >= night.from.getTime();
  const want = planet ? all.find((s) => s.name === planet) : undefined;
  const start = want?.out ? want.out.best : night ? (dark ? new Date(tick) : new Date(night.from.getTime() + 45 * 60_000)) : new Date(tick);
  const [moved, setMoved] = useState<number | null>(null);
  const at = new Date(moved ?? start);
  const sky = useMemo(() => skyAt(at, spot), [at.getTime(), spot.latitude, spot.longitude]);
  if (!night) return <Headline label={`Night sky in ${w.at.name}`} value="It doesn't get dark" note="The sun stays up, or close to it, all night at the moment." />;
  const out = all.filter((s) => s.out && s.name !== 'Moon');
  const cloud = cloudAt(w, start);
  const line = ({ out: o }: Sight) => o && `${time(o.from)} to ${time(o.to)}. Best at ${time(o.best)}, ${highName(o.look.up)} in the ${wayName(o.look.way)}`;
  const rise = want && !want.out ? nextRise(want.name as 'Mars', night.from, spot) : null;
  return (
    <>
      {want ? (
        <Headline label={`${want.name} from ${w.at.name}`} value={want.out ? `Look ${wayName(want.out.look.way)}` : 'Not tonight'} note={want.out ? `${highName(want.out.look.up).replace(/^./, (c) => c.toUpperCase())}, around ${time(want.out.best)}. It's ${LOOKS[want.name].how}.` : `It's too close to the sun to see in the dark.${rise ? ` It next comes up at ${time(rise)}.` : ''}`} />
      ) : (
        <Headline label={`Tonight from ${w.at.name}`} value={out.length ? `${out.length} planet${out.length === 1 ? '' : 's'}` : 'No planets'} note={<>Dark from {time(night.from)} to {time(night.to)}{cloud && `. Forecast: ${cloud}`}</>} />
      )}
      <Panel>
        <Dome sky={sky} want={planet} />
        <div className="mt-4"><Slider label="Time" value={at.getTime()} min={night.from.getTime()} max={night.to.getTime()} step={600_000} onChange={setMoved} show={time(at)} /></div>
        <p className="mt-3 text-center text-xs text-balance text-muted">The edge is the horizon and the middle is straight up. Hold it over your head with the side you're facing at the bottom.</p>
      </Panel>
      <Panel title="What's up">
        <ul className="divide-y divide-line">
          {all.map((s) => (
            <li key={s.name} className={cx('flex items-center gap-3.5 py-3', !s.out && 'opacity-50')}>
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-[#0b1026]"><span className="rounded-full" style={{ width: LOOKS[s.name].size * 2.4, height: LOOKS[s.name].size * 2.4, background: LOOKS[s.name].color }} /></span>
              <span className="min-w-0"><span className="block font-medium">{s.name === 'Moon' ? 'The moon' : s.name}</span><span className="block text-sm text-muted">{line(s) ?? 'Not up while it’s dark tonight'}</span>{s.out && s.name !== 'Moon' && <span className="block text-xs text-muted">Look for {LOOKS[s.name].how}.</span>}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}

/** The whole sky as a circle, the way it looks when you lie on your back with your head to the north. */
function Dome({ sky, want }: { sky: ReturnType<typeof skyAt>; want: SkyQuery['planet'] }) {
  const R = 150;
  const put = (d: { up: number; way: number }) => {
    const r = ((90 - d.up) / 90) * R;
    const a = (d.way * Math.PI) / 180;
    // East is on the left, since you're looking up at it rather than down on it
    return [-Math.sin(a) * r, -Math.cos(a) * r] as const;
  };
  const star = (d: Dot) => Math.max(0.8, 2.9 - d.bright * 0.6);
  const up = sky.planets.filter((p) => p.up > 0);
  return (
    <svg viewBox="-172 -172 344 344" role="img" aria-label={up.length ? `The sky, with ${up.map((p) => `${p.name} in the ${wayName(p.way)}`).join(', ')}` : 'The sky, with no planets up'} className="mx-auto block w-full max-w-sm">
      <defs>
        <radialGradient id="dome"><stop offset="0" stopColor={sky.sun > -12 ? '#16235c' : '#0b1026'} /><stop offset="1" stopColor={sky.sun > -12 ? '#3a4a8a' : '#1c2650'} /></radialGradient>
        <clipPath id="dome-in"><circle r={R} /></clipPath>
      </defs>
      <circle r={R} fill="url(#dome)" stroke="var(--line)" strokeWidth="2" />
      <g clipPath="url(#dome-in)">
        {[30, 60].map((d) => <circle key={d} r={(d / 90) * R} fill="none" stroke="#fff" strokeOpacity="0.1" />)}
        {LINES.map(([a, b]) => { const [p, q] = [sky.stars[a], sky.stars[b]]; if (p.up < 0 || q.up < 0) return null; const [x1, y1] = put(p); const [x2, y2] = put(q); return <line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#9fb4ff" strokeOpacity="0.35" />; })}
        {sky.stars.filter((s) => s.up > 0).map((s, i) => { const [x, y] = put(s); return <g key={i} transform={`translate(${x} ${y})`}><circle r={star(s)} fill="#fff" />{s.name && s.bright < 1.3 && <text y="-6" textAnchor="middle" fontSize="8" fill="#c7d2fe" opacity="0.75">{s.name}</text>}</g>; })}
        {up.map((p) => { const [x, y] = put(p); const l = LOOKS[p.name as Sight['name']]; return <g key={p.name} transform={`translate(${x} ${y})`}>{p.name === want && <circle r={l.size + 7} fill="none" stroke="#facc15" strokeWidth="2" className="animate-pulse" />}<circle r={l.size + 3} fill={l.color} opacity="0.25" /><circle r={l.size} fill={l.color} /><text y={y > 120 ? -l.size - 5 : l.size + 12} textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff" stroke="#0b1026" strokeWidth="3" paintOrder="stroke">{p.name}</text></g>; })}
      </g>
      {(['N', 'E', 'S', 'W'] as const).map((c, i) => <text key={c} x={[0, -162, 0, 162][i]} y={[-157, 4, 168, 4][i]} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--muted)">{c}</text>)}
    </svg>
  );
}

function Station({ w }: { w: Where }) {
  const orbit = useRemote('iss-orbit', fetchOrbit, 0);
  const now = useNow();
  const time = clockIn(w.at.zone);
  const start = Math.floor(now.getTime() / 300_000) * 300_000;
  const list = useMemo(() => (orbit.data ? passes(orbit.data, w.at, new Date(start), 12) : []), [orbit.data, start, w.at.latitude, w.at.longitude]);
  if (!orbit.data || orbit.error) return <Waiting remote={orbit} what="where it is" />;
  const at = over(orbit.data, now);
  const coming = list.filter((p) => p.to > now);
  const day = (d: Date) => {
    const on = (x: Date) => x.toLocaleDateString('sv-SE', { timeZone: w.at.zone });
    return on(d) === on(now) ? (Number(d.toLocaleString('en-GB', { timeZone: w.at.zone, hour: '2-digit', hour12: false })) >= 17 ? 'Tonight' : 'Today') : d.toLocaleDateString(LOCALE, { timeZone: w.at.zone, ...(d.getTime() - now.getTime() > 6 * 86_400_000 ? { weekday: 'short', month: 'short', day: 'numeric' } : { weekday: 'long' }) });
  };
  const next = coming[0];
  const wait = next ? Math.ceil((next.from.getTime() - now.getTime()) / 60_000) : 0;
  return (
    <>
      <Headline label={`When you can see it from ${w.at.name}`} value={next ? (wait <= 0 ? 'Right now' : `${day(next.from)} at ${time(next.from)}`) : 'Not for a while'} note={next ? `${wait > 0 && wait < 90 ? `In ${wait} minute${wait === 1 ? '' : 's'}. ` : ''}Look ${wayName(next.start.way)} for a bright light moving steadily, with no blinking.` : 'No chance in the next 12 days. It only shows up just after dusk or before dawn, and it can go weeks without passing at those hours.'} />
      {coming.length > 0 && <Panel title="Next times"><ul className="divide-y divide-line">{coming.slice(0, 8).map((p) => <Row key={p.from.getTime()} p={p} day={day(p.from)} time={time(p.from)} cloud={cloudAt(w, p.top)} />)}</ul></Panel>}
      {at && <><MapView height={230} zoom={1} middle={[Math.round(at.lat / 20) * 20, Math.round(at.lon / 30) * 30]} pins={[]} spots={[{ id: 'iss', lat: at.lat, lon: at.lon, r: 9, color: '#4f46e5', label: 'Space station' }]} picked="iss" /><p className="text-center text-xs text-muted">The dot is where it is now, going round the Earth every hour and a half.</p></>}
    </>
  );
}
function Row({ p, day, time, cloud }: { p: Pass; day: string; time: string; cloud: string | null }) {
  const mins = Math.max(1, Math.round((p.to.getTime() - p.from.getTime()) / 60_000));
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <span className="min-w-0"><span className="block font-medium">{day}, {time}</span><span className="block text-sm text-muted">From the {wayName(p.start.way)} to the {wayName(p.end.way)}{cloud && `. Forecast: ${cloud}`}</span></span>
      <span className="shrink-0 text-right text-sm"><span className="block">{highName(p.peak.up)}</span><span className="block text-muted">{mins} min</span></span>
    </li>
  );
}
