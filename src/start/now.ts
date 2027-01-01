import { dayOf } from '@/core/log';
import { by } from '@/core/region';
import { lessonsOn, termOf } from '@/topics/classes/logic/classes';
import { dueCount } from '@/topics/flashcards/logic/flashcards';
import { isDone, isDue } from '@/topics/habits/logic/habits';
import { leftToDo } from '@/topics/homework/logic/homework';
import { planQuestion } from '@/topics/plan/logic/plan';
import type { Stuff } from '@/topics/reminders/logic/reminders';
import type { Team } from '@/topics/sports/logic/sports';

/**
 * The couple of things most likely to be wanted at this time of day, best first: what to wear and the next class in
 * the morning, tonight's game and what's left to do in the evening. `playing` is the followed teams with a game today.
 */
export function tilesFor(now: Date, x: Stuff, playing: Team[], week: boolean): string[] {
  const today = dayOf(now);
  const h = now.getHours();
  const mins = h * 60 + now.getMinutes();
  const more = lessonsOn(today, x.lessons, termOf(x.terms)).some((l) => l.end > mins);
  const todo = leftToDo(x.homework).some((w) => w.due !== null && w.due <= today + 1);
  const left = x.habits.some((b) => isDue(b, today) && !isDone(b, today));
  const cards = dueCount(x.decks, now) > 0;
  const test = x.plans.filter((p) => p.test >= today && p.test <= today + 2).sort((a, b) => a.test - b.test)[0];
  const game = playing[0] && `${playing[0].name} game`;
  const next = "what's next";
  const [home, habits, review, exam] = [todo && 'my homework', left && 'my habits', cards && 'daily review', test && planQuestion(test)];
  const list =
    h >= 4 && h < 11 ? [more && next, 'what should I wear', exam, home, game]
    : h >= 11 && h < 16 ? [more && next, exam, home, game, review, left && 'my habits']
    : [week && now.getDay() === 0 && 'my week', exam, game, home, review, habits];
  return list.filter((q): q is string => !!q).slice(0, 2);
}
export const nowName = (h: number) => (h >= 4 && h < 11 ? 'This morning' : h >= 11 && h < 16 ? 'This afternoon' : by('Tonight', 'This evening'));
