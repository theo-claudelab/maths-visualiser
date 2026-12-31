import { LOCALE } from '@/core/region';
import { hereZone, placeQuery, zoneCity } from '@/core/live/places';
import type { Place } from '@/core/live/places';
import { zoneOffset } from '@/topics/time/logic/time';

export interface ClocksQuery {
  place: Place;
  /** Asked about one way in particular. */
  way: 'forward' | 'back' | null;
}
export interface Change {
  at: Date;
  /** Minutes the clocks move: 60 is forward an hour. */
  by: number;
}

export function readClocks(input: string): ClocksQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const m = /^(?:when (?:do|will|does|are|is) )?(?:the )?(?:next )?(?:clocks?|daylight saving(?:s)?(?: time)?)(?: (changes?|changing|go(?:es|ing)? (?:back(?:wards?)?|forwards?)|starts?|ends?))?(?: (?:in|for) (.+?))?(?: (?:next|this year|next year))?$/.exec(s);
  // "clock" on its own is the time
  if (!m || (!m[1] && !/daylight/.test(s))) return null;
  const way = /back|end/.test(m[1] ?? '') ? 'back' : /forward|start/.test(m[1] ?? '') ? 'forward' : null;
  if (!m[2]) return { place: { name: zoneCity(hereZone()), zone: hereZone() }, way };
  const place = placeQuery(m[2]).known;
  return place && { place, way };
}

const DAY = 86_400_000;
/** The next two times the clocks change there, to the minute. None if they don't. */
export function changes(zone: string, from: Date): Change[] {
  const out: Change[] = [];
  let a = from.getTime();
  let before = zoneOffset(zone, from);
  for (let i = 0; i < 400 && out.length < 2; i++) {
    const b = a + DAY;
    const after = zoneOffset(zone, new Date(b));
    if (after !== before) {
      let [lo, hi] = [a, b];
      while (hi - lo > 1000) {
        const mid = Math.floor((lo + hi) / 2);
        if (zoneOffset(zone, new Date(mid)) === before) lo = mid;
        else hi = mid;
      }
      // Changes happen on a whole minute
      out.push({ at: new Date(Math.round(hi / 60_000) * 60_000), by: after - before });
      before = after;
    }
    a = b;
  }
  return out;
}
/** What the clocks there say just before and just after a change. */
export function faces(zone: string, c: Change): [string, string] {
  const face = (offset: number) => new Date(c.at.getTime() + offset * 60_000).toLocaleTimeString(LOCALE, { timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: true });
  const after = zoneOffset(zone, c.at);
  return [face(after - c.by), face(after)];
}
