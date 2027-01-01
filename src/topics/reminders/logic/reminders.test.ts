import { expect, it } from 'vitest';
import { dayOf } from '@/core/log';
import { USUAL, comingReminders, readReminders } from './reminders';
import type { Stuff } from './reminders';

const now = new Date(2027, 2, 10, 12); // a Wednesday
const T = dayOf(now);
const habit = (name: string, done: number[] = []) => ({ id: name, name, days: [0, 1, 2, 3, 4, 5, 6], times: null, made: 0, done });
const none: Stuff = { habits: [], homework: [], lessons: [], terms: [], decks: [], plans: [] };
const at = (r: { at: number }) => new Date(r.at);

it('says nothing when nothing’s on or there’s nothing to say', () => {
  expect(comingReminders({}, { ...none, habits: [habit('Read')] }, now)).toEqual([]);
  expect(comingReminders(USUAL, none, now)).toEqual([]);
});
it('leaves out a habit that’s been done', () => {
  const r = comingReminders({ habits: USUAL.habits }, { ...none, habits: [habit('Read', [T])] }, now);
  expect(at(r[0]).getDate()).toBe(11);
  expect(at(r[0]).getHours()).toBe(19);
  expect(comingReminders({ habits: USUAL.habits }, { ...none, habits: [habit('Read'), habit('Run')] }, now)[0]).toMatchObject({ title: '2 habits to go today', body: 'Read and Run.' });
});
it('comes the evening before homework is due, once', () => {
  const homework = [{ id: '1', text: 'Worksheet', due: T + 2, klass: 'Algebra', made: 0, done: null }, { id: '2', text: 'Done', due: T + 2, made: 0, done: T }];
  const r = comingReminders({ homework: 18 * 60 }, { ...none, homework }, now);
  expect(r.map((x) => [at(x).getDate(), at(x).getHours(), x.title, x.body])).toEqual([[11, 18, 'Worksheet is due tomorrow', 'For Algebra.']]);
});
it('comes before each class, but not ones that have been', () => {
  const lessons = [{ id: 'l', name: 'English', start: 9 * 60, end: 10 * 60, days: [1, 2, 3, 4, 5], room: '12' }];
  const r = comingReminders({ classes: 10 }, { ...none, lessons }, now);
  expect(r[0].title).toBe('English in 10 minutes');
  expect([at(r[0]).getDate(), at(r[0]).getHours(), at(r[0]).getMinutes()]).toEqual([11, 8, 50]);
  expect(r).toHaveLength(4); // Thursday, Friday, Monday, Tuesday
  expect(r.every((x) => x.until > x.at)).toBe(true);
  expect(new Set(r.map((x) => x.id)).size).toBe(r.length);
});
it('knows when it’s asked for', () => {
  for (const q of ['my reminders', 'reminders', 'homework reminders', 'remind me about my homework']) expect(readReminders(q), q).toBeTruthy();
  for (const q of ['remind me', 'remind me to call mom at 5']) expect(readReminders(q), q).toBeNull();
});
