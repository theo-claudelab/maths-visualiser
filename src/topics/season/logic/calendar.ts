import { by, uk } from '@/core/region';
import { addDays, daysBetween, easter, nthWeekday, startOfDay } from '@/topics/dates/logic/dates';
import { bankHolidays, federalHolidays } from '@/topics/holidays/logic/holidays';

export type Kind = 'holiday' | 'screen' | 'event';
/** What the page does on the day, for the biggest ones. */
export type ShowLook = 'football' | 'awards' | 'movies' | 'basketball' | 'music' | 'games';
export interface Coming {
  name: string;
  date: Date;
  kind: Kind;
  icon: string;
  note?: string;
  look?: ShowLook;
  /** Days it goes on for, if it's more than one. */
  days?: number;
  /** What tapping it asks. */
  ask: string;
}

/**
 * Entertainment has no rule to work it out from, so these are the announced dates, as they were at the start of
 * January 2027 (American ones, for movies). Once they've gone by they drop off, and the holidays carry on without them.
 */
type Event = [date: string, name: string, icon: string, kind: 'screen' | 'event', more?: { note?: string; look?: ShowLook; days?: number; ask?: string }];
const EVENTS: Event[] = [
  ['2027-01-07', 'The Pitt, season 3', '📺', 'screen', { note: 'HBO', ask: 'The Pitt tv show' }],
  ['2027-01-10', 'Golden Globes', '🏆', 'event', { note: 'Movie and TV awards', look: 'awards' }],
  ['2027-01-14', '3 Body Problem, season 2', '📺', 'screen', { note: 'Netflix', ask: '3 Body Problem tv show' }],
  ['2027-02-07', 'The Grammys', '🎶', 'event', { note: 'Music awards', look: 'music' }],
  ['2027-02-14', 'Super Bowl LXI', '🏈', 'event', { note: 'SoFi Stadium, Los Angeles', look: 'football' }],
  ['2027-02-21', 'NBA All-Star Game', '🏀', 'event', { note: 'Phoenix', look: 'basketball' }],
  ['2027-03-14', 'The Oscars', '🏆', 'event', { note: 'Movie awards', look: 'awards' }],
  ['2027-03-17', 'The Studio, season 2', '📺', 'screen', { note: 'Apple TV', ask: 'The Studio tv show' }],
  ['2027-03-31', 'The Morning Show, season 5', '📺', 'screen', { note: 'Apple TV, the last one', ask: 'The Morning Show tv show' }],
  ['2027-04-03', 'Men’s Final Four', '🏀', 'event', { note: 'Detroit. The final’s on Monday', look: 'basketball', days: 3 }],
  ['2027-04-30', 'The Legend of Zelda', '🎬', 'screen', { look: 'movies', ask: 'The Legend of Zelda movie' }],
  ['2027-05-15', 'Eurovision final', '🎤', 'event', { note: 'Burgas, Bulgaria', look: 'music' }],
  ['2027-05-28', 'Star Wars: Starfighter', '🎬', 'screen', { look: 'movies', ask: 'Star Wars: Starfighter movie' }],
  ['2027-06-13', 'The Tonys', '🎭', 'event', { note: 'Broadway awards', look: 'awards' }],
  ['2027-06-18', 'Spider-Man: Beyond the Spider-Verse', '🎬', 'screen', { look: 'movies', ask: 'Spider-Man: Beyond the Spider-Verse movie' }],
  ['2027-06-30', 'Shrek 5', '🎬', 'screen', { look: 'movies', ask: 'Shrek 5 movie' }],
  ['2027-07-23', 'A Minecraft Movie Squared', '🎬', 'screen', { look: 'movies', ask: 'A Minecraft Movie Squared movie' }],
  ['2027-07-25', 'Women’s World Cup final', '⚽', 'event', { note: 'Brazil', look: 'games' }],
  ['2027-11-24', 'Frozen 3', '🎬', 'screen', { look: 'movies', ask: 'Frozen 3 movie' }],
  ['2027-12-17', 'Avengers: Secret Wars', '🎬', 'screen', { look: 'movies', ask: 'Avengers: Secret Wars movie' }],
  ['2028-02-18', 'The Batman: Part II', '🎬', 'screen', { look: 'movies', ask: 'The Batman: Part II movie' }],
  ['2028-07-14', 'Summer Olympics', '🏅', 'event', { note: 'Los Angeles, to July 30', look: 'games', days: 17 }],
];

/** These go by the moon, so they're from published calendars rather than worked out. */
const MOON: Record<'lunar' | 'diwali' | 'eid' | 'hanukkah', Record<number, [month: number, day: number]>> = {
  lunar: { 2027: [1, 6], 2028: [0, 26], 2029: [1, 13], 2030: [1, 3] },
  diwali: { 2027: [9, 29], 2028: [9, 17], 2029: [10, 5], 2030: [9, 26] },
  eid: { 2027: [2, 9], 2028: [1, 26], 2029: [1, 14], 2030: [1, 4] },
  // The evening it begins
  hanukkah: { 2027: [11, 24], 2028: [11, 12], 2029: [11, 1], 2030: [11, 20] },
};
export const moonDay = (which: keyof typeof MOON, y: number) => (MOON[which][y] ? new Date(y, ...MOON[which][y]) : null);

const ICONS: [RegExp, string][] = [[/Christmas/, '🎄'], [/Boxing/, '🎁'], [/New Year/, '🎆'], [/Independence/, '🎇'], [/Thanksgiving/, '🦃'], [/Easter/, '🐣'], [/Luther King|Juneteenth/, '✊🏿'], [/Veterans|Memorial/, '🎖️'], [/Presidents/, '🏛️']];
/** The days it makes sense to ask about by name. The rest are asked about by date. */
const spoken = (d: Date) => `days until ${by(`${d.toLocaleDateString('en-US', { month: 'long' })} ${d.getDate()}, ${d.getFullYear()}`, `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'long' })} ${d.getFullYear()}`)}`;
function holidays(y: number): Coming[] {
  const day = (name: string, date: Date | null, icon: string, note?: string): Coming[] => (date ? [{ name, date, icon, kind: 'holiday', note, ask: spoken(date) }] : []);
  return [
    ...(uk ? bankHolidays(y, 'england') : federalHolidays(y)).flatMap((h) => day(h.name.split(' / ')[0], h.date, ICONS.find(([re]) => re.test(h.name))?.[1] ?? '🗓️')),
    ...day('Lunar New Year', moonDay('lunar', y), '🏮'),
    ...day("Valentine's Day", new Date(y, 1, 14), '💘'),
    ...day('Eid al-Fitr', moonDay('eid', y), '🌙', 'Or the day after, by the moon'),
    ...day(by("St. Patrick's Day", "St Patrick's Day"), new Date(y, 2, 17), '☘️'),
    ...day('Easter Sunday', easter(y), '🐣'),
    ...day("Mother's Day", uk ? addDays(easter(y), -21) : nthWeekday(y, 4, 0, 2), '💐'),
    ...day("Father's Day", nthWeekday(y, 5, 0, 3), '👔'),
    ...day('Halloween', new Date(y, 9, 31), '🎃'),
    ...day('Diwali', moonDay('diwali', y), '🪔'),
    ...(uk ? day('Bonfire Night', new Date(y, 10, 5), '🎆') : []),
    ...day('Hanukkah begins', moonDay('hanukkah', y), '🕎', 'At sunset'),
  ];
}
const shows: Coming[] = EVENTS.map(([d, name, icon, kind, more = {}]) => {
  const [y, m, day] = d.split('-').map(Number);
  const date = new Date(y, m - 1, day);
  return { name, icon, kind, date, ...more, ask: more.ask ?? spoken(date) };
});

/** Whatever's on now and everything in the next year, soonest first. */
export function coming(now: Date): Coming[] {
  const today = startOfDay(now);
  return [...[0, 1].flatMap((n) => holidays(today.getFullYear() + n)), ...shows]
    .filter((c) => daysBetween(today, c.date) > -(c.days ?? 1) && daysBetween(today, c.date) <= 366)
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}
/** The biggest show that's on today. */
export const onToday = (now: Date) => shows.find((c) => c.look && daysBetween(c.date, startOfDay(now)) >= 0 && daysBetween(c.date, startOfDay(now)) < (c.days ?? 1)) ?? null;
/** "Shrek 5 is out", "in 9 days". */
export function when(c: Coming, now: Date): string {
  const n = daysBetween(startOfDay(now), c.date);
  return n < 0 ? 'on now' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 60 ? `in ${n} days` : `in ${Math.round(n / 30.4)} months`;
}
