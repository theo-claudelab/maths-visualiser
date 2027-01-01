/**
 * What an alert watches for, and deciding when it's happened. The server uses this too, so it brings nothing else
 * in, and everything that comes from outside is passed to it.
 */
export type Watch =
  | { kind: 'price'; symbol: string; name: string; way: 'above' | 'below'; at: number }
  /** So many percent in one day. */
  | { kind: 'move'; symbol: string; name: string; way: 'up' | 'down' | 'either'; by: number }
  | { kind: 'game'; team: string; name: string; when: 'start' | 'end'; every: boolean }
  /** Temperatures are in °C; `f` says how to show them. `date` is the one day it's about, or null for every morning. */
  | { kind: 'sky'; place: string; lat: number; lon: number; zone: string; what: 'rain' | 'snow' | 'hot' | 'cold'; at: number | null; f: boolean; date: string | null };
export interface Alert {
  id: string;
  watch: Watch;
  made: number;
  /** When it went off, and what it said. One that repeats stays on. */
  last?: { at: number; text: string };
  over?: boolean;
  /** What it's already told you about, so it doesn't say it twice. */
  told?: string;
  /** The game it's waiting for the end of. */
  game?: { id: string; at: number };
}
export interface Price { price: number; before: number | null; at: number; currency: string }
export interface Match { id: string; home: { id: string; name: string; score: number | null }; away: { id: string; name: string; score: number | null }; at: number | null; over: boolean; off: boolean }
export interface Day { date: string; max: number; min: number; rain: number; snow: number }
export interface Seen {
  price(symbol: string): Price | null;
  /** The games coming up for a team. */
  next(team: string): Match[] | null;
  match(id: string): Match | null;
  days(w: { lat: number; lon: number; zone: string }): Day[] | null;
}
/** What to send, and how the alert is afterwards. Nothing to send if it's only remembering something. */
export interface Outcome { alert: Alert; send: { title: string; body: string; q: string } | null }

const MIN = 60_000;
const HOUR = 60 * MIN;
const money = (v: number, currency: string) => {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency === 'GBp' ? 'GBP' : currency, maximumFractionDigits: v < 1 ? 4 : 2 }).format(currency === 'GBp' ? v / 100 : v);
  } catch {
    return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
};
/** The date and hour it is somewhere. */
export function localTime(zone: string, now: number): { date: string; hour: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
export const nextDate = (date: string, by = 1) => new Date(Date.parse(`${date}T12:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);

export const LIKELY = 50; // % chance that counts as going to rain
function sky(w: Extract<Watch, { kind: 'sky' }>, d: Day, when: string): string | null {
  const deg = (c: number) => `${Math.round(w.f ? c * 1.8 + 32 : c)}°`;
  if (w.what === 'snow') return d.snow > 0 && d.rain >= LIKELY ? `Snow is likely in ${w.place} ${when}: a ${d.rain}% chance, about ${w.f ? `${Math.max(0.1, d.snow / 2.54).toFixed(1)} in` : `${d.snow.toFixed(1)} cm`}.` : null;
  if (w.what === 'rain') return d.rain >= LIKELY ? `${d.snow > 0 ? 'Snow or rain' : 'Rain'} is likely in ${w.place} ${when}: a ${d.rain}% chance.` : null;
  if (w.at === null) return null;
  if (w.what === 'hot') return d.max >= w.at ? `${w.place} will get up to ${deg(d.max)} ${when}.` : null;
  return d.min <= w.at ? `${w.place} will get down to ${deg(d.min)} ${when}.` : null;
}

/** Looks at one alert. Null if there's nothing new. */
export function check(a: Alert, seen: Seen, now: number): Outcome | null {
  if (a.over) return null;
  const w = a.watch;
  const say = (title: string, body: string, q: string, over: boolean, told?: string): Outcome => ({ alert: { ...a, last: { at: now, text: body }, over, ...(told !== undefined && { told }), game: undefined }, send: { title, body, q } });
  if (w.kind === 'price') {
    const p = seen.price(w.symbol);
    if (!p || !(w.way === 'above' ? p.price >= w.at : p.price <= w.at)) return null;
    return say(`${w.name} is at ${money(p.price, p.currency)}`, `It's ${w.way === 'above' ? 'reached' : 'dropped to'} the ${money(w.at, p.currency)} you asked about.`, `${w.name} ${w.symbol.endsWith('-USD') ? 'price' : 'stock'}`, true);
  }
  if (w.kind === 'move') {
    const p = seen.price(w.symbol);
    // A move from before the alert was made is old news
    if (!p?.before || p.at * 1000 < a.made) return null;
    const by = (p.price / p.before - 1) * 100;
    if (!(w.way === 'up' ? by >= w.by : w.way === 'down' ? by <= -w.by : Math.abs(by) >= w.by)) return null;
    return say(`${w.name} is ${by > 0 ? 'up' : 'down'} ${Math.abs(by).toFixed(1)}% today`, `It's now at ${money(p.price, p.currency)}.`, `${w.name} ${w.symbol.endsWith('-USD') ? 'price' : 'stock'}`, true);
  }
  if (w.kind === 'game') {
    const q = `${w.name} score`;
    const versus = (m: Match) => `${m.away.name} at ${m.home.name}`;
    if (w.when === 'start') {
      const g = seen.next(w.team)?.find((m) => m.at !== null && !m.off && m.at - now < 20 * MIN && now - m.at < 30 * MIN && m.id !== a.told);
      if (!g) return null;
      const mins = Math.round((g.at! - now) / MIN);
      return say(mins > 1 ? `${w.name} play in ${mins} minutes` : `The ${w.name} game is starting`, `${versus(g)}.`, q, !w.every, g.id);
    }
    if (!a.game) {
      const g = seen.next(w.team)?.find((m) => m.at !== null && !m.off && m.at > now - 3 * HOUR && m.id !== a.told);
      return g ? { alert: { ...a, game: { id: g.id, at: g.at! } }, send: null } : null;
    }
    if (now - a.game.at < 1.5 * HOUR) return null;
    const g = seen.match(a.game.id);
    // Called off, or the result never turned up: wait for the one after
    if (g?.off || now - a.game.at > 18 * HOUR) return { alert: { ...a, told: a.game.id, game: undefined }, send: null };
    if (!g?.over || g.home.score === null || g.away.score === null) return null;
    const [us, them] = g.home.id === w.team ? [g.home, g.away] : [g.away, g.home];
    const how = us.score! > them.score! ? 'won' : us.score! < them.score! ? 'lost' : 'drew';
    return say(`${w.name} ${how} ${us.score}–${them.score}`, `${g.away.name} ${g.away.score}, ${g.home.name} ${g.home.score}. Final.`, q, !w.every, g.id);
  }
  const here = localTime(w.zone, now);
  const q = `weather in ${w.place}`;
  if (w.date) {
    // The day's come and it was never likely: nothing to say
    if (here.date >= w.date) return { alert: { ...a, over: true }, send: null };
    if (here.hour < 17 || nextDate(here.date) !== w.date) return null;
    const d = seen.days(w)?.find((x) => x.date === w.date);
    const text = d && sky(w, d, 'tomorrow');
    return text ? say(`Tomorrow in ${w.place}`, text, q, true) : null;
  }
  if (here.hour < 7 || here.hour > 12 || a.told === here.date) return null;
  const d = seen.days(w)?.find((x) => x.date === here.date);
  if (!d) return null;
  const text = sky(w, d, 'today');
  return text ? say(`Today in ${w.place}`, text, q, false, here.date) : { alert: { ...a, told: here.date }, send: null };
}

const str = (x: unknown, most: number): x is string => typeof x === 'string' && x.length > 0 && x.length <= most;
const num = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const one = <T extends string>(x: unknown, of: readonly T[]): x is T => of.includes(x as T);
const tidy = (s: string) => s.replace(/[\p{C}<>]/gu, '').trim();
/** Alerts are sent in by browsers, so each is rebuilt from the parts that make sense, or turned away. */
export function readAlertData(x: unknown): Alert | null {
  const a = x as Alert | null;
  const w = a?.watch as Record<string, unknown> | undefined;
  if (!a || !w || !str(a.id, 40) || !/^[\w-]+$/.test(a.id) || !num(a.made, 0, 1e14)) return null;
  const symbol = str(w.symbol, 14) && /^[A-Z0-9.^=-]+$/.test(w.symbol) ? w.symbol : null;
  const name = str(w.name, 60) ? tidy(w.name) : '';
  let watch: Watch | null = null;
  if (w.kind === 'price' && symbol && name && one(w.way, ['above', 'below'] as const) && num(w.at, 1e-9, 1e9)) watch = { kind: 'price', symbol, name, way: w.way, at: w.at };
  else if (w.kind === 'move' && symbol && name && one(w.way, ['up', 'down', 'either'] as const) && num(w.by, 0.1, 100)) watch = { kind: 'move', symbol, name, way: w.way, by: w.by };
  else if (w.kind === 'game' && name && str(w.team, 10) && /^\d+$/.test(w.team) && one(w.when, ['start', 'end'] as const)) watch = { kind: 'game', team: w.team, name, when: w.when, every: w.every === true };
  else if (w.kind === 'sky' && str(w.place, 60) && num(w.lat, -90, 90) && num(w.lon, -180, 180) && str(w.zone, 50) && realZone(w.zone) && one(w.what, ['rain', 'snow', 'hot', 'cold'] as const) && (w.at === null || num(w.at, -90, 70)) && (w.date === null || (str(w.date, 10) && /^\d{4}-\d\d-\d\d$/.test(w.date))))
    watch = { kind: 'sky', place: tidy(w.place), lat: w.lat, lon: w.lon, zone: w.zone, what: w.what, at: w.at as number | null, f: w.f === true, date: w.date as string | null };
  return watch && { id: a.id, watch, made: a.made };
}
function realZone(z: string) {
  try {
    return !!new Intl.DateTimeFormat('en', { timeZone: z });
  } catch {
    return false;
  }
}
