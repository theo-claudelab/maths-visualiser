import { addDays, easter, startOfDay } from '@/topics/dates/logic/dates';

export type Nation = 'england' | 'scotland' | 'ni';
export const NATIONS: Record<Nation, { name: string; short: string }> = {
  england: { name: 'England and Wales', short: 'England & Wales' },
  scotland: { name: 'Scotland', short: 'Scotland' },
  ni: { name: 'Northern Ireland', short: 'N. Ireland' },
};
export interface HolidayQuery {
  nation: Nation;
  /** null: whatever is coming up. */
  year: number | null;
}
export interface Holiday {
  date: Date;
  name: string;
  /** Moved to a weekday because the day itself is at the weekend. */
  substitute: boolean;
}
/** The rules have been the same for this long, apart from the one-offs below. */
export const [FIRST, LAST] = [2013, 2099];

export function readHolidays(input: string): HolidayQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const m = /^(?:(?:when|what) (?:is|are|'s) |when's |list (?:of )?)?(?:the )?(?:next |upcoming |uk |all )*(?:bank|public) holidays?(?: dates)?(?: (?:in |for )?(?:the )?(?:uk ?)?(\d{4})?)?(?: ?(?:in |for )?(?:the )?(uk|united kingdom|england|wales|england (?:and|&) wales|scotland|northern ireland|ni))?(?: ?(\d{4}))?$/.exec(s);
  if (!m) return null;
  const year = m[1] ?? m[3];
  if (year && (Number(year) < FIRST || Number(year) > LAST)) return null;
  const where = m[2] ?? '';
  return { nation: where === 'scotland' ? 'scotland' : /^n/.test(where) ? 'ni' : 'england', year: year ? Number(year) : null };
}
export const holidayQuestion = (nation: Nation, year: number | null) => `bank holidays${year ? ` ${year}` : ''}${nation === 'england' ? '' : ` in ${NATIONS[nation].name}`}`;

/** Days the government has moved or added. */
const MOVED: Record<string, [month: number, day: number]> = { '2020 early may': [4, 8], '2022 spring': [5, 2] };
const EXTRA: { on: [number, number, number]; name: string; only?: Nation }[] = [
  { on: [2022, 5, 3], name: 'Platinum Jubilee' },
  { on: [2022, 8, 19], name: "Queen Elizabeth II's funeral" },
  { on: [2023, 4, 8], name: "King Charles III's coronation" },
  { on: [2026, 5, 15], name: 'World Cup', only: 'scotland' },
];

export function bankHolidays(y: number, nation: Nation): Holiday[] {
  const out: Holiday[] = [];
  const weekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;
  const taken = (d: Date) => out.some((h) => h.date.getTime() === d.getTime());
  const add = (name: string, date: Date) => out.push({ name, date, substitute: false });
  /** On the day itself, or the next weekday that isn't already a holiday. */
  const orNext = (name: string, day: Date) => {
    let d = day;
    while (weekend(d) || taken(d)) d = addDays(d, 1);
    out.push({ name, date: d, substitute: d !== day });
  };
  const firstMonday = (month: number) => addDays(new Date(y, month, 1), (8 - new Date(y, month, 1).getDay()) % 7);
  const lastMonday = (month: number) => addDays(new Date(y, month + 1, 0), -((new Date(y, month + 1, 0).getDay() + 6) % 7));
  const unlessMoved = (key: string, date: Date) => (MOVED[`${y} ${key}`] ? new Date(y, ...MOVED[`${y} ${key}`]) : date);
  const [scotland, ni] = [nation === 'scotland', nation === 'ni'];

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
  for (const e of EXTRA) if (e.on[0] === y && (!e.only || e.only === nation)) add(e.name, new Date(...e.on));
  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** The next holidays from today on (today counts), going into next year if need be. */
export function comingUp(nation: Nation, now: Date): Holiday[] {
  const today = startOfDay(now);
  return [0, 1].flatMap((n) => bankHolidays(now.getFullYear() + n, nation)).filter((h) => h.date >= today);
}
