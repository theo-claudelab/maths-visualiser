import { LOCALE, by } from '@/core/region';
import { hereZone, usePlace, zoneCity } from '@/core/live/places';
import type { Place } from '@/core/live/places';
import { useNow } from '@/core/live/useNow';
import { useAsk } from '@/core/ask';
import { Slider } from '@/core/ui/fields';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { Panel, cx } from '@/core/ui/primitives';
import { dayWord, difference, wallClock, zoneOffset } from '../logic/time';
import type { TimeQuery } from '../logic/time';

const CITIES: Place[] = [
  { name: 'Los Angeles', zone: 'America/Los_Angeles' },
  { name: 'Chicago', zone: 'America/Chicago' },
  { name: 'New York', zone: 'America/New_York' },
  { name: 'London', zone: 'Europe/London' },
  { name: 'Paris', zone: 'Europe/Paris' },
  { name: 'Dubai', zone: 'Asia/Dubai' },
  { name: 'Tokyo', zone: 'Asia/Tokyo' },
  { name: 'Sydney', zone: 'Australia/Sydney' },
];

const time = (at: Date, zone: string, seconds = false) => at.toLocaleTimeString(LOCALE, { timeZone: zone, hour: 'numeric', minute: '2-digit', ...(seconds && { second: '2-digit' }) });
const date = (at: Date, zone: string) => at.toLocaleDateString(LOCALE, { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const awake = (at: Date, zone: string) => {
  const h = wallClock(zone, at).hour;
  return h >= 8 && h < 22;
};
const utcText = (zone: string, at: Date) => {
  const o = zoneOffset(zone, at);
  const m = Math.abs(o);
  return `UTC${o < 0 ? '−' : '+'}${Math.floor(m / 60)}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''}`;
};

/** Time of day in quarter hours, as text to put in the question. */
const quarter = (q: number) => `${String(Math.floor(q / 4)).padStart(2, '0')}:${String((q % 4) * 15).padStart(2, '0')}`;

export function TimeScene({ problem }: { problem: TimeQuery }) {
  const now = useNow();
  const asked = usePlace(problem.kind === 'place' ? problem.place : null);
  const home = hereZone();
  const ask = useAsk();

  if (problem.kind === 'convert' || problem.kind === 'between') {
    const { from, to } = problem;
    const at = problem.kind === 'convert' ? problem.at : now;
    return (
      <AnswerLayout side={<World at={at} home={from.zone} extra={[from, to]} />}>
        {problem.kind === 'convert' ? (
          <Headline label={`${time(at, from.zone)} in ${from.name} is`} value={time(at, to.zone)} note={`in ${to.name}, ${date(at, to.zone)}`} />
        ) : (
          <Headline label={`Compared with ${from.name}, ${to.name} is`} value={difference(from.zone, to.zone, at)} />
        )}
        {!/\(/.test(from.name + to.name) && (
          <Panel>
            <Slider label={`Time in ${from.name}: slide to plan a call`} min={0} max={95} value={Math.round((wallClock(from.zone, at).hour * 60 + wallClock(from.zone, at).minute) / 15)} show={time(at, from.zone)} onChange={(q) => ask(`${quarter(q)} ${from.name} in ${to.name}`)} />
            <p className="mt-3 text-sm text-muted">{awake(at, from.zone) && awake(at, to.zone) ? `A good time for both: between ${by('8 am and 10 pm', '8:00 and 22:00')} in each place.` : `It's early or late in ${awake(at, from.zone) ? to.name : awake(at, to.zone) ? from.name : 'both places'}.`}</p>
          </Panel>
        )}
        <div className="trickle grid grid-cols-2 gap-4">
          {[from, to].map((p, i) => (
            <Panel key={i} title={p.name}>
              <Clock at={at} zone={p.zone} still={problem.kind === 'convert'} />
              <p className="mt-3 text-center text-lg font-semibold tabular-nums">{time(at, p.zone)}</p>
              <p className="text-center text-xs text-muted">{utcText(p.zone, at)}</p>
            </Panel>
          ))}
        </div>
      </AnswerLayout>
    );
  }

  const place = problem.kind === 'place' ? asked.place : { name: zoneCity(home), zone: home };
  if (!place) return <AnswerLayout><Waiting remote={asked} what="the time there" /></AnswerLayout>;
  const away = problem.kind === 'place' && place.zone !== home;
  return (
    <AnswerLayout side={<World at={now} home={home} extra={[place]} />}>
      <Headline label={problem.kind === 'place' ? `Time in ${place.name}` : 'Your time'} value={time(now, place.zone, true)} note={date(now, place.zone)} />
      <Panel>
        <div className="mx-auto max-w-56">
          <Clock at={now} zone={place.zone} />
        </div>
      </Panel>
      <Facts
        items={[
          { label: 'Time zone', value: place.zone.replace(/_/g, ' ') },
          { label: 'From UTC', value: utcText(place.zone, now) },
          away ? { label: 'Compared with you', value: difference(home, place.zone, now) } : { label: 'Unix time', value: String(Math.floor(now.getTime() / 1000)), copy: String(Math.floor(now.getTime() / 1000)) },
        ]}
      />
    </AnswerLayout>
  );
}

function Clock({ at, zone, still }: { at: Date; zone: string; still?: boolean }) {
  const { hour, minute, second } = wallClock(zone, at);
  const hand = (turn: number, length: number, width: number, colour: string) => <line x1={0} y1={0} x2={0} y2={-length} stroke={colour} strokeWidth={width} strokeLinecap="round" className="hand" style={{ transform: `rotate(${turn * 360}deg)` }} />;
  return (
    <svg viewBox="-52 -52 104 104" className="block w-full" role="img" aria-label={`Clock showing ${time(at, zone)}`}>
      <circle r={49} fill="var(--surface-2)" stroke="var(--line)" strokeWidth={1.5} />
      {Array.from({ length: 60 }, (_, i) => (
        <line key={i} x1={0} x2={0} y1={-46} y2={i % 5 ? -44.5 : -41} stroke={i % 5 ? 'var(--line)' : 'var(--muted)'} strokeWidth={i % 5 ? 0.8 : 1.6} strokeLinecap="round" transform={`rotate(${i * 6})`} />
      ))}
      {[12, 3, 6, 9].map((n) => (
        <text key={n} x={Math.sin((n / 6) * Math.PI) * 33} y={-Math.cos((n / 6) * Math.PI) * 33} textAnchor="middle" dominantBaseline="central" fontSize={9} fontWeight={600} fill="var(--fg)">
          {n}
        </text>
      ))}
      {/* Counted from midnight, so no hand ever spins back round to 12 */}
      <g className="clock-in">
      {hand(hour / 12 + minute / 720, 23, 3.4, 'var(--fg)')}
      {hand(hour + minute / 60 + second / 3600, 35, 2.2, 'var(--fg)')}
      {!still && hand(hour * 60 + minute + second / 60, 39, 1, 'var(--accent)')}
      </g>
      <circle r={2.4} fill="var(--accent)" />
    </svg>
  );
}

/** Other cities at the same moment, each with where it is in its day. */
function World({ at, home, extra }: { at: Date; home: string; extra: Place[] }) {
  const rows = [...extra, ...CITIES.filter((c) => !extra.some((e) => e.zone === c.zone))].filter((p, i, all) => all.findIndex((q) => q.zone === p.zone) === i).sort((a, b) => zoneOffset(a.zone, at) - zoneOffset(b.zone, at));
  return (
    <Panel title="Around the world">
      <ul className="trickle space-y-3">
        {rows.map((p) => {
          const { hour, minute } = wallClock(p.zone, at);
          const asked = extra.some((e) => e.zone === p.zone);
          return (
            <li key={p.zone}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className={cx('truncate', asked ? 'font-semibold text-accent' : 'text-fg')}>{p.name}</span>
                <span className="shrink-0 tabular-nums">
                  {dayWord(home, p.zone, at) !== 'same day' && <span className="mr-2 text-xs text-muted">{dayWord(home, p.zone, at)}</span>}
                  <b className="font-semibold">{time(at, p.zone)}</b>
                </span>
              </div>
              {/* Midnight to midnight, light in the middle of the day */}
              <div className="relative mt-1.5 h-1.5 rounded-full bg-[linear-gradient(to_right,var(--line)_20%,color-mix(in_oklab,var(--warn)_65%,transparent)_40%,color-mix(in_oklab,var(--warn)_65%,transparent)_62%,var(--line)_84%)]">
                <span className={cx('absolute top-1/2 h-3 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left] duration-500', asked ? 'bg-accent' : 'bg-fg')} style={{ left: `${((hour + minute / 60) / 24) * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
