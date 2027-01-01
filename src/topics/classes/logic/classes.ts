import { dateOf, dayOf } from '@/core/log';
import { LOCALE, uk } from '@/core/region';
import { storedList } from '@/core/stored';
import { readDate } from '@/topics/dates/logic/dates';
import { holidaysOf } from '@/topics/holidays/logic/holidays';

export interface Lesson {
  id: string;
  name: string;
  room?: string;
  /** Minutes after midnight. */
  start: number;
  end: number;
  /** 0 is Sunday. */
  days: number[];
  /** Only on one of the two kinds of day, at schools that take turns. */
  letter?: 'A' | 'B';
}
/** What makes a school's days different from each other. */
export interface Term {
  /** A day known to be an A or a B day. The rest are counted from it. */
  ab: { day: number; letter: 'A' | 'B' } | null;
  /** Days off, first and last. */
  off: [number, number][];
  /** School days that would otherwise be taken for holidays. */
  on: number[];
}
export const lessons = storedList<Lesson>('classes', []);
/** Kept as a list of one, so every part of the page hears about changes. */
export const terms = storedList<Term>('class-days', []);
export const NO_TERM: Term = { ab: null, off: [], on: [] };
export const termOf = (list: Term[]) => list[0] ?? NO_TERM;

/** Why there's no school on a weekday, or null if there is. */
export function whyOff(day: number, t: Term): string | null {
  if (t.on.includes(day)) return null;
  if (t.off.some(([a, b]) => day >= a && day <= b)) return 'Day off';
  const d = dateOf(day);
  return holidaysOf(uk ? 'england' : 'us', d.getFullYear()).find((h) => dayOf(h.date) === day)?.name ?? null;
}
const isWeekend = (day: number) => [0, 6].includes(dateOf(day).getDay());
/** A and B days take turns, and only school days use one up. */
export function letterOn(day: number, t: Term): 'A' | 'B' | null {
  if (!t.ab || isWeekend(day) || whyOff(day, t) || Math.abs(day - t.ab.day) > 400) return null;
  let n = 0;
  const [from, to] = [Math.min(day, t.ab.day), Math.max(day, t.ab.day)];
  for (let d = from; d < to; d++) if (!isWeekend(d) && !whyOff(d, t)) n++;
  return n % 2 ? (t.ab.letter === 'A' ? 'B' : 'A') : t.ab.letter;
}
export function lessonsOn(day: number, all: Lesson[], t: Term): Lesson[] {
  if (whyOff(day, t)) return [];
  const letter = letterOn(day, t);
  return all.filter((l) => l.days.includes(dateOf(day).getDay()) && (!l.letter || !t.ab || l.letter === letter)).sort((a, b) => a.start - b.start || a.end - b.end);
}
export interface Moment { today: Lesson[]; now: Lesson | null; next: { lesson: Lesson; day: number } | null; over: boolean }
/** Where things are up to. `next` looks ahead past weekends and breaks. */
export function momentAt(at: Date, all: Lesson[], t: Term): Moment {
  const day = dayOf(at);
  const mins = at.getHours() * 60 + at.getMinutes() + at.getSeconds() / 60;
  const today = lessonsOn(day, all, t);
  const later = today.find((l) => l.start > mins);
  let next: Moment['next'] = later ? { lesson: later, day } : null;
  for (let d = day + 1; all.length && !next && d < day + 120; d++) {
    const [first] = lessonsOn(d, all, t);
    if (first) next = { lesson: first, day: d };
  }
  return { today, now: today.find((l) => l.start <= mins && l.end > mins) ?? null, next, over: today.length > 0 && mins >= Math.max(...today.map((l) => l.end)) };
}
/** The moment something on a day happens. */
export const timeOn = (day: number, minutes: number) => {
  const d = dateOf(day);
  d.setHours(0, minutes, 0, 0);
  return d;
};
export const clock = (minutes: number) => new Date(2000, 0, 1, 0, minutes).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
/** "12:05" for under an hour, "1 h 20 min" for longer. */
export function leftText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 3600) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const m = Math.ceil(s / 60);
  return m < 1440 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.round(m / 1440)} days`;
}
/** "08:15" from a time box. */
export const fromBox = (v: string) => (/^\d\d:\d\d/.test(v) ? Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5)) : null);
export const toBox = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const hue = (name: string) => [...name.toLowerCase()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 6;
/** The same color for a class everywhere it's shown. */
export const inkOf = (l: Pick<Lesson, 'name'>) => `var(--s${hue(l.name) + 1})`;

export type ClassQuery = { kind: 'all' | 'next' | 'end' | 'start' } | { kind: 'day'; day: number } | { kind: 'find'; name: string };
const tidy = (s: string) => s.toLowerCase().replace(/ class$/, '').trim();
export const findLesson = (name: string, all: Lesson[]) => all.find((l) => tidy(l.name) === tidy(name)) ?? all.find((l) => tidy(name).length > 2 && tidy(l.name).startsWith(tidy(name)));
export function readClasses(input: string, now = new Date(), mine = lessons.get()): ClassQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  if (/^(?:(?:my|show|see|open|edit|add|change|set up|make a|new) )*(?:(?:class|school|bell) (?:schedule|timetable)|(?:class|lesson)(?:es|s)|timetable|schedule)$/.test(s) && !/^(?:classes|lessons|schedule|class|lesson)$/.test(s)) return { kind: 'all' };
  if (/^(?:what(?:'s| is) next|next (?:class|lesson|period)|(?:what|which|where|when)(?:'s| is)? (?:my |do i have |class (?:do i have |is ))?(?:next|(?:class|lesson|period) (?:is )?next|next (?:class|lesson|period))|what (?:class|lesson|period) (?:do i have|am i in|is it)(?: now| right now| next)?|what(?:'s| is) my next (?:class|lesson|period))$/.test(s)) return { kind: 'next' };
  if (/^(?:when|what time|how long (?:till|til|until)|how long before) (?:does |is |do )?(?:school|class|classes|the (?:school )?day|the bell)(?: (?:is |be |)?(?:end|ends|ending|over|finish|finishes|out|get out|let out|done|ring|rings))$|^(?:when|what time) (?:do i|do we) (?:get out|finish)(?: of)?(?: school)?$|^how long (?:is )?left (?:in|of) (?:class|school)$/.test(s)) return { kind: 'end' };
  if (/^(?:when|what time|how long (?:till|til|until)) (?:does |is )?(?:school|class)(?: (?:start|starts|begin|begins))$/.test(s)) return { kind: 'start' };
  let m = /^(?:(?:my |what )?(?:classes|lessons|class schedule|schedule)|what (?:classes|lessons) do i have) (?:on |for )?(today|tomorrow|(?:mon|tues|wednes|thurs|fri)day)$/.exec(s) ?? /^(today|tomorrow|(?:mon|tues|wednes|thurs|fri)day)'?s (?:classes|lessons|schedule)$/.exec(s);
  if (m) return { kind: 'day', day: dayOf(readDate(m[1], now)?.date ?? now) };
  m = /^(?:when(?:'s| is| do i have)|what time(?:'s| is| do i have)|where(?:'s| is)|next) (?:my )?(.+?)(?: class)?$/.exec(s);
  const l = m && findLesson(m[1], mine);
  return l ? { kind: 'find', name: l.name } : null;
}
export const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const dayLabel = (day: number, today: number) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : dateOf(day).toLocaleDateString(LOCALE, { weekday: 'long', ...(day - today > 6 && { month: 'short', day: 'numeric' }) }));
