import { getJson } from '@/core/live/useRemote';
import type { Location } from '@/core/live/places';
import { uk } from '@/core/region';
import { settleSpot } from '@/topics/weather/logic/weather';
import type { Spot } from '@/topics/weather/logic/weather';

export interface AirQuery { about: 'air' | 'uv' | 'pollen'; place: string | null }
export function readAir(input: string): AirQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  const WHEN = '(?: (?:today|now|right now|tonight|tomorrow|outside|here))*';
  const m = new RegExp(`^(?:what(?:'s| is) |how(?:'s| is) )?(?:the )?(air quality|aqi|air pollution|pollution|smog|uv(?: index)?|pollen(?: count)?)(?: index| level| forecast)?${WHEN}(?: (?:in|at|for|near) (.{2,40}?))?${WHEN}$`).exec(s) ?? new RegExp(`^(?!what|how|the |is |define )([a-z][a-z .'-]{2,30}) (air quality|aqi|uv index|pollen count)${WHEN}$`).exec(s)?.map((x, i, a) => (i === 1 ? a[2] : i === 2 ? a[1] : x));
  if (m) return { about: /uv/.test(m[1]) ? 'uv' : /pollen/.test(m[1]) ? 'pollen' : 'air', place: m[2] && m[2] !== 'me' ? m[2] : null };
  if (/^do i need sun ?(?:screen|block|cream)(?: today| now)?$/.test(s)) return { about: 'uv', place: null };
  return /^(?:is the air (?:ok|okay|safe|bad|good|clean)(?: (?:today|outside|to breathe))*|is it smoky(?: outside| today)?)$/.test(s) ? { about: 'air', place: null } : null;
}

/** Up to this number, it's called this. */
export interface Band { to: number; name: string; color: string; says: string }
const [GREEN, YELLOW, ORANGE, RED, PURPLE, MAROON] = ['#22a559', '#d9a400', '#e8731a', '#d92d3a', '#8e3fb5', '#7a1f35'];
/** America's index goes to 500, Europe's to about 100, and they don't line up. */
export const AIR: Band[] = uk
  ? [{ to: 20, name: 'Good', color: GREEN, says: 'Fine for everything outside.' }, { to: 40, name: 'Fair', color: YELLOW, says: 'Fine for nearly everyone.' }, { to: 60, name: 'Moderate', color: ORANGE, says: 'If you have asthma, take it easier outside.' }, { to: 80, name: 'Poor', color: RED, says: 'Cut down on hard exercise outside, more so with asthma.' }, { to: 100, name: 'Very poor', color: PURPLE, says: 'Better to exercise inside today.' }, { to: Infinity, name: 'Extremely poor', color: MAROON, says: 'Stay in if you can, with the windows shut.' }]
  : [{ to: 50, name: 'Good', color: GREEN, says: 'Fine for everything outside.' }, { to: 100, name: 'Moderate', color: YELLOW, says: 'Fine for nearly everyone. A few people may notice it.' }, { to: 150, name: 'Unhealthy for some', color: ORANGE, says: 'If you have asthma, take it easier outside.' }, { to: 200, name: 'Unhealthy', color: RED, says: 'Cut down on hard exercise outside, more so with asthma.' }, { to: 300, name: 'Very unhealthy', color: PURPLE, says: 'Better to exercise inside today.' }, { to: Infinity, name: 'Hazardous', color: MAROON, says: 'Stay in if you can, with the windows shut.' }];
export const UV: Band[] = [{ to: 2, name: 'Low', color: GREEN, says: "You don't need sunscreen for a normal day out." }, { to: 5, name: 'Moderate', color: YELLOW, says: 'Put sunscreen on if you’ll be out for a while.' }, { to: 7, name: 'High', color: ORANGE, says: 'Sunscreen and a hat, and some shade around midday.' }, { to: 10, name: 'Very high', color: RED, says: 'You can burn in about 20 minutes. Cover up and top up your sunscreen.' }, { to: Infinity, name: 'Extreme', color: PURPLE, says: 'You can burn in minutes. Stay out of the midday sun.' }];
export const bandOf = (bands: Band[], v: number) => bands.find((b) => Math.round(v) <= b.to)!;
/** Where a value sits along a bar made of equal bands, from 0 to 1. */
export function along(bands: Band[], v: number): number {
  const i = bands.indexOf(bandOf(bands, v));
  const from = i ? bands[i - 1].to : 0;
  const to = Number.isFinite(bands[i].to) ? bands[i].to : from * 1.6;
  return (i + Math.min(1, Math.max(0, (v - from) / (to - from)))) / bands.length;
}

interface Raw {
  timezone: string;
  current: { time: string } & Record<string, number | null | string>;
  hourly: { time: string[] } & Record<string, (number | null)[] | string[]>;
}
export interface Air {
  at: Location;
  now: number | null;
  uv: number;
  parts: { name: string; about: string; value: number }[];
  pollen: { name: string; value: number }[];
  hours: { time: string; air: number | null; uv: number }[];
  start: number;
}
const INDEX = uk ? 'european_aqi' : 'us_aqi';
const PARTS: [string, string, string][] = [['pm2_5', 'Fine dust (PM2.5)', 'Smoke and car fumes'], ['pm10', 'Dust (PM10)', 'Dust and pollen'], ['ozone', 'Ozone', 'Made by sun on car fumes'], ['nitrogen_dioxide', 'Nitrogen dioxide', 'Mostly from traffic']];
/** Only measured in Europe. */
const POLLEN: [string, string][] = [['grass_pollen', 'Grass'], ['birch_pollen', 'Birch'], ['alder_pollen', 'Alder'], ['ragweed_pollen', 'Ragweed'], ['mugwort_pollen', 'Mugwort'], ['olive_pollen', 'Olive']];
export async function fetchAir(spot: Spot, signal: AbortSignal): Promise<Air> {
  const at = await settleSpot(spot, signal);
  const r = await getJson<Raw>(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${at.latitude}&longitude=${at.longitude}&timezone=auto&forecast_days=3&current=${[INDEX, ...PARTS.map((p) => p[0]), ...POLLEN.map((p) => p[0]), 'uv_index'].join()}&hourly=${INDEX},uv_index`, signal);
  return readAirAt({ ...at, zone: r.timezone }, r);
}
export function readAirAt(at: Location, { current: c, hourly: h }: Raw): Air {
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  const some = (list: [string, ...string[]][]) => list.flatMap(([k, name, about]) => { const value = n(c[k]); return value === null ? [] : [{ name, about: about ?? '', value }]; });
  return {
    at, now: n(c[INDEX]), uv: n(c.uv_index) ?? 0, parts: some(PARTS), pollen: some(POLLEN).map(({ name, value }) => ({ name, value })).sort((a, b) => b.value - a.value),
    hours: h.time.map((time, i) => ({ time, air: n(h[INDEX][i]), uv: n(h.uv_index[i]) ?? 0 })),
    start: Math.max(0, h.time.findIndex((t) => t.slice(0, 13) >= c.time.slice(0, 13))),
  };
}
/** Grains in a cubic meter of air, in words. */
export const pollenWord = (v: number) => (v < 1 ? 'None' : v < 20 ? 'Low' : v < 50 ? 'Moderate' : v < 150 ? 'High' : 'Very high');
