import { expect, it } from 'vitest';
import { merge } from '@/core/sync/merge';
import { best, calendar, howOften, isDue, readHabits, streak, tick } from './habits';
import type { Habit } from './habits';

const EVERY = [0, 1, 2, 3, 4, 5, 6];
it.each([
  ['read every day', 'read', EVERY, null], ['read', 'read', EVERY, null], ['gym 3 times a week', 'gym', null, 3], ['gym 3x a week', 'gym', null, 3], ['call Grandma once a week', 'call Grandma', null, 1],
  ['piano on weekdays', 'piano', [1, 2, 3, 4, 5], null], ['swim on Mon and Wed', 'swim', [1, 3], null], ['run Tuesday, Thursday, Saturday', 'run', [2, 4, 6], null], ['sleep in on weekends', 'sleep in', [0, 6], null],
] as const)('%s', (text, name, days, times) => expect(howOften(text)).toEqual({ name, days, times }));
it('reads the question', () => {
  expect(readHabits('my habits')).toEqual({ kind: 'list' });
  expect(readHabits('habit read every day')).toMatchObject({ kind: 'new', name: 'read' });
  expect(readHabits('new habit: drink water')).toMatchObject({ kind: 'new', name: 'drink water' });
  expect(readHabits('habitat')).toBeNull();
});
// Day 0 was a Thursday, so 20000 (October 4, 2024) is a Friday
const T = 20000;
const habit = (x: Partial<Habit>): Habit => ({ id: 'h', name: 'x', days: EVERY, times: null, made: 0, done: [], ...x });
it('counts a streak, and today only adds to it', () => {
  expect(streak(habit({ done: [T - 2, T - 1] }), T)).toBe(2);
  expect(streak(habit({ done: [T - 2, T - 1, T] }), T)).toBe(3);
  expect(streak(habit({ done: [T - 3, T - 2] }), T)).toBe(0);
});
it('does not break over days off', () => {
  // Monday, after Thursday and Friday
  expect(streak(habit({ days: [1, 2, 3, 4, 5], done: [T - 1, T] }), T + 3)).toBe(2);
  expect(isDue(habit({ days: [1, 2, 3, 4, 5] }), T + 1)).toBe(false);
});
it('counts weeks for ones done so many times a week', () => {
  const h = habit({ days: null, times: 2, done: [T - 9, T - 8, T - 2, T - 1] });
  expect(streak(h, T)).toBe(2);
  expect(isDue(h, T)).toBe(false);
  expect(isDue(h, T + 2)).toBe(true);
  expect(streak(h, T + 2)).toBe(2);
});
it('remembers the best run', () => expect(best(habit({ done: [1, 2, 3, 4, 10] }), 20)).toBe(4));
it('goes on and off', () => expect(tick(tick(habit({}), 5), 5).done).toEqual([]));
it('has Sundays on top of the calendar', () => { const c = calendar(T, 3); expect(c).toHaveLength(3); expect(c[2][5]).toBe(T); });
it('keeps days checked off on two devices, and ones taken off', () => {
  const was = { habits: [habit({ done: [1, 2] })] };
  const out = merge({ habits: [habit({ done: [1, 2, 3] })] }, { habits: [habit({ done: [2, 4] })] }, was) as { habits: Habit[] };
  expect(out.habits[0].done).toEqual([2, 3, 4]);
});
