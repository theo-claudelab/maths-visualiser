import { addDays, nthWeekday, startOfDay, thanksgiving } from '@/topics/dates/logic/dates';

export interface HolidayQuery {
  /** null: whatever is coming up. */
  year: number | null;
}
export interface Holiday {
  /** The day itself. */
  date: Date;
  /** The weekday most people get off, when the day itself is at the weekend. */
  observed: Date;
  name: string;
}
/** Juneteenth became the eleventh in 2021, and the rest haven't changed since long before. */
export const [FIRST, LAST] = [2021, 2099];

export function readHolidays(input: string): HolidayQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const m = /^(?:(?:when|what) (?:is|are|'s) |when's |list (?:of )?)?(?:the )?(?:next |upcoming |us |usa |american |all )*(?:(?:federal|national|public|bank|legal) )?holidays?(?: dates)?(?: (?:in |for )?(?:the )?(?:us|usa|united states|america))?(?: (?:in |for )?(\d{4}))?(?: (?:in )?(?:the )?(?:us|usa|united states|america))?$/.exec(s);
  // "holiday" on its own is just a word
  if (!m || s === 'holiday') return null;
  const year = m[1] ? Number(m[1]) : null;
  return year && (year < FIRST || year > LAST) ? null : { year };
}
export const holidayQuestion = (year: number | null) => `federal holidays${year ? ` ${year}` : ''}`;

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

/** The next holidays from today on (today counts), going into next year if need be. */
export function comingUp(now: Date): Holiday[] {
  const today = startOfDay(now);
  return [0, 1].flatMap((n) => federalHolidays(now.getFullYear() + n)).filter((h) => h.date >= today);
}
