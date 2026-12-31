import { exactPlace, hereZone, placeQuery, zoneCity } from '@/core/live/places';
import type { Place, PlaceQuery } from '@/core/live/places';

export type TimeQuery =
  | { kind: 'here' }
  | { kind: 'place'; place: PlaceQuery }
  | { kind: 'between'; from: Place; to: Place }
  | { kind: 'convert'; at: Date; from: Place; to: Place };

const parts = (zone: string, at: Date) => {
  const p: Record<string, number> = {};
  for (const { type, value } of new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(at)) p[type] = Number(value);
  return p as { year: number; month: number; day: number; hour: number; minute: number; second: number };
};

/** The hands of the clock in a zone. */
export const wallClock = parts;

/** Minutes ahead of UTC at that moment. */
export function zoneOffset(zone: string, at: Date): number {
  const p = parts(zone, at);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at.getTime()) / 60_000);
}

/** The moment when clocks in `zone` show this time, on the date it is there now. */
export function momentAt(zone: string, hour: number, minute: number, now: Date): Date {
  const p = parts(zone, now);
  const wall = Date.UTC(p.year, p.month - 1, p.day, hour, minute);
  let t = wall - zoneOffset(zone, now) * 60_000;
  t = wall - zoneOffset(zone, new Date(t)) * 60_000; // again, in case the clocks change in between
  return new Date(t);
}

/** "5 hours 30 minutes ahead", from one zone to another. */
export function difference(from: string, to: string, at: Date): string {
  const d = zoneOffset(to, at) - zoneOffset(from, at);
  if (d === 0) return 'the same time';
  const h = Math.floor(Math.abs(d) / 60);
  const m = Math.abs(d) % 60;
  const text = [h && `${h} hour${h === 1 ? '' : 's'}`, m && `${m} minutes`].filter(Boolean).join(' ');
  return `${text} ${d > 0 ? 'ahead' : 'behind'}`;
}

/** Yesterday, today or tomorrow there, compared with here. */
export function dayWord(from: string, to: string, at: Date): string {
  const a = parts(from, at);
  const b = parts(to, at);
  const d = Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
  return d === 0 ? 'same day' : d > 0 ? 'the day after' : 'the day before';
}

const here = (): Place => ({ name: `${zoneCity(hereZone())} (you)`, zone: hereZone() });

export function readTime(input: string, now = new Date()): TimeQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').replace(/^(?:what'?s|what is|show me|tell me) /, '').replace(/^the /, '');
  if (/^(?:(?:current |local )?time|what time is it|clock|now|time zones?|world clock)(?: (?:now|right now|here|please))?$/.test(s)) return { kind: 'here' };

  let m = /^(?:time )?difference between (.+) and (.+)$/.exec(s) ?? /^time (?:difference )?(?:from )?(.+) to (.+)$/.exec(s);
  if (m) {
    const [from, to] = [placeQuery(m[1]).known, placeQuery(m[2]).known];
    if (from && to) return { kind: 'between', from, to };
  }

  m = /^(?:(?:current |local )?time|what time is it|clock) (?:is it )?(?:right now )?(?:in|at|for)(?: (.*))?$/.exec(s);
  if (m) {
    const text = (m[1] ?? '').replace(/ (?:now|right now)$/, '');
    return text.length < 2 ? { kind: 'here' } : { kind: 'place', place: placeQuery(text) };
  }

  // time Tokyo · Tokyo time
  m = /^time (.+)$/.exec(s) ?? /^(.+) time$/.exec(s);
  if (m && exactPlace(m[1])) return { kind: 'place', place: placeQuery(m[1]) };

  // 3pm London in Tokyo · 15:30 in New York
  m = /^(\d{1,2})(?:[:.](\d{2}))? ?(am|pm)?(?: (?:in )?(.+?))? (?:in|to) (.+)$/.exec(s);
  if (m && (m[3] || (m[2] && s.includes(':')))) {
    let hour = Number(m[1]);
    const minute = Number(m[2] ?? 0);
    if (minute > 59 || hour > 23 || (m[3] && (hour < 1 || hour > 12))) return null;
    if (m[3]) hour = (hour % 12) + (m[3] === 'pm' ? 12 : 0);
    const from = m[4] ? exactPlace(m[4].replace(/ time$/, '')) : here();
    const to = placeQuery(m[5]).known;
    if (from && to) return { kind: 'convert', at: momentAt(from.zone, hour, minute, now), from, to };
  }
  return null;
}
