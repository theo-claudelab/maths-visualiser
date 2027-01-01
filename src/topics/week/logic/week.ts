import type { Tally } from '@/core/log';
import type { Studied } from '@/core/studied';
import { isDone, isDue, streak } from '@/topics/habits/logic/habits';
import type { Habit } from '@/topics/habits/logic/habits';
import type { Homework } from '@/topics/homework/logic/homework';
import { between, byKind, total } from '@/topics/spending/logic/spending';
import type { Kind, Spent } from '@/topics/spending/logic/spending';

export function readWeek(input: string): true | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  return /^(?:(?:how(?:'s| is| was)|show(?: me)?|see|what(?:'s| was)) )?(?:my|the) (?:past |last )?week(?: so far| in review| recap| look(?:ing)?(?: like)?)?$|^(?:my )?(?:week(?:ly)?|sunday) (?:recap|review|summary|wrapped)$/.test(s) ? true : null;
}
export interface Stuff { habits: Habit[]; log: Tally[]; studied: Studied[]; homework: Homework[]; spent: Spent[] }
export interface Week {
  from: number;
  to: number;
  /** Habits checked off, of the ones that were due. */
  habits: { done: number; due: number; best: { name: string; n: number; weeks: boolean } | null } | null;
  /** Habits checked off on each of the seven days. */
  daily: number[];
  answers: { right: number; of: number; before: number } | null;
  minutes: number;
  minutesBefore: number;
  homework: number;
  spent: { sum: number; before: number; most: Kind | null } | null;
}
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
/** The seven days up to and including today. */
export function weekOf(today: number, x: Stuff): Week {
  const from = today - 6;
  const days = Array.from({ length: 7 }, (_, i) => from + i);
  const inside = (d: number) => d >= from && d <= today;
  const earlier = (d: number) => d >= from - 7 && d < from;
  const old = x.habits.filter((h) => h.made <= today);
  const done = sum(old.map((h) => days.filter((d) => isDone(h, d)).length));
  // Today still has time left, so what's not done yet isn't held against it. Nor are the days before it was started
  const due = sum(old.map((h) => (h.times ? Math.max(h.times, days.filter((d) => isDone(h, d)).length) : days.filter((d) => isDone(h, d) || (d >= h.made && d < today && isDue(h, d))).length)));
  const best = old.map((h) => ({ name: h.name, n: streak(h, today), weeks: !!h.times })).sort((a, b) => b.n * (b.weeks ? 7 : 1) - a.n * (a.weeks ? 7 : 1))[0];
  const answers = (ok: (d: number) => boolean) => x.log.filter((t) => ok(t.day)).reduce((a, t) => ({ right: a.right + t.right, of: a.of + t.right + t.wrong }), { right: 0, of: 0 });
  const [now, before] = [answers(inside), answers(earlier)];
  const money = between(x.spent, from, today);
  const was = total(between(x.spent, from - 7, from - 1));
  return {
    from,
    to: today,
    habits: due ? { done, due, best: best && best.n > 1 ? best : null } : null,
    daily: days.map((d) => old.filter((h) => isDone(h, d)).length),
    answers: now.of ? { ...now, before: before.of } : null,
    minutes: sum(x.studied.filter((s) => inside(s.day)).map((s) => s.min)),
    minutesBefore: sum(x.studied.filter((s) => earlier(s.day)).map((s) => s.min)),
    homework: x.homework.filter((h) => h.done !== null && inside(h.done)).length,
    spent: money.length || was ? { sum: total(money), before: was, most: byKind(money)[0]?.kind ?? null } : null,
  };
}
export const isQuiet = (w: Week) => !w.habits && !w.answers && w.minutes < 1 && !w.homework && !w.spent;
/** One thing to say about it, the best first. */
export function headline(w: Week): string {
  if (w.habits && w.habits.due >= 5 && w.habits.done >= w.habits.due) return 'A perfect week';
  if (w.habits?.best && w.habits.best.n >= 7 && !w.habits.best.weeks) return `${w.habits.best.n} days in a row`;
  if (w.minutes >= 60 && w.minutes > w.minutesBefore * 1.2) return 'Your best week of studying lately';
  if (w.habits && w.habits.done / w.habits.due >= 0.75) return 'A really solid week';
  if (w.homework >= 3) return 'A lot got finished';
  if (w.answers && w.answers.of >= 20) return 'Good practice this week';
  return 'Your week';
}
