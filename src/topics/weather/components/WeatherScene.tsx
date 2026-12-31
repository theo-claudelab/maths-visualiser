import { useState } from 'react';
import { useNow } from '@/core/live/useNow';
import { useRemote } from '@/core/live/useRemote';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { Button, Panel } from '@/core/ui/primitives';
import { describe, fetchWeather, homeCity } from '../logic/weather';
import type { Spot, Weather, WeatherQuery } from '../logic/weather';

const deg = (t: number) => `${Math.round(t)}°`;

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
  return (
    <AnswerLayout side={weather.data && !weather.error ? <Week w={weather.data} /> : undefined}>
      {weather.data && !weather.error ? <Now w={weather.data} stale={weather.stale} /> : <Waiting remote={weather} what="the weather" />}
      {!problem.place && !here && 'geolocation' in navigator && (
        <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-muted">
          {asking === 'refused' ? "Couldn't get your location. Type a place instead, like “weather in Leeds”." : `Going by your time zone (${homeCity()}).`}
          {asking !== 'refused' && (
            <Button size="sm" onClick={locate} disabled={asking === 'yes'}>
              Use my location
            </Button>
          )}
        </div>
      )}
    </AnswerLayout>
  );
}

function Now({ w, stale }: { w: Weather; stale: boolean }) {
  const clock = useNow();
  const [icon, text] = describe(w.now.code, w.now.day);
  const today = w.days[0];
  return (
    <>
      <Headline
        dim={stale}
        label={
          <>
            {w.at.name}
            {w.at.region && `, ${w.at.region}`} · {clock.toLocaleTimeString('en-GB', { timeZone: w.at.zone, hour: '2-digit', minute: '2-digit' })} there
          </>
        }
        value={
          <>
            <span aria-hidden>{icon}</span> {deg(w.now.temp)}C
          </>
        }
        note={`${text}, feels like ${deg(w.now.feels)} (${Math.round((w.now.temp * 9) / 5 + 32)}°F)`}
      />
      <Panel title="Next 24 hours">
        <div className="scroll-area-x -mx-1 flex gap-1 overflow-x-auto px-1 pb-1" tabIndex={0} role="group" aria-label="Hour by hour">
          {w.hours.map((h, i) => (
            <div key={h.time} className="flex w-14 shrink-0 flex-col items-center gap-1 rounded-2xl py-2 text-sm odd:bg-surface-2/60">
              <span className="text-xs text-muted">{i === 0 ? 'Now' : h.time.slice(11, 16)}</span>
              <span className="text-xl" role="img" aria-label={describe(h.code, h.day)[1]}>
                {describe(h.code, h.day)[0]}
              </span>
              <span className="font-semibold tabular-nums">{deg(h.temp)}</span>
              <span className="text-[11px] text-s5 tabular-nums">{h.rain}%</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          <span className="text-s5">Blue</span> is the chance of rain.
        </p>
      </Panel>
      <Facts
        items={[
          { label: 'Humidity', value: `${w.now.humidity}%` },
          { label: 'Wind', value: `${Math.round(w.now.wind)} km/h (${Math.round(w.now.wind / 1.609)} mph)` },
          { label: 'Sunrise and sunset', value: `${today.sunrise.slice(11)} and ${today.sunset.slice(11)}` },
        ]}
      />
    </>
  );
}

function Week({ w }: { w: Weather }) {
  const lo = Math.min(...w.days.map((d) => d.min));
  const hi = Math.max(...w.days.map((d) => d.max));
  const at = (t: number) => ((t - lo) / (hi - lo || 1)) * 100;
  return (
    <Panel title="This week">
      <ul className="space-y-2.5 text-sm">
        {w.days.map((d, i) => (
          <li key={d.date} className="grid grid-cols-[3rem_1.75rem_2.5rem_2rem_minmax(0,1fr)_2rem] items-center gap-1.5 tabular-nums">
            <span>{i === 0 ? 'Today' : new Date(`${d.date}T12:00`).toLocaleDateString('en-GB', { weekday: 'short' })}</span>
            <span role="img" aria-label={describe(d.code)[1]} className="text-lg">
              {describe(d.code)[0]}
            </span>
            <span className="text-xs text-s5">{d.rain}%</span>
            <span className="text-right text-muted">{deg(d.min)}</span>
            <span className="relative h-1.5 rounded-full bg-surface-2">
              <span className="absolute inset-y-0 rounded-full bg-accent" style={{ left: `${at(d.min)}%`, right: `${100 - at(d.max)}%` }} />
            </span>
            <span className="font-semibold">{deg(d.max)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted">
        Weather from{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline hover:text-fg">
          Open-Meteo
        </a>
      </p>
    </Panel>
  );
}
