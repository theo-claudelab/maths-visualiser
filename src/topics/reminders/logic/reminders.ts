import { dateOf, dayOf } from '@/core/log';
import { by } from '@/core/region';
import { clock, lessonsOn, termOf, timeOn } from '@/topics/classes/logic/classes';
import type { Lesson, Term } from '@/topics/classes/logic/classes';
import { dueCount } from '@/topics/flashcards/logic/flashcards';
import type { Deck } from '@/topics/flashcards/logic/flashcards';
import { isDone, isDue } from '@/topics/habits/logic/habits';
import type { Habit } from '@/topics/habits/logic/habits';
import { leftToDo } from '@/topics/homework/logic/homework';
import type { Homework } from '@/topics/homework/logic/homework';
import { planQuestion, title } from '@/topics/plan/logic/plan';
import type { Plan } from '@/topics/plan/logic/plan';

export type Kind = 'habits' | 'homework' | 'classes' | 'cards' | 'tests';
/** When each goes off: minutes after midnight, or for classes, minutes before one starts. Off if it isn't there. */
export type Settings = Partial<Record<Kind, number>>;
export const USUAL: Record<Kind, number> = { habits: 19 * 60, homework: 18 * 60, classes: 10, cards: 17 * 60, tests: 18 * 60 };
export interface Stuff { habits: Habit[]; homework: Homework[]; lessons: Lesson[]; terms: Term[]; decks: Deck[]; plans: Plan[] }
/** `until` is when it'd be too late to be any use. */
export interface Reminder { id: string; at: number; until: number; title: string; body: string; q: string }

export const DAYS = 7;
const MOST = 80;
const MIN = 60_000;
const list = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`);

/**
 * What there'll be to say over the next week, going by how things are now. It's worked out again whenever
 * something changes, so one for a habit that's since been done never goes.
 */
export function comingReminders(s: Settings, x: Stuff, now: Date): Reminder[] {
  const today = dayOf(now);
  const out: Reminder[] = [];
  const add = (day: number, minutes: number, late: number, title: string, body: string, q: string) => {
    const at = timeOn(day, minutes).getTime();
    // The id says nothing, as it's all the server sees
    if (at > now.getTime()) out.push({ id: `${(at / MIN).toString(36)}-${out.length}`, at, until: at + late * MIN, title, body, q });
  };
  const todo = leftToDo(x.homework);
  for (let day = today; day < today + DAYS; day++) {
    if (s.habits !== undefined) {
      const left = x.habits.filter((h) => isDue(h, day) && !isDone(h, day));
      if (left.length) add(day, s.habits, 180, left.length === 1 ? left[0].name : `${left.length} habits to go today`, left.length === 1 ? "You haven't checked this off yet today." : `${list(left.map((h) => h.name))}.`, 'my habits');
    }
    if (s.homework !== undefined) {
      const due = todo.filter((h) => h.due === day + 1);
      if (due.length) add(day, s.homework, 240, due.length === 1 ? `${due[0].text} is due tomorrow` : `${due.length} things due tomorrow`, due.length === 1 ? (due[0].klass ? `For ${due[0].klass}.` : 'Check it off once it’s done.') : `${list(due.map((h) => h.text))}.`, 'my homework');
    }
    if (s.tests !== undefined) for (const p of x.plans.filter((p) => p.test === day + 1)) add(day, s.tests, 240, `${title(p.subject)} ${p.what} tomorrow`, 'One last look over it, then get some sleep.', planQuestion(p));
    if (s.cards !== undefined) {
      const n = dueCount(x.decks, dateOf(day));
      if (n) add(day, s.cards, 240, `${n} ${n === 1 ? 'card' : 'cards'} to go over`, 'A quick review now makes them stick.', 'daily review');
    }
    if (s.classes !== undefined) for (const l of lessonsOn(day, x.lessons, termOf(x.terms))) add(day, l.start - s.classes, s.classes + 5, `${l.name} ${s.classes ? `in ${s.classes} minutes` : 'is starting'}`, [l.room, clock(l.start)].filter(Boolean).join(', '), "what's next");
  }
  return out.sort((a, b) => a.at - b.at).slice(0, MOST);
}
export const KINDS: { id: Kind; icon: string; name: string; what: string; none: string; q: string }[] = [
  { id: 'homework', icon: '✏️', name: 'Homework', what: 'The evening before something’s due', none: 'Nothing to hand in yet', q: 'my homework' },
  { id: 'habits', icon: '✅', name: 'Habits', what: 'If there are any left to do that day', none: 'No habits yet', q: 'my habits' },
  { id: 'classes', icon: '🔔', name: by('Classes', 'Lessons'), what: 'Just before each one starts', none: by('No classes yet', 'No lessons yet'), q: by('class schedule', 'school timetable') },
  { id: 'cards', icon: '🗂️', name: 'Flashcards', what: 'When there are some to go over', none: 'No flashcards yet', q: 'flashcards' },
  { id: 'tests', icon: '📝', name: 'Tests', what: 'The evening before', none: 'No tests planned yet', q: 'my study plan' },
];

export type ReminderQuery = { kind: 'all' };
export function readReminders(input: string): ReminderQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  return /^(?:(?:my|show|see|all|set|set up|turn on|turn off|edit|add|daily|homework|habit|class) )*reminders?$|^remind me (?:about|of|to do) (?:my )?(?:homework|habits?|classes|class|lessons|flash ?cards|cards|tests?)$/.test(s) ? { kind: 'all' } : null;
}
