import { uk } from '@/core/region';
import { addDays, easter, nthWeekday, startOfDay, thanksgiving } from '@/topics/dates/logic/dates';

export type Nation = 'england' | 'scotland' | 'ni';
export const NATIONS: Record<Nation, { name: string; short: string }> = {
  england: { name: 'England and Wales', short: 'England & Wales' },
  scotland: { name: 'Scotland', short: 'Scotland' },
  ni: { name: 'Northern Ireland', short: 'N. Ireland' },
};
export interface HolidayQuery {
  where: 'us' | Nation;
  /** null: whatever is coming up. */
  year: number | null;
}
export interface Holiday {
  /** The day itself, or for a UK holiday that's been moved off a weekend, the weekday it went to. */
  date: Date;
  /** The weekday most Americans get off, when the day itself is at the weekend. */
  observed: Date;
  /** Moved to a weekday because the day itself is at the weekend (UK). */
  moved?: boolean;
  name: string;
}
/** How long the rules have been the same for, apart from the one-offs below. Juneteenth was new in 2021. */
export const firstYear = (where: HolidayQuery['where']) => (where === 'us' ? 2021 : 2013);
export const LAST = 2099;

const US = '(?:the )?(?:us|usa|united states|america)';
const UK = '(?:the )?(?:uk|united kingdom|england|wales|england (?:and|&) wales|scotland|northern ireland|ni)';
export function readHolidays(input: string): HolidayQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const m = new RegExp(`^(?:(?:when|what) (?:is|are|'s) |when's |list (?:of )?)?(?:the )?((?:next |upcoming |us |usa |american |uk |british |all )*)(?:(federal|national|public|bank|legal) )?holidays?(?: dates)?(?: (?:in |for )?(\\d{4}))?(?: (?:in |for )?(?:(${US})|(${UK})))?(?: (?:in |for )?(\\d{4}))?$`).exec(s);
  // "holiday" on its own is just a word
  if (!m || s === 'holiday' || (m[3] && m[6])) return null;
  const british = m[5] || /uk|british/.test(m[1]) || (m[2] === 'bank' && !m[4] && !/us|american/.test(m[1])) || (uk && !m[4] && m[2] !== 'federal' && !/us|american/.test(m[1]));
  const where = !british ? 'us' : m[5] === 'scotland' ? 'scotland' : /^n/.test(m[5] ?? '') ? 'ni' : 'england';
  const year = m[3] ?? m[6];
  if (year && (Number(year) < firstYear(where) || Number(year) > LAST)) return null;
  return { where, year: year ? Number(year) : null };
}
export const holidayQuestion = ({ where, year }: HolidayQuery) => `${where === 'us' ? 'federal' : 'bank'} holidays${year ? ` ${year}` : ''}${where === 'us' || where === 'england' ? '' : ` in ${NATIONS[where].name}`}`;

/** The eleven federal holidays. */
export function federalHolidays(y: number): Holiday[] {
  // Saturday's is taken on the Friday, and Sunday's on the Monday
  const on = (name: string, date: Date): Holiday => ({ name, date, observed: date.getDay() === 6 ? addDays(date, -1) : date.getDay() === 0 ? addDays(date, 1) : date });
  return [
    on("New Year's Day", new Date(y, 0, 1)),
    on('Martin Luther King Jr. Day', nthWeekday(y, 0, 1, 3)),
    on("Presidents' Day", nthWeekday(y, 1, 1, 3)),
    on('Memorial Day', nthWeekday(y, 4, 1, -1)),
    on('Juneteenth', new Date(y, 5, 19)),
    on('Independence Day', new Date(y, 6, 4)),
    on('Labor Day', nthWeekday(y, 8, 1, 1)),
    on("Columbus Day / Indigenous Peoples' Day", nthWeekday(y, 9, 1, 2)),
    on('Veterans Day', new Date(y, 10, 11)),
    on('Thanksgiving', thanksgiving(y)),
    on('Christmas Day', new Date(y, 11, 25)),
  ];
}

/** Days the government has moved or added. */
const MOVED: Record<string, [month: number, day: number]> = { '2020 early may': [4, 8], '2022 spring': [5, 2] };
const EXTRA: { on: [number, number, number]; name: string; only?: Nation }[] = [
  { on: [2022, 5, 3], name: 'Platinum Jubilee' },
  { on: [2022, 8, 19], name: "Queen Elizabeth II's funeral" },
  { on: [2023, 4, 8], name: "King Charles III's coronation" },
  { on: [2026, 5, 15], name: 'World Cup', only: 'scotland' },
];

/** The UK's bank holidays. */
export function bankHolidays(y: number, where: Nation): Holiday[] {
  const out: Holiday[] = [];
  const weekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;
  const taken = (d: Date) => out.some((h) => h.date.getTime() === d.getTime());
  const add = (name: string, date: Date) => out.push({ name, date, observed: date });
  /** On the day itself, or the next weekday that isn't already a holiday. */
  const orNext = (name: string, day: Date) => {
    let d = day;
    while (weekend(d) || taken(d)) d = addDays(d, 1);
    out.push({ name, date: d, observed: d, ...(d !== day && { moved: true }) });
  };
  const firstMonday = (month: number) => addDays(new Date(y, month, 1), (8 - new Date(y, month, 1).getDay()) % 7);
  const lastMonday = (month: number) => addDays(new Date(y, month + 1, 0), -((new Date(y, month + 1, 0).getDay() + 6) % 7));
  const unlessMoved = (key: string, date: Date) => (MOVED[`${y} ${key}`] ? new Date(y, ...MOVED[`${y} ${key}`]) : date);
  const [scotland, ni] = [where === 'scotland', where === 'ni'];

  orNext("New Year's Day", new Date(y, 0, 1));
  if (scotland) orNext('2nd January', new Date(y, 0, 2));
  if (ni) orNext("St Patrick's Day", new Date(y, 2, 17));
  add('Good Friday', addDays(easter(y), -2));
  if (!scotland) add('Easter Monday', addDays(easter(y), 1));
  add('Early May bank holiday', unlessMoved('early may', firstMonday(4)));
  add('Spring bank holiday', unlessMoved('spring', lastMonday(4)));
  if (ni) orNext('Battle of the Boyne', new Date(y, 6, 12));
  add('Summer bank holiday', scotland ? firstMonday(7) : lastMonday(7));
  if (scotland) orNext("St Andrew's Day", new Date(y, 10, 30));
  const [christmas, boxing] = [new Date(y, 11, 25), new Date(y, 11, 26)];
  // Christmas on a Sunday: Boxing Day keeps its Monday, and Christmas moves to the Tuesday
  if (christmas.getDay() === 0) {
    add('Boxing Day', boxing);
    orNext('Christmas Day', christmas);
  } else {
    orNext('Christmas Day', christmas);
    orNext('Boxing Day', boxing);
  }
  for (const e of EXTRA) if (e.on[0] === y && (!e.only || e.only === where)) add(e.name, new Date(...e.on));
  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}

export const holidaysOf = (where: HolidayQuery['where'], year: number) => (where === 'us' ? federalHolidays(year) : bankHolidays(year, where));
/** The next holidays from today on (today counts), going into next year if need be. */
export function comingUp(where: HolidayQuery['where'], now: Date): Holiday[] {
  const today = startOfDay(now);
  return [0, 1].flatMap((n) => holidaysOf(where, now.getFullYear() + n)).filter((h) => h.date >= today);
}
