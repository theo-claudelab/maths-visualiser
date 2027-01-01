import { LOCALE, by, uk } from '@/core/region';
import { useState } from 'react';
import { useNow } from '@/core/live/useNow';
import { useRemote } from '@/core/live/useRemote';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { Rolling } from '@/core/ui/Rolling';
import { useStoredState } from '@/core/ui/hooks';
import { SeriesChart } from '@/core/viz/SeriesChart';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { describe, fetchWeather, homeCity } from '../logic/weather';
import type { Spot, Weather, WeatherQuery } from '../logic/weather';

export function WeatherScene({ problem }: { problem: WeatherQuery }) {
  // Without a place, go by the time zone's city until you choose to share where you are
  const [here, setHere] = useState<{ latitude: number; longitude: number } | null>(null);
  const [asking, setAsking] = useState<'no' | 'yes' | 'refused'>('no');
  const spot: Spot = problem.place ? { place: problem.place, guess: problem.guess } : (here ?? { place: homeCity() });
  const key = 'place' in spot ? `weather:${spot.place.toLowerCase()}` : `weather:${spot.latitude},${spot.longitude}`;
  const weather = useRemote(key, (signal) => fetchWeather(spot, signal), 350);
  const locate = () => {
    setAsking('yes');
    navigator.geolocation.getCurrentPosition(
      // Two decimal places is about a kilometre: plenty for the weather
      (p) => (setAsking('no'), setHere({ latitude: Number(p.coords.latitude.toFixed(2)), longitude: Number(p.coords.longitude.toFixed(2)) })),
      () => setAsking('refused'),
    );
  };
  const ready = weather.data && !weather.error;
  return (
    <div className="cascade space-y-5">
      {ready ? <Forecast key={`${weather.data!.at.name}:${problem.day ?? 0}`} w={weather.data!} stale={weather.stale} open={problem.day ?? 0} /> : <AnswerLayout><Waiting remote={weather} what="the weather" /></AnswerLayout>}
      {!problem.place && !here && 'geolocation' in navigator && (
        <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-muted">
          {asking === 'refused' ? `Couldn't get your location. Type a place instead, like “weather in ${by('Boston', 'Leeds')}”.` : `Going by your time zone (${homeCity()}).`}
          {asking !== 'refused' && <Button size="sm" onClick={locate} disabled={asking === 'yes'}>Use my location</Button>}
        </div>
      )}
    </div>
  );
}

type Show = 'temp' | 'rain' | 'wind';
interface Metric { f: boolean; deg: (c: number) => string; speed: (kmh: number) => string }
const metric = (f: boolean): Metric => ({ f, deg: (c) => `${Math.round(f ? (c * 9) / 5 + 32 : c)}°`.replace('-', '−'), speed: (v) => (f || uk ? `${Math.round(v / 1.609344)} mph` : `${Math.round(v)} km/h`) });
const uvWord = (uv: number) => (uv < 3 ? 'low' : uv < 6 ? 'moderate' : uv < 8 ? 'high' : uv < 11 ? 'very high' : 'extreme');
/** "2027-01-04T15:00" → "3:00 PM". The times are already local to the place. */
const clockTime = (t: string) => new Date(t).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
const dayName = (d: string, style: 'short' | 'long' = 'short') => new Date(`${d}T12:00`).toLocaleDateString(LOCALE, { weekday: style });

/** How each kind of weather moves. */
const skyOf = (icon: string) => (/☀/.test(icon) ? 'sky-sun' : /⛈|🌩/u.test(icon) ? 'sky-flash' : /🌧|🌦|🌨|❄/u.test(icon) ? 'sky-fall' : 'sky-drift');

function Forecast({ w, stale, open }: { w: Weather; stale: boolean; open: number }) {
  const clock = useNow();
  const [f, setF] = useStoredState('temp-f', !uk);
  const [show, setShow] = useState<Show>('temp');
  // 0 is the next 24 hours; the other days run midnight to midnight
  const [chosen, setDay] = useState(open);
  const i = Math.min(chosen, w.days.length - 1);
  const m = metric(f);
  const day = w.days[i];
  const hours = i === 0 ? w.hours.slice(w.start, w.start + 24) : w.hours.filter((h) => h.time.startsWith(day.date));
  const [icon, text] = i === 0 ? describe(w.now.code, w.now.day) : describe(day.code);
  const lo = Math.min(...w.days.map((d) => d.min));
  const hi = Math.max(...w.days.map((d) => d.max));
  const at = (t: number) => ((t - lo) / (hi - lo || 1)) * 100;
  return (
    <AnswerLayout
      side={
        <Panel title="7 days">
          <div className="space-y-1 text-sm" role="group" aria-label="Choose a day">
            {w.days.map((d, k) => (
              <button key={d.date} type="button" aria-pressed={k === i} onClick={() => setDay(k)} className={cx('grid w-full grid-cols-[2.8rem_1.6rem_2.6rem_2rem_minmax(0,1fr)_2rem] items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left tabular-nums', k === i ? 'border-accent/50 bg-accent-soft' : 'border-transparent hover:bg-surface-2')}>
                <span>{k === 0 ? 'Today' : dayName(d.date)}</span>
                <span role="img" aria-label={describe(d.code)[1]} className="text-lg">{describe(d.code)[0]}</span>
                <span className="text-xs text-muted" title="Chance of rain">{d.rain}%</span>
                <span className="text-right text-muted">{m.deg(d.min)}</span>
                <span className="relative h-1.5 rounded-full bg-line"><span className="grow-across absolute inset-y-0 rounded-full bg-accent transition-[left,right] duration-500" style={{ left: `${at(d.min)}%`, right: `${100 - at(d.max)}%` }} /></span>
                <span className="font-semibold">{m.deg(d.max)}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted">Percentages are the chance of rain. Weather from <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline hover:text-fg">Open-Meteo</a>.</p>
        </Panel>
      }
    >
      <Headline
        dim={stale}
        label={<>{w.at.name}{w.at.region && `, ${w.at.region}`} · {i === 0 ? `${clock.toLocaleTimeString(LOCALE, { timeZone: w.at.zone, hour: 'numeric', minute: '2-digit' })} there` : dayName(day.date, 'long')}</>}
        value={<><span key={icon} aria-hidden className={`sky ${skyOf(icon)}`}>{icon}</span> <Rolling>{`${m.deg(i === 0 ? w.now.temp : day.max)}${f ? 'F' : 'C'}`}</Rolling></>}
        note={i === 0 ? `${text}, feels like ${m.deg(w.now.feels)}. High ${m.deg(day.max)}, low ${m.deg(day.min)}` : `${text}, low ${m.deg(day.min)}`}
      />
      <Panel title={i === 0 ? 'Next 24 hours' : dayName(day.date, 'long')} actions={<Segmented size="sm" label="Units" value={f ? 'F' : 'C'} onChange={(v) => setF(v === 'F')} options={[{ value: 'F', label: '°F' }, { value: 'C', label: '°C' }]} />}>
        <div className="mb-3"><Segmented size="sm" label="Show" value={show} onChange={setShow} options={[{ value: 'temp', label: 'Temperature' }, { value: 'rain', label: 'Rain' }, { value: 'wind', label: 'Wind' }]} /></div>
        <SeriesChart
          title={{ temp: 'Temperature', rain: 'Chance of rain', wind: 'Wind' }[show]}
          kind={show === 'rain' ? 'bar' : 'line'}
          zero={show === 'wind'}
          max={show === 'rain' ? 100 : undefined}
          dim={stale}
          values={hours.map((h) => (show === 'temp' ? (f ? (h.temp * 9) / 5 + 32 : h.temp) : show === 'rain' ? h.rain : f || uk ? h.wind / 1.609344 : h.wind))}
          format={(v) => (show === 'temp' ? `${Number(v.toFixed(1))}°` : show === 'rain' ? `${v}%` : `${Number(v.toFixed(0))} ${f || uk ? 'mph' : 'km/h'}`)}
          name={(k) => `${clockTime(hours[k].time)}, ${describe(hours[k].code, hours[k].day)[1].toLowerCase()}`}
          marks={hours.flatMap((h, k) => (k % 4 === (i === 0 ? 1 : 0) ? [{ at: k, text: clockTime(h.time).replace(':00', '') }] : []))}
        />
      </Panel>
      <Facts
        items={[
          { label: 'Sunrise', value: clockTime(day.sunrise) },
          { label: 'Sunset', value: clockTime(day.sunset) },
          { label: 'Strongest sun (UV)', value: `${Math.round(day.uv)}, ${uvWord(Math.round(day.uv))}` },
          ...(i === 0 ? [{ label: 'Humidity', value: `${w.now.humidity}%` }, { label: 'Wind', value: m.speed(w.now.wind) }, { label: 'Pressure', value: f ? `${(w.now.pressure * 0.02953).toFixed(2)} inHg` : `${Math.round(w.now.pressure)} hPa` }] : [{ label: 'Chance of rain', value: `${day.rain}%` }]),
        ]}
      />
    </AnswerLayout>
  );
}
