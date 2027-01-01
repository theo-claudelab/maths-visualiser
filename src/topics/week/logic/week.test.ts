import { expect, it } from 'vitest';
import { headline, isQuiet, readWeek, weekOf } from './week';

const T = 20000;
const none = { habits: [], log: [], studied: [], homework: [], spent: [] };
it.each(['my week', 'how was my week', 'weekly recap', 'my week in review'])('%s', (q) => expect(readWeek(q)).toBe(true));
it.each(['week', 'what week is it', 'weekend weather'])('%s is not', (q) => expect(readWeek(q)).toBeNull());
it('adds up the last seven days', () => {
  const habit = { id: 'h', name: 'Read', days: [0, 1, 2, 3, 4, 5, 6], times: null, made: T - 30, done: [T - 8, T - 6, T - 5, T - 3, T - 2, T - 1] };
  const w = weekOf(T, { habits: [habit], log: [{ day: T, topic: 'x', right: 8, wrong: 2 }, { day: T - 7, topic: 'x', right: 1, wrong: 0 }], studied: [{ day: T - 6, min: 30 }, { day: T - 7, min: 99 }], homework: [{ id: 'a', text: 'a', due: null, made: 1, done: T - 1 }, { id: 'b', text: 'b', due: null, made: 1, done: null }], spent: [{ id: 's', day: T, amount: 12, what: 'Lunch', kind: 'food', at: 1 }] });
  // Six days that have gone, and today doesn't count against it
  expect(w.habits).toEqual({ done: 5, due: 6, best: { name: 'Read', n: 3, weeks: false } });
  expect(w.daily).toEqual([1, 1, 0, 1, 1, 1, 0]);
  expect(w.answers).toEqual({ right: 8, of: 10, before: 1 });
  expect([w.minutes, w.minutesBefore, w.homework]).toEqual([30, 99, 1]);
  expect(w.spent).toEqual({ sum: 12, before: 0, most: 'food' });
  expect(headline(w)).toBe('A really solid week');
});
it('says nothing about nothing', () => expect(isQuiet(weekOf(T, none))).toBe(true));
