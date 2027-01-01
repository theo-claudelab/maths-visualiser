import type { Weather } from '@/topics/weather/logic/weather';
import { describe } from '@/topics/weather/logic/weather';

export function readDay(input: string): true | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  return /^(?:(?:how(?:'s| is)|what(?:'s| is)|show(?: me)?|plan|see|open) )?my (?:day|morning|afternoon|evening|agenda)(?: look(?:ing|s)?(?: like)?)?(?: today)?$|^(?:good (?:morning|afternoon|evening)|(?:morning|daily|my) (?:briefing|brief|summary)|what(?:'s| is) happening today|what do i have (?:today|on today|to do today)|today at a glance)$/.test(s) ? true : null;
}
export const greeting = (hour: number) => (hour < 4 ? 'Still up?' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');

/** When to expect rain in the rest of today, or null if there isn't any to speak of. `hour` is how to say a time. */
export function rainText(w: Weather, hour: (time: string) => string): string | null {
  const date = w.days[0].date;
  const rest = w.hours.slice(w.start).filter((h) => h.time.startsWith(date));
  const wet = (h: (typeof rest)[number]) => h.rain >= 45 && h.code >= 51;
  const word = (code: number) => (/snow/i.test(describe(code)[1]) ? 'Snow' : 'Rain');
  const i = rest.findIndex(wet);
  if (i < 0) return null;
  const stop = rest.findIndex((h, k) => k > i && !wet(h));
  const what = word(rest[i].code);
  if (i === 0) return stop > 0 ? `${what} until about ${hour(rest[stop].time)}` : `${what} for the rest of today`;
  return `${what} ${rest[i].rain >= 70 ? 'likely' : 'possible'} from about ${hour(rest[i].time)}${stop > 0 ? ` to ${hour(rest[stop].time)}` : ''}`;
}
