import { expect, it } from 'vitest';
import { dayOf } from '@/core/log';
import type { Lesson } from '@/topics/classes/logic/classes';
import { NO_TERM } from '@/topics/classes/logic/classes';
import { classFor, leftToDo, nextDayOf, readHomework, whenDue } from './homework';

const NOW = new Date(2027, 2, 10, 15); // a Wednesday
const T = dayOf(NOW);
it.each([
  ['math worksheet due Friday', 'math worksheet', 2], ['Math worksheet is due tomorrow', 'Math worksheet', 1], ['read chapter 4 due in 2 weeks', 'read chapter 4', 14],
  ['homework: read chapter 4 for Tuesday', 'read chapter 4', 6], ['hw lab report due March 20', 'lab report', 10], ['homework finish the essay by Friday', 'finish the essay', 2], ['I have an essay due Monday', 'essay', 5],
])('%s', (q, text, days) => expect(readHomework(q, NOW)).toEqual({ kind: 'new', text, due: T + days }));
it('waits for the day', () => {
  expect(readHomework('math worksheet due', NOW)).toEqual({ kind: 'new', text: 'math worksheet' });
  expect(readHomework('math worksheet due fr', NOW)).toEqual({ kind: 'new', text: 'math worksheet' });
  expect(readHomework('homework finish the essay', NOW)).toEqual({ kind: 'new', text: 'finish the essay' });
});
it.each(['homework', 'my homework', 'what homework do I have', 'homework due tomorrow', 'assignments'])('%s is the list', (q) => expect(readHomework(q, NOW)).toEqual({ kind: 'list' }));
it.each(['when is rent due', 'due diligence', 'algebra test Friday', 'homework help', 'residue', 'what is due process'])('%s is not', (q) => expect(readHomework(q, NOW)).toBeNull());

const lesson = (name: string, days: number[]): Lesson => ({ id: name, name, start: 500, end: 550, days });
const ALL = [lesson('Algebra 2', [1, 3, 5]), lesson('English', [2, 4]), lesson('Biology', [1, 2]), lesson('Chemistry', [4])];
it('finds the class it is for', () => {
  expect(classFor('math worksheet', ALL)?.name).toBe('Algebra 2');
  expect(classFor('biology lab', ALL)?.name).toBe('Biology');
  expect(classFor('essay draft', ALL)?.name).toBe('English');
  // Could be either
  expect(classFor('science project', ALL)).toBeNull();
  expect(nextDayOf('Algebra 2', T, ALL, NO_TERM)).toBe(T + 2);
});
it('sorts out when', () => {
  expect([null, T - 1, T, T + 1, T + 4, T + 9].map((d) => whenDue(d, T))).toEqual(['Whenever', 'Overdue', 'Today', 'Tomorrow', 'This week', 'Later']);
  const h = (id: string, due: number | null, done: number | null = null) => ({ id, text: id, due, made: 0, done });
  expect(leftToDo([h('a', null), h('b', 5), h('c', 3), h('d', 1, 1)]).map((x) => x.id)).toEqual(['c', 'b', 'a']);
});
