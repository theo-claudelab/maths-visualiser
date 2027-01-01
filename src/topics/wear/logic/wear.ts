import { storedList } from '@/core/stored';
import type { Weather } from '@/topics/weather/logic/weather';

export interface WearQuery { place: string | null; /** Days from today. */ day: 0 | 1; about: 'umbrella' | 'coat' | 'shorts' | null }
export function readWear(input: string): WearQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  const WHEN = '(?: (today|tonight|tomorrow|outside|now|right now|to school(?: today| tomorrow)?))?';
  const IN = '(?: in (.{2,40}?))?';
  const thing = '(umbrella|(?:rain ?|winter )?(?:coat|jacket)|hoodie|sweater|hat|gloves|scarf|shorts|boots)';
  const m = new RegExp(`^(?:what (?:should|do|can|shall) i wear|what to wear|(?:help me pick an )?outfit(?: for)?|how should i dress)${WHEN}${IN}${WHEN}$`).exec(s);
  if (m) return { day: /tomorrow/.test(`${m[1]} ${m[3]}`) ? 1 : 0, place: m[2] ?? null, about: null };
  const n = new RegExp(`^(?:do i need|should i (?:wear|bring|take)|will i need|is it|can i wear) (?:an? |my |some )?${thing}(?: weather)?${WHEN}${IN}${WHEN}$`).exec(s) ?? new RegExp(`^${thing} weather${WHEN}${IN}${WHEN}$`).exec(s);
  return n && { day: /tomorrow/.test(`${n[2]} ${n[4]}`) ? 1 : 0, place: n[3] ?? null, about: /umbrella|rain/.test(n[1]) ? 'umbrella' : n[1] === 'shorts' ? 'shorts' : 'coat' };
}

/** How many degrees (C) warmer or colder it feels to you than to most people. A list of none or one. */
export const feels = storedList<number>('wear-feel', []);
export const feelOf = (l: number[]) => Math.max(-6, Math.min(6, Number(l[0]) || 0));

export type Top = 'tshirt' | 'long' | 'hoodie' | 'jacket' | 'coat' | 'puffer';
export interface Outfit {
  top: Top;
  legs: 'shorts' | 'pants' | 'warm';
  hat: 'none' | 'sun' | 'beanie';
  scarf: boolean;
  gloves: boolean;
  boots: boolean;
  rain: 'no' | 'maybe' | 'yes';
  snow: boolean;
  shades: boolean;
  /** In C, as it'll feel to you over the hours that matter. */
  low: number;
  high: number;
  rainAt: string | null;
  says: string;
  why: string[];
}
const TOPS: Record<Top, string> = { tshirt: 'a T-shirt', long: 'a long-sleeved shirt', hoodie: 'a hoodie or sweater', jacket: 'a jacket', coat: 'a warm coat', puffer: 'your warmest coat' };
/** What the day calls for, from now (or 7 in the morning) until 9 at night. */
export function dress(w: Weather, day: 0 | 1, feel: number): Outfit {
  const date = w.days[Math.min(day, w.days.length - 1)].date;
  const all = w.hours.filter((h, i) => h.time.startsWith(date) && Number(h.time.slice(11, 13)) <= 21 && (day ? Number(h.time.slice(11, 13)) >= 7 : i >= w.start));
  // Late in the evening there's only now
  const hours = all.length ? all : [w.hours[w.start]];
  const temps = hours.map((h) => h.feels + feel);
  const [low, high] = [Math.min(...temps), Math.max(...temps)];
  // Colder parts count for more: it's easier to take a layer off than to go without
  const t = low * 0.6 + high * 0.4;
  const top: Top = t >= 22 ? 'tshirt' : t >= 17 ? 'long' : t >= 11 ? 'hoodie' : t >= 5 ? 'jacket' : t >= -4 ? 'coat' : 'puffer';
  const isSnow = (c: number) => (c >= 71 && c <= 77) || c === 85 || c === 86;
  const wet = hours.filter((h) => h.code >= 51 || h.rain >= 30);
  const rainy = wet.filter((h) => !isSnow(h.code));
  const chance = Math.max(0, ...rainy.map((h) => h.rain));
  const snow = hours.some((h) => isSnow(h.code) && h.rain >= 30);
  const rain = chance >= 55 ? 'yes' : chance >= 30 ? 'maybe' : 'no';
  const sunny = hours.filter((h) => h.day && h.code <= 2).length >= 2;
  const uv = w.days[Math.min(day, w.days.length - 1)].uv;
  const legs = low >= 20 ? 'shorts' : low < -6 ? 'warm' : 'pants';
  const windy = Math.max(...hours.map((h) => h.wind)) >= 35;
  const out: Outfit = { top, legs, hat: t < 2 ? 'beanie' : sunny && uv >= 6 && t > 18 ? 'sun' : 'none', scarf: t < -1, gloves: t < 1, boots: snow, rain, snow, shades: sunny && uv >= 3, low, high, rainAt: rainy[0]?.time ?? null, says: '', why: [] };
  const extras = [legs === 'shorts' && top === 'tshirt' && 'shorts', out.hat === 'beanie' && 'a hat', out.gloves && 'gloves', out.scarf && 'a scarf', snow && 'boots'].filter((x): x is string => !!x);
  out.says = `Wear ${list([TOPS[top], ...extras])}${rain === 'yes' ? ', and take an umbrella' : ''}.`;
  if (high - low >= 8) out.why.push('It changes a lot through the day, so go for layers.');
  if (windy) out.why.push(rain === 'yes' ? 'It’s windy, so a hood will do better than an umbrella.' : 'It’s windy, so something the wind can’t get through helps.');
  if (out.hat === 'sun' || out.shades) out.why.push(uv >= 6 ? 'The sun’s strong: sunscreen and sunglasses too.' : 'Bright enough for sunglasses.');
  return out;
}
const list = (x: string[]) => (x.length < 2 ? x[0] : `${x.slice(0, -1).join(', ')} and ${x.at(-1)}`);
/** A straight answer to "do I need…". */
export function verdict(o: Outfit, about: NonNullable<WearQuery['about']>): string {
  if (about === 'umbrella') return o.rain === 'yes' ? 'Yes, take an umbrella' : o.rain === 'maybe' ? 'Maybe. It might rain' : o.snow ? 'No, but it could snow' : 'No, it should stay dry';
  if (about === 'shorts') return o.legs === 'shorts' ? 'Yes, shorts will be fine' : o.high >= 20 ? 'Just about, if it stays warm' : "No, you'll be cold in shorts";
  return o.top === 'tshirt' || o.top === 'long' ? "No, you won't need one" : o.top === 'hoodie' ? 'A hoodie is enough' : o.top === 'puffer' ? 'Yes, your warmest one' : 'Yes, you’ll want one';
}
