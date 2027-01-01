import { exactPlace, geocode, placeQuery, zoneCity, hereZone } from '@/core/live/places';
import type { Location } from '@/core/live/places';
import { getJson } from '@/core/live/useRemote';

/** place: the name to look up, or null for wherever you are. */
export interface WeatherQuery {
  place: string | null;
  /** Where an unfinished name is probably heading ("par" to Paris), if it isn't a place itself. */
  guess?: string;
  /** A day to open on, counting from today (0). Only for days other than today. */
  day?: number;
}
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** Which day is meant, if one is: "tomorrow" is 1. The forecast goes up to 6 days ahead. */
function dayIn(s: string, now: Date): { day: number; rest: string } {
  const m = / ?\b(?:on |this |next )?(tomorrow|weekend|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/.exec(s);
  if (!m) return { day: 0, rest: s };
  const at = m[1] === 'tomorrow' ? 1 : m[1] === 'weekend' ? (now.getDay() === 0 ? 0 : 6 - now.getDay()) : (DAYS.indexOf(m[1]) - now.getDay() + 7) % 7;
  return { day: at, rest: (s.slice(0, m.index) + s.slice(m.index + m[0].length)).trim() };
}
export function readWeather(input: string, now = new Date()): WeatherQuery | null {
  const typed = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const whole = readPlace(typed);
  const { day, rest } = dayIn(typed, now);
  if (rest === typed) return whole;
  const without = /weather|forecast|temperature|rain|snow|sunny|cold|hot|sunrise|sunset/.test(rest) ? readPlace(rest) : null;
  return without && { ...without, ...(day && { day }) };
}
function readPlace(input: string): WeatherQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  // A city on its own: what it's like there now
  const bare = /^[a-z ]{4,}$/.test(s) ? exactPlace(s) : null;
  if (bare) return { place: bare.name };
  const body = s.replace(/^(?:what(?:'s| is) |how(?:'s| is) )?(?:the )?/, '');
  let m = /^(?:weather|forecast|temperature|sunrise|sunset)(?: forecast)?(?: (?:like|today|tomorrow|now|this week|here))*(?: (?:in|at|for|near)(?: (.+))?)?$/.exec(body);
  if (!m) m = /^(?:weather|forecast) (?!in$|at$|for$|near$)([a-z][a-z' -]{2,})$/.exec(body) ?? /^(.+) (?:weather|forecast)$/.exec(body);
  if (!m) m = /^(?:is it|will it) (?:raining|sunny|cold|hot|snowing|rain|snow)(?: (?:today|tomorrow|now))?(?: in (.+))?$/.exec(s);
  if (!m) return null;
  const text = m[1]?.replace(/ (?:today|tomorrow|now|this week)$/, '');
  if (!text || text.length < 2) return { place: null };
  const q = placeQuery(text);
  return q.exact ? { place: q.known!.name } : { place: text, ...(q.known && { guess: q.known.name }) };
}

export interface Weather {
  at: Location;
  now: { temp: number; feels: number; humidity: number; wind: number; code: number; day: boolean; pressure: number };
  /** All seven days, hour by hour. */
  hours: { time: string; temp: number; feels: number; rain: number; wind: number; code: number; day: boolean }[];
  days: { date: string; code: number; min: number; max: number; rain: number; sunrise: string; sunset: string; uv: number }[];
  /** Which hour is now. */
  start: number;
}

interface Raw {
  timezone: string;
  current: { time: string; temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number; wind_speed_10m: number; weather_code: number; is_day: number; surface_pressure: number };
  hourly: { time: string[]; temperature_2m: number[]; apparent_temperature?: number[]; precipitation_probability: (number | null)[]; weather_code: number[]; is_day: number[]; wind_speed_10m: number[] };
  daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: (number | null)[]; sunrise: string[]; sunset: string[]; uv_index_max: (number | null)[] };
}

export type Spot = { place: string; guess?: string } | { latitude: number; longitude: number; name?: string };
/** Now, the next day hour by hour, and the week, from Open-Meteo (free, no key). */
export async function fetchWeather(spot: Spot, signal: AbortSignal): Promise<Weather> {
  const at = await settleSpot(spot, signal);
  const r = await getJson<Raw>(
    `https://api.open-meteo.com/v1/forecast?latitude=${at.latitude}&longitude=${at.longitude}&timezone=auto&forecast_days=7&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day,surface_pressure&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code,is_day,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max`,
    signal,
  );
  return readForecast({ ...at, zone: r.timezone }, r);
}
export const settleSpot = async (spot: Spot, signal: AbortSignal): Promise<Location> => ('place' in spot ? find(spot, signal) : { ...spot, name: spot.name ?? 'Your location', region: '', zone: hereZone() });
async function find({ place, guess }: { place: string; guess?: string }, signal: AbortSignal): Promise<Location> {
  if (!guess) return geocode(place, signal);
  const hit = await geocode(place, signal).catch(() => null);
  return hit?.name.toLowerCase() === place ? hit : geocode(guess, signal);
}
export function readForecast(at: Location, r: Raw): Weather {
  const { current: c, hourly: h, daily: d } = r;
  // Times are local to the place, as text, so they compare as text
  const from = Math.max(0, h.time.findIndex((t) => t.slice(0, 13) >= c.time.slice(0, 13)));
  return {
    at,
    now: { temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m, wind: c.wind_speed_10m, code: c.weather_code, day: !!c.is_day, pressure: c.surface_pressure },
    start: from,
    hours: h.time.map((time, i) => ({ time, temp: h.temperature_2m[i], feels: h.apparent_temperature?.[i] ?? h.temperature_2m[i], rain: h.precipitation_probability[i] ?? 0, wind: h.wind_speed_10m[i], code: h.weather_code[i], day: !!h.is_day[i] })),
    days: d.time.map((date, i) => ({ date, code: d.weather_code[i], min: d.temperature_2m_min[i], max: d.temperature_2m_max[i], rain: d.precipitation_probability_max[i] ?? 0, sunrise: d.sunrise[i], sunset: d.sunset[i], uv: d.uv_index_max[i] ?? 0 })),
  };
}
export const homeCity = () => zoneCity(hereZone());

/** WMO weather codes. */
export function describe(code: number, day = true): [icon: string, text: string] {
  if (code === 0) return [day ? '☀️' : '🌙', 'Clear'];
  if (code <= 2) return [day ? '🌤️' : '☁️', code === 1 ? 'Mostly clear' : 'Partly cloudy'];
  if (code === 3) return ['☁️', 'Overcast'];
  if (code <= 48) return ['🌫️', 'Fog'];
  if (code <= 57) return ['🌦️', 'Drizzle'];
  if (code <= 67) return ['🌧️', code >= 66 ? 'Freezing rain' : 'Rain'];
  if (code <= 77) return ['🌨️', 'Snow'];
  if (code <= 82) return ['🌧️', 'Showers'];
  if (code <= 86) return ['🌨️', 'Snow showers'];
  return ['⛈️', 'Thunderstorms'];
}
