import { dateOf, dayOf } from '@/core/log';
import { storedList } from '@/core/stored';

export interface Habit {
  id: string;
  name: string;
  /** Which days of the week (0 is Sunday), or how many times in any week. */
  days: number[] | null;
  times: number | null;
  made: number;
  /** Day numbers it was done on, oldest first. */
  done: number[];
}
export const habits = storedList<Habit>('habits', []);
const EVERY = [0, 1, 2, 3, 4, 5, 6];
const NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export type HabitQuery = { kind: 'list' } | { kind: 'new'; name: string; days: number[] | null; times: number | null };
export function readHabits(input: string): HabitQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if (/^(?:(?:my|show|see|open|all|track) )*habits?(?: tracker)?$|^(?:my )?streaks?$/i.test(s)) return { kind: 'list' };
  const m = /^(?:(?:new|add|start|make|track|build)(?: an?)? )?(?:daily )?habit(?: of| to|:)? (.+)$/i.exec(s);
  return m && !/^(?:tracker|stacking|formation|loop|of|to)$/i.test(m[1]) ? { kind: 'new', ...howOften(m[1]) } : null;
}
/** "read every day", "gym 3 times a week", "piano on Mon and Wed". Daily if it doesn't say. */
export function howOften(text: string): { name: string; days: number[] | null; times: number | null } {
  const DAY = '(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:days?)?';
  const ways: [RegExp, (m: RegExpExecArray) => { days: number[] | null; times: number | null }][] = [
    [/[, ]+(?:every ?day|daily|each day|every night|every morning|once a day)$/i, () => ({ days: EVERY, times: null })],
    [/[, ]+(?:on |every )?(?:weekdays?|school days?)$/i, () => ({ days: [1, 2, 3, 4, 5], times: null })],
    [/[, ]+(?:on |at |every )?(?:the )?weekends?$/i, () => ({ days: [0, 6], times: null })],
    [/[, ]+(once|twice|three times|four times|[1-7]x?(?: times| days)?) (?:a|per|every|each) week$/i, (m) => {
      const n = { once: 1, twice: 2, 'three times': 3, 'four times': 4 }[m[1].toLowerCase()] ?? parseInt(m[1]);
      return n === 7 ? { days: EVERY, times: null } : { days: null, times: n };
    }],
    [new RegExp(`[, ]+(?:on |every )?(${DAY}(?:(?:,? and |, ?| ?& ?| |\\/)${DAY})*)$`, 'i'), (m) => ({ days: NAMES.flatMap((d, i) => (new RegExp(`\\b${d}`, 'i').test(m[1]) ? [i] : [])), times: null })],
  ];
  for (const [re, make] of ways) {
    const m = re.exec(text);
    if (m && m.index > 0) return { name: text.slice(0, m.index).trim(), ...make(m) };
  }
  return { name: text.trim(), days: EVERY, times: null };
}
export const often = (h: Pick<Habit, 'days' | 'times'>): string =>
  h.times ? (h.times === 1 ? 'Once a week' : h.times === 2 ? 'Twice a week' : `${h.times} times a week`) : h.days!.length === 7 ? 'Every day' : h.days!.join() === '1,2,3,4,5' ? 'Weekdays' : h.days!.join() === '0,6' ? 'Weekends' : h.days!.map((d) => NAMES[d][0].toUpperCase() + NAMES[d].slice(1)).join(', ');

/** Day 0 was a Thursday; weeks here start on Sunday. */
const weekOf = (day: number) => Math.floor((day + 4) / 7);
const weekday = (day: number) => (((day + 4) % 7) + 7) % 7;
const inWeek = (h: Habit, week: number) => h.done.filter((d) => weekOf(d) === week).length;
export const isDue = (h: Habit, day: number) => (h.days ? h.days.includes(weekday(day)) : h.done.includes(day) || inWeek(h, weekOf(day)) < h.times!);
export const isDone = (h: Habit, day: number) => h.done.includes(day);
/**
 * How many in a row: days it was due, or weeks for ones counted by the week. Today (or this week) only ever adds
 * to it, since there's still time.
 */
export function streak(h: Habit, today: number): number {
  let n = 0;
  if (h.times) {
    const w = weekOf(today);
    if (inWeek(h, w) >= h.times) n++;
    for (let k = w - 1; inWeek(h, k) >= h.times; k--) n++;
    return n;
  }
  const done = new Set(h.done);
  if (done.has(today)) n++;
  for (let d = today - 1; d > today - 4000; d--) {
    if (done.has(d)) n++;
    else if (h.days!.includes(weekday(d))) break;
  }
  return n;
}
export const best = (h: Habit, today: number) => Math.max(streak(h, today), ...h.done.map((d) => streak(h, d)));
export const tick = (h: Habit, day: number): Habit => ({ ...h, done: h.done.includes(day) ? h.done.filter((d) => d !== day) : [...h.done, day].sort((a, b) => a - b).slice(-1500) });
export const toggle = (id: string, day: number) => habits.set(habits.get().map((h) => (h.id === id ? tick(h, day) : h)));
export const unit = (h: Habit, n: number) => `${n} ${h.times ? 'week' : 'day'}${n === 1 ? '' : 's'}`;
/** Columns of a week each, oldest first, ending with this one. */
export function calendar(today: number, weeks: number): number[][] {
  const first = today - weekday(today) - (weeks - 1) * 7;
  return Array.from({ length: weeks }, (_, w) => EVERY.map((d) => first + w * 7 + d));
}
export const addHabit = (q: Omit<Extract<HabitQuery, { kind: 'new' }>, 'kind'>, now = new Date()) => {
  const name = q.name.slice(0, 60);
  habits.set([...habits.get(), { id: crypto.randomUUID(), name: name[0].toUpperCase() + name.slice(1), days: q.days, times: q.times, made: dayOf(now), done: [] }]);
};
const ICONS: [RegExp, string][] = [[/read|book/, '📖'], [/gym|lift|weights|work ?out|exercise|push ?ups?/, '🏋️'], [/run|jog/, '🏃'], [/walk|steps/, '🚶'], [/water|drink/, '💧'], [/sleep|bed/, '😴'], [/piano|guitar|violin|music|practi[cs]e/, '🎵'], [/stud|homework|math|revis/, '✏️'], [/spanish|french|german|language|duolingo/, '🗣️'], [/medit|breath|pray/, '🧘'], [/teeth|floss|brush/, '🪥'], [/clean|tidy|room|dishes/, '🧹'], [/journal|write|diary/, '📓'], [/cook|eat|veg|fruit/, '🥦'], [/code|coding|program/, '💻'], [/draw|paint|art/, '🎨'], [/stretch|yoga/, '🤸'], [/phone|screen/, '📵'], [/dog/, '🐕'], [/vitamin|medicine|pills?/, '💊'], [/swim/, '🏊'], [/bike|cycle/, '🚴'], [/basketball|hoops/, '🏀'], [/soccer|football/, '⚽']];
export const iconFor = (name: string) => ICONS.find(([re]) => re.test(name.toLowerCase()))?.[1] ?? '⭐';
/** The dates of a day number, for reading out. */
export const sayDay = (day: number, locale: string) => dateOf(day).toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric' });
