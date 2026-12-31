/** Calendar dates are Dates at local midnight; whole-day sums go through UTC so clock changes can't upset them. */
export type DateQuery =
  | { kind: 'today' }
  | { kind: 'date'; date: Date; name: string | null }
  | { kind: 'shift'; date: Date; from: Date; text: string }
  | { kind: 'between'; from: Date; to: Date }
  | { kind: 'age'; born: Date };

export class DateError extends Error {}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const day = (y: number, m: number, d: number) => {
  const x = new Date(2000, m, d);
  x.setFullYear(y, m, d); // the constructor reads years below 100 as 19xx
  return x;
};
export const startOfDay = (d: Date) => day(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => day(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** The 31st plus one month is the last day of that month, not the start of the one after. */
export function addMonths(d: Date, n: number): Date {
  const last = day(d.getFullYear(), d.getMonth() + n + 1, 0);
  return day(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate()));
}
const utc = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
export const daysBetween = (a: Date, b: Date) => Math.round((utc(b) - utc(a)) / 86_400_000);

/** Easter Sunday (the anonymous Gregorian algorithm). */
export function easter(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return day(y, Math.floor(n / 31) - 1, (n % 31) + 1);
}

/** ISO week: weeks start on Monday, and week 1 has the year's first Thursday. */
export function isoWeek(d: Date): number {
  const thursday = addDays(d, 3 - ((d.getDay() + 6) % 7));
  return 1 + Math.floor(daysBetween(day(thursday.getFullYear(), 0, 1), thursday) / 7);
}
export const dayOfYear = (d: Date) => daysBetween(day(d.getFullYear(), 0, 1), d) + 1;
export const daysInYear = (y: number) => daysBetween(day(y, 0, 1), day(y + 1, 0, 1));

/** Whole years, months and days from a to b (a first). */
export function span(a: Date, b: Date): { years: number; months: number; days: number } {
  let months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  if (addMonths(a, months) > b) months--;
  return { years: Math.floor(months / 12), months: months % 12, days: daysBetween(addMonths(a, months), b) };
}
export const plural = (n: number, w: string) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
export function spanText(a: Date, b: Date): string {
  const s = a <= b ? span(a, b) : span(b, a);
  const bits = [s.years && plural(s.years, 'year'), s.months && plural(s.months, 'month'), s.days && plural(s.days, 'day')].filter(Boolean);
  return bits.join(', ') || 'the same day';
}

const FIXED: [RegExp, string, (y: number) => Date][] = [
  [/^(?:christmas|xmas)(?: day)?$/, 'Christmas Day', (y) => day(y, 11, 25)],
  [/^(?:christmas|xmas) eve$/, 'Christmas Eve', (y) => day(y, 11, 24)],
  [/^boxing day$/, 'Boxing Day', (y) => day(y, 11, 26)],
  [/^new year'?s? eve$/, "New Year's Eve", (y) => day(y, 11, 31)],
  [/^(?:the )?new year(?:'?s?(?: day)?)?$/, "New Year's Day", (y) => day(y, 0, 1)],
  [/^halloween$/, 'Halloween', (y) => day(y, 9, 31)],
  [/^valentine'?s?(?: day)?$/, "Valentine's Day", (y) => day(y, 1, 14)],
  [/^(?:bonfire|guy fawkes) night$/, 'Bonfire Night', (y) => day(y, 10, 5)],
  [/^st\.? patrick'?s day$/, "St Patrick's Day", (y) => day(y, 2, 17)],
  [/^pi day$/, 'Pi Day', (y) => day(y, 2, 14)],
  [/^easter(?: sunday)?$/, 'Easter Sunday', easter],
  [/^good friday$/, 'Good Friday', (y) => addDays(easter(y), -2)],
  [/^(?:pancake day|shrove tuesday)$/, 'Pancake Day', (y) => addDays(easter(y), -47)],
];

type Lean = 'next' | 'last';
interface Read { date: Date; name: string | null }

/** Read one date. With no year, take the next one coming up (or the last one gone). */
export function readDate(text: string, now: Date, lean: Lean = 'next'): Read | null {
  const today = startOfDay(now);
  const s = text.trim().replace(/^(?:the|on) /, '');
  const near = (make: (y: number) => Date) => {
    const y = today.getFullYear();
    const d = make(y);
    if (lean === 'next') return d < today ? make(y + 1) : d;
    return d > today ? make(y - 1) : d;
  };
  if (/^(?:today|now)$/.test(s)) return { date: today, name: 'Today' };
  if (s === 'tomorrow') return { date: addDays(today, 1), name: 'Tomorrow' };
  if (s === 'yesterday') return { date: addDays(today, -1), name: 'Yesterday' };

  const withYear = /^(.+?),? (\d{4})$/.exec(s);
  for (const [re, name, make] of FIXED) {
    if (re.test(s)) return { date: near(make), name };
    if (withYear && re.test(withYear[1])) return { date: make(Number(withYear[2])), name: `${name} ${withYear[2]}` };
  }

  let m = /^(next |last |this )?([a-z]+)$/.exec(s);
  const weekday = m && m[2].length >= 3 ? DAYS.findIndex((d) => d === m![2] || d.slice(0, 3) === m![2]) : -1;
  if (m && weekday >= 0) {
    const back = m[1] === 'last ' || (!m[1] && lean === 'last');
    const gap = (weekday - today.getDay() + 7) % 7;
    return { date: addDays(today, back ? gap - 7 : gap || 7), name: null };
  }
  if ((m = /^(next|last) (week|month|year)$/.exec(s))) {
    const n = m[1] === 'next' ? 1 : -1;
    return { date: m[2] === 'week' ? addDays(today, 7 * n) : addMonths(today, m[2] === 'month' ? n : 12 * n), name: null };
  }

  const month = (w: string) => (w.length >= 3 ? MONTHS.findIndex((x) => x === w || x.slice(0, 3) === w || (w === 'sept' && x === 'september')) : -1);
  let y: string | undefined, mo = -1, d = 0;
  if ((m = /^(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]+)\.?(?:,? (\d{4}))?$/.exec(s))) [mo, d, y] = [month(m[2]), Number(m[1]), m[3]];
  else if ((m = /^([a-z]+)\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/.exec(s))) [mo, d, y] = [month(m[1]), Number(m[2]), m[3]];
  else if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) [y, mo, d] = [m[1], Number(m[2]) - 1, Number(m[3])];
  else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) [d, mo, y] = [Number(m[1]), Number(m[2]) - 1, m[3]]; // day first
  else return null;
  if (mo === -1 && /[a-z]/.test(s)) return null;
  if (mo < 0 || mo > 11) throw new DateError('Months go from 1 to 12 (dates are day/month/year).');
  const valid = (x: Date) => x.getMonth() === mo && x.getDate() === d;
  if (d < 1 || !valid(day(y ? Number(y) : 2000, mo, d))) throw new DateError(`${MONTHS[mo][0].toUpperCase()}${MONTHS[mo].slice(1)}${y ? ` ${y}` : ''} doesn't have a day ${d}.`);
  if (y) return { date: day(Number(y), mo, d), name: null };
  // 29 February: keep going to a year that has one
  let date = near((yy) => day(yy, mo, d));
  const step = lean === 'next' ? 1 : -1;
  for (let yy = date.getFullYear(); !valid(date); ) date = day((yy += step), mo, d);
  return { date, name: null };
}

const UNIT = '(day|week|fortnight|month|year)s?';
function shift(from: Date, n: number, unit: string): Date {
  return unit === 'day' ? addDays(from, n) : unit === 'week' ? addDays(from, 7 * n) : unit === 'fortnight' ? addDays(from, 14 * n) : addMonths(from, unit === 'month' ? n : 12 * n);
}

export function readDates(input: string, now = new Date()): DateQuery | null {
  const s = input.trim().toLowerCase().replace(/[’]/g, "'").replace(/[?!]+$/, '').replace(/\s+/g, ' ');
  const today = startOfDay(now);
  if (/^(?:(?:what'?s |what is )?(?:the |today'?s )?(?:date|day)(?: (?:today|is it))?|what (?:day|date) is (?:it|today)(?: today)?|today|(?:what )?week(?: number| is it)?|calendar)$/.test(s)) return { kind: 'today' };

  let m = /^(?:how (?:many|long)(?: days| weeks| months| sleeps)?|days|weeks|months|sleeps|countdown|time)(?: is it| are there| left)? (until|till|til|to|before|since) (.+)$/.exec(s);
  if (m) {
    const r = readDate(m[2], now, m[1] === 'since' ? 'last' : 'next');
    if (r) return { kind: 'date', ...r };
  }

  m = /^(?:age (?:if )?(?:born )?|(?:how old (?:am i|is someone|are you) )?(?:if )?(?:i was |i'm )?born )(?:on |in )?(.+)$/.exec(s);
  if (m) {
    const r = readDate(m[1], now, 'last');
    if (r && r.date > today) throw new DateError("That date hasn't happened yet.");
    if (r) return { kind: 'age', born: r.date };
  }

  const amount = (w: string) => (/^an?$/.test(w) ? 1 : Number(w));
  m = new RegExp(`^(?:what(?:'s| is| was) (?:the date )?)?(\\d{1,5}|an?) ${UNIT} (from now|from today|ago|after|from|before)(?: (.+))?$`).exec(s);
  if (m) {
    const back = m[3] === 'ago' || m[3] === 'before';
    const simple = /now|today|ago/.test(m[3]);
    const base = simple && !m[4] ? { date: today } : !simple && m[4] ? readDate(m[4], now) : null;
    if (base) return { kind: 'shift', from: base.date, date: shift(base.date, amount(m[1]) * (back ? -1 : 1), m[2]), text: `${m[1]} ${m[2]}${amount(m[1]) === 1 ? '' : 's'} ${back ? 'before' : 'after'}` };
  }
  m = new RegExp(`^(?:the date )?in (\\d{1,5}|an?) ${UNIT}$`).exec(s);
  if (m) return { kind: 'shift', from: today, date: shift(today, amount(m[1]), m[2]), text: `${m[1]} ${m[2]}${amount(m[1]) === 1 ? '' : 's'} after` };

  m = /^(?:how many )?(?:days |weeks |months )?(?:are there )?(?:between |from )?(.+?) (?:and|to|until|till) (.+)$/.exec(s);
  if (m) {
    const from = readDate(m[1], now);
    const to = from && readDate(m[2], now);
    if (from && to) return { kind: 'between', from: from.date, to: to.date };
  }

  const r = readDate(s.replace(/^(?:what day (?:is|was|of the week (?:is|was))|when(?:'s| is)) /, ''), now);
  return r && { kind: 'date', ...r };
}

/** The weeks of a month, Monday first, padded with nulls. */
export function monthGrid(d: Date): (Date | null)[] {
  const first = day(d.getFullYear(), d.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const count = day(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
}
