import { dayOf } from '@/core/log';
import { storedList } from '@/core/stored';
import { lessons, lessonsOn, termOf, terms } from '@/topics/classes/logic/classes';
import type { Lesson, Term } from '@/topics/classes/logic/classes';
import { readDate } from '@/topics/dates/logic/dates';

export interface Homework {
  id: string;
  text: string;
  /** Days since 1970, or null for whenever. */
  due: number | null;
  /** The class it's for, by name. */
  klass?: string;
  made: number;
  /** The day it was finished. */
  done: number | null;
}
export const homework = storedList<Homework>('homework', []);

/** `due` is undefined if no day's been given (yet). */
export type HomeworkQuery = { kind: 'list' } | { kind: 'new'; text: string; due?: number };

const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
export function readDue(text: string, now: Date): number | null {
  const s = text.toLowerCase().trim().replace(/^(?:on|by|in|for|at|before) (?=\S)/, '');
  const n = /^(\d+|an?|one|two|three|four|five|six) (day|week)s?(?: from now| time)?$/.exec(s);
  if (n) return dayOf(now) + (NUMBERS[n[1]] ?? Number(n[1])) * (n[2] === 'week' ? 7 : 1);
  if (/^(?:tonight|this evening)$/.test(s)) return dayOf(now);
  // "May" is a month, and so on, but not a day to hand something in
  const d = readDate(s, now)?.date;
  const day = d ? dayOf(d) : null;
  return day !== null && day >= dayOf(now) && day < dayOf(now) + 366 ? day : null;
}
const WORDS = '(?:homework|assignments?|hw)';
export function readHomework(input: string, now = new Date()): HomeworkQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  if (new RegExp(`^(?:(?:my|show|show me|see|open|all|add|new|the|any|what|what's my|what is my|do i have|what's|is there) )*${WORDS}(?: list| planner| tracker| do i have| is there)?(?: (?:due )?(?:today|tonight|tomorrow|this week))?$`, 'i').test(s)) return { kind: 'list' };
  if (/^(?:when|what|how|is|are|why|who|which|where)\b/i.test(s)) return null;
  const said = new RegExp(`^(?:(?:add|new) )?${WORDS}(?::| to| -)? (.+)$`, 'i').exec(s);
  const body = (said?.[1] ?? s).replace(/^(?:i have (?:an? )?|there's (?:an? )?|(?:an? |the |my ))/i, '');
  // The last "due", so "Overdue: finish what's due due Friday" still works out
  const m = /^(.+?),? (?:is |are |that's )?due(?: (.*))?$/i.exec(body);
  if (m && /[a-z]/i.test(m[1]) && !/^(?:dates?|diligence|process|north|south|east|west|course|to)\b/i.test(m[2] ?? '')) {
    if (m[1].length > 120) return null;
    const due = m[2] ? readDue(m[2], now) : null;
    return { kind: 'new', text: m[1], ...(due !== null && { due }) };
  }
  if (!said || body.length > 120 || !/[a-z]/i.test(body) || /^(?:help|app|ideas|planner|excuse|meaning|machine|solver|statement)/i.test(body)) return null;
  // "homework read chapter 4 for Tuesday"
  const by = /^(.+) (?:(?:by|for|on) )?(\S+(?: \S+)?)$/i.exec(body);
  const due = by ? readDue(by[2], now) : null;
  return due !== null && by ? { kind: 'new', text: by[1].replace(/ (?:by|for|on)$/i, ''), due } : { kind: 'new', text: body };
}

/** What people call a subject, and what it might be called on a schedule. */
const ALSO: RegExp[] = [/\b(?:math|maths|algebra|geometry|calc(?:ulus)?|pre-?calc(?:ulus)?|stat(?:s|istics)?|trig(?:onometry)?)\b/, /\b(?:english|ela|lit(?:erature)?|essay|reading|writing|language arts)\b/, /\b(?:science|bio(?:logy)?|chem(?:istry)?|physics|lab)\b/, /\b(?:history|apush|social studies|civics|gov(?:ernment)?)\b/, /\b(?:comp(?:uter)? ?sci(?:ence)?|cs|computing|coding|programming)\b/, /\b(?:pe|p\.e\.|gym)\b/, /\b(?:art|drawing)\b/, /\b(?:music|band|choir|orchestra)\b/];
/** The class a piece of homework is for, going by what it's called. */
export function classFor(text: string, all: Lesson[] = lessons.get()): Lesson | null {
  const s = text.toLowerCase();
  const has = (w: string) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(s);
  const names = [...all].sort((a, b) => b.name.length - a.name.length);
  return names.find((l) => has(l.name.toLowerCase())) ?? names.find((l) => l.name.toLowerCase().split(/\W+/).some((w) => w.length > 3 && !/^(?:class|honou?rs|period|world)$/.test(w) && has(w))) ?? ALSO.map((re) => (re.test(s) ? names.filter((l) => re.test(l.name.toLowerCase())) : [])).find((l) => new Set(l.map((x) => x.name)).size === 1)?.[0] ?? null;
}
/** The next day after this one with that class on it. */
export function nextDayOf(name: string, today: number, all: Lesson[] = lessons.get(), t: Term = termOf(terms.get())): number | null {
  for (let d = today + 1; d < today + 30; d++) if (lessonsOn(d, all, t).some((l) => l.name === name)) return d;
  return null;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const KEEP = 60; // days a finished one's kept
export function addHomework(text: string, due: number | null, now = new Date()): Homework {
  const klass = classFor(text)?.name;
  const h: Homework = { id: crypto.randomUUID(), text: cap(text.trim()).slice(0, 120), due, ...(klass && { klass }), made: dayOf(now), done: null };
  homework.set([...homework.get().filter((x) => x.done === null || x.done > dayOf(now) - KEEP), h]);
  return h;
}
export const finish = (id: string, today: number) => homework.set(homework.get().map((h) => (h.id === id ? { ...h, done: h.done === null ? today : null } : h)));
export const byDue = (a: Homework, b: Homework) => (a.due ?? 1e9) - (b.due ?? 1e9) || a.made - b.made;
export const leftToDo = (all: Homework[]) => all.filter((h) => h.done === null).sort(byDue);

export type When = 'Overdue' | 'Today' | 'Tomorrow' | 'This week' | 'Later' | 'Whenever';
export const whenDue = (due: number | null, today: number): When => (due === null ? 'Whenever' : due < today ? 'Overdue' : due === today ? 'Today' : due === today + 1 ? 'Tomorrow' : due < today + 7 ? 'This week' : 'Later');
