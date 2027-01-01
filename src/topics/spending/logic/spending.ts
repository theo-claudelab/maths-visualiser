import { dateOf, dayOf } from '@/core/log';
import { LOCALE, by } from '@/core/region';
import { storedList } from '@/core/stored';
import { readDate } from '@/topics/dates/logic/dates';

export const KINDS = {
  food: { name: 'Food', icon: '🍔', words: 'lunch|dinner|breakfast|brunch|food|snacks?|coffee|pizza|burgers?|tacos?|sushi|boba|ice cream|groceries|grocery|restaurant|chipotle|mcdonald|starbucks|wendy|taco bell|chick-fil-a|subway sandwich|doordash|uber eats|candy|drinks?|soda|tea|sandwich|fries|donuts?|bagels?|noodles|ramen|cookies?|cake|chips' },
  out: { name: 'Going out', icon: '🎟️', words: 'movies?|cinema|concert|tickets?|bowling|arcade|games? night|party|museum|zoo|theme park|six flags|festival|mini golf|skating' },
  fun: { name: 'Games and apps', icon: '🎮', words: 'games?|robux|v-?bucks|steam|xbox|playstation|ps5|nintendo|netflix|spotify|hulu|disney|youtube|subscription|app|skin' },
  clothes: { name: 'Clothes', icon: '👕', words: 'clothes|clothing|shirts?|t-?shirts?|hoodies?|jeans|pants|shoes|sneakers|jordans|socks|jacket|coat|hat|dress|shorts|sweater' },
  travel: { name: 'Getting around', icon: '🚌', words: 'gas|petrol|uber|lyft|bus|train|subway|taxi|parking|fare|metro|toll|flight|car' },
  school: { name: 'School', icon: '🎒', words: 'school|books?|notebooks?|pens?|pencils?|supplies|calculator|textbook|backpack|tuition|field trip' },
  home: { name: 'Home and bills', icon: '🏠', words: 'rent|phone|bill|electric(?:ity)?|internet|wi-?fi|furniture|laundry|insurance|toilet paper|soap|cleaning' },
  self: { name: 'Looking after yourself', icon: '🧴', words: 'hair ?cut|makeup|shampoo|skincare|gym|medicine|pharmacy|doctor|dentist|deodorant|barber|nails' },
  gifts: { name: 'Gifts', icon: '🎁', words: 'gifts?|presents?|birthday|donation|charity|flowers|card' },
  other: { name: 'Everything else', icon: '🛍️', words: '' },
} as const;
export type Kind = keyof typeof KINDS;
/** Whichever kind has the longest word that's in it: "movie snacks" is a close call, "gas" isn't "Vegas". */
export function kindOf(what: string): Kind {
  let found: { kind: Kind; n: number } = { kind: 'other', n: 0 };
  for (const [kind, { words }] of Object.entries(KINDS)) {
    const m = words && new RegExp(`\\b(?:${words})(?:s|'s)?\\b`, 'i').exec(what);
    if (m && m[0].length > found.n) found = { kind: kind as Kind, n: m[0].length };
  }
  return found.kind;
}

export interface Spent { id: string; day: number; amount: number; what: string; kind: Kind; at: number }
export const spent = storedList<Spent>('spending', []);
export interface Limit { amount: number; every: 'week' | 'month' }
/** A list of none or one. */
export const limits = storedList<Limit>('spending-limit', []);

export type SpendQuery =
  | { kind: 'add'; amount: number; what: string; day: number }
  | { kind: 'list'; every: 'week' | 'month'; about: string | null }
  | { kind: 'limit'; amount: number; every: 'week' | 'month' };
const MONEY = '[$£€]?(\\d[\\d,]*(?:\\.\\d{1,2})?)(?: (?:dollars?|bucks|pounds|quid))?';
const WHEN = '(?:,? ((?:today|yesterday|last night)|(?:on |last )?(?:sun|mon|tues|wednes|thurs|fri|satur)day))?';
const amount = (s: string) => Number(s.replace(/,/g, ''));
export function readSpending(input: string, now = new Date()): SpendQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  if (/^(?:my |track |show |see )*(?:spending|expenses?)(?: tracker)?$/i.test(s)) return { kind: 'list', every: 'week', about: null };
  let m = /^(?:my )?(?:spending|expenses)(?: this)? (week|month)$/i.exec(s);
  if (m) return { kind: 'list', every: m[1].toLowerCase() as 'week', about: null };
  m = /^(?:how much (?:have|did) i spen[dt]|what (?:have|did) i spen[dt]|(?:my )?spending)(?: (?:on|for) (.+?))?(?: (?:this|so far this|in the last) (week|month))?$/i.exec(s);
  if (m) return { kind: 'list', every: (m[2]?.toLowerCase() as 'week') ?? 'week', about: m[1] ?? null };
  m = new RegExp(`^(?:my |set (?:an? |my )?)?spending (?:limit|budget|goal)(?: (?:of|to|is))?:? ${MONEY} ?(?:an?|per|every|each|\\/) ?(week|month)$`, 'i').exec(s);
  if (m && amount(m[1]) > 0) return { kind: 'limit', amount: amount(m[1]), every: m[2].toLowerCase() as 'week' };
  const a = new RegExp(`^(?:i )?(?:just )?(?:spent|spend|paid) ${MONEY} (?:on|for|at) (.+?)${WHEN}$`, 'i').exec(s);
  const b = a ? null : new RegExp(`^(?:i )?(?:just )?(?:bought|got) (.+?) for [$£€]?(\\d[\\d,]*(?:\\.\\d{1,2})?)(?: (?:dollars?|bucks|pounds|quid))?${WHEN}$`, 'i').exec(s);
  const hit = a ? { n: a[1], what: a[2], when: a[3] } : b && { n: b[2], what: b[1], when: b[3] };
  if (!hit || !(amount(hit.n) > 0) || amount(hit.n) > 1e7) return null;
  const when = hit.when?.toLowerCase().replace(/^(?:on|last) (?=\w+day)/, '').replace('last night', 'yesterday');
  const day = when ? dayOf(readDate(when, now, 'last')?.date ?? now) : dayOf(now);
  const what = hit.what.replace(/^(?:an?|some|the|my) /i, '');
  return { kind: 'add', amount: amount(hit.n), what: what[0].toUpperCase() + what.slice(1, 80), day };
}
export const addSpent = (q: { amount: number; what: string; day: number }, kind = kindOf(q.what)) => {
  const x: Spent = { id: crypto.randomUUID(), day: q.day, amount: q.amount, what: q.what, kind, at: Date.now() };
  spent.set([x, ...spent.get()].sort(newest).slice(0, 3000));
  return x;
};
export const newest = (a: Spent, b: Spent) => b.day - a.day || b.at - a.at;

/** The first day of the week (Sunday, or Monday in Britain) or month with this day in it. */
export function startOf(day: number, every: 'week' | 'month'): number {
  const d = dateOf(day);
  return every === 'month' ? day - d.getDate() + 1 : day - ((d.getDay() + by(0, 6)) % 7);
}
const back = (from: number, every: 'week' | 'month') => startOf(from - 1, every);
export const total = (list: Spent[]) => Math.round(list.reduce((a, x) => a + x.amount, 0) * 100) / 100;
export const between = (list: Spent[], from: number, to: number) => list.filter((x) => x.day >= from && x.day <= to);
export interface Period { from: number; to: number; sum: number }
/** This week or month and the ones before it, oldest first. */
export function periods(list: Spent[], today: number, every: 'week' | 'month', n: number): Period[] {
  const out: Period[] = [];
  let [from, to] = [startOf(today, every), today];
  for (let i = 0; i < n; i++) {
    out.unshift({ from, to, sum: total(between(list, from, to)) });
    [to, from] = [from - 1, back(from, every)];
  }
  return out;
}
export const byKind = (list: Spent[]) =>
  (Object.keys(KINDS) as Kind[]).map((kind) => ({ kind, sum: total(list.filter((x) => x.kind === kind)) })).filter((k) => k.sum > 0).sort((a, b) => b.sum - a.sum);
export const about = (list: Spent[], text: string | null) => {
  const t = text?.toLowerCase().trim();
  if (!t) return list;
  const kind = (Object.keys(KINDS) as Kind[]).find((k) => KINDS[k].name.toLowerCase() === t || k === t);
  return list.filter((x) => (kind ? x.kind === kind : x.what.toLowerCase().includes(t.replace(/s$/, ''))));
};
export const cash = (v: number) => v.toLocaleString(LOCALE, { style: 'currency', currency: by('USD', 'GBP') }).replace(/\.00$/, '');
