import { useState } from 'react';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE, by, uk } from '@/core/region';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { Panel, Segmented } from '@/core/ui/primitives';
import { SeriesChart } from '@/core/viz/SeriesChart';
import { useSpot } from '@/topics/weather/logic/spot';
import { Whereabouts } from '@/topics/weather/components/Whereabouts';
import { AIR, UV, along, bandOf, fetchAir, pollenWord } from '../logic/air';
import type { Air, AirQuery, Band } from '../logic/air';

export function AirScene({ problem: p }: { problem: AirQuery }) {
  const { spot, key } = useSpot(p.place);
  const air = useRemote(`air:${key}`, (signal) => fetchAir(spot, signal), 350);
  return (
    <AnswerLayout>
      {air.data && !air.error ? <Shown key={p.about} a={air.data} about={p.about} stale={air.stale} /> : <Waiting remote={air} what="the air quality" />}
      {!p.place && <Whereabouts like={p.about === 'uv' ? 'UV index' : 'air quality'} />}
      <p className="text-center text-xs text-muted">From <a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noreferrer" className="underline hover:text-fg">Open-Meteo</a> and the Copernicus Atmosphere Monitoring Service.</p>
    </AnswerLayout>
  );
}

const hourName = (t: string) => new Date(t).toLocaleTimeString(LOCALE, { hour: 'numeric' });
function Shown({ a, about, stale }: { a: Air; about: AirQuery['about']; stale: boolean }) {
  const [show, setShow] = useState<'air' | 'uv'>(about === 'uv' ? 'uv' : 'air');
  const [bands, value] = show === 'uv' ? [UV, a.uv] : [AIR, a.now];
  const hours = a.hours.slice(a.start, a.start + 24);
  const band = value === null ? null : bandOf(bands, value);
  // The strongest sun left today is what matters for going out later
  const today = a.hours[a.start]?.time.slice(0, 10);
  const peak = a.hours.slice(a.start).filter((h) => h.time.startsWith(today)).reduce((x, h) => (h.uv > x.uv ? h : x), { time: '', uv: 0, air: null });
  const place = `${a.at.name}${a.at.region ? `, ${a.at.region}` : ''}`;
  const safe = bandOf(UV, peak.uv);
  return (
    <>
      <div className="flex justify-center"><Segmented size="sm" label="Show" value={show} onChange={setShow} options={[{ value: 'air', label: 'Air' }, { value: 'uv', label: 'Sun' }]} /></div>
      {band ? (
        <>
          <Headline dim={stale} label={`${show === 'uv' ? 'UV index' : 'Air quality'} in ${place}`} value={<>{Math.round(value!)} <span className="text-[0.55em] font-medium">{band.name}</span></>} note={show === 'uv' ? (peak.uv >= 3 ? `${safe.says} Strongest around ${hourName(peak.time)}, at ${Math.round(peak.uv)}.` : 'You don’t need sunscreen for the rest of today.') : band.says} />
          <Scale bands={bands} value={value!} />
        </>
      ) : <Headline label={`Air quality in ${place}`} value="Not measured here" />}
      {hours.some((h) => (show === 'uv' ? h.uv : h.air)) && (
        <Panel title="Next 24 hours"><SeriesChart title={show === 'uv' ? 'UV index' : 'Air quality index'} kind="bar" values={hours.map((h) => (show === 'uv' ? h.uv : (h.air ?? 0)))} format={(v) => String(Math.round(v))} name={(i) => `${hourName(hours[i].time)}, ${bandOf(bands, show === 'uv' ? hours[i].uv : (hours[i].air ?? 0)).name.toLowerCase()}`} marks={hours.flatMap((h, i) => (i % 6 === 1 ? [{ at: i, text: hourName(h.time) }] : []))} /></Panel>
      )}
      {show === 'air' && a.parts.length > 0 && <Panel title="What's in it"><Facts items={a.parts.map((x) => ({ label: x.name, value: <>{Math.round(x.value)} <span className="text-xs font-normal text-muted">µg/m³</span><span className="block text-xs font-normal text-muted">{x.about}</span></> }))} /></Panel>}
      {show === 'air' && (a.pollen.length > 0 ? (
        <Panel title="Pollen"><Facts items={a.pollen.map((x) => ({ label: x.name, value: pollenWord(x.value) }))} /></Panel>
      ) : about === 'pollen' && <Panel><p className="text-center text-sm text-muted">Pollen counts are only available in Europe{uk ? ', and none came back for here' : ', so there aren’t any for here'}. Dusty air (PM10) goes up with pollen, but it isn't the same thing.</p></Panel>)}
      {show === 'air' && <p className="text-center text-xs text-muted">{by('This is the US index, where 0 to 50 is good.', 'This is the European index, where 0 to 20 is good.')}</p>}
    </>
  );
}

/** Where the number falls between the best and worst. */
function Scale({ bands, value }: { bands: Band[]; value: number }) {
  const band = bandOf(bands, value);
  return (
    <div className="mx-auto max-w-md px-2" aria-hidden>
      <div className="relative flex h-3 gap-0.5">
        {bands.map((b, i) => <span key={b.name} className={`flex-1 ${i === 0 ? 'rounded-l-full' : i === bands.length - 1 ? 'rounded-r-full' : ''}`} style={{ background: b.color, opacity: b === band ? 1 : 0.35 }} />)}
        <span className="absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-surface shadow-md transition-[left] duration-700" style={{ left: `${along(bands, value) * 100}%`, background: band.color }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted"><span>{bands[0].name}</span><span>{bands.at(-1)!.name}</span></div>
    </div>
  );
}
