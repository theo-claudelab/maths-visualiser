import { describe, expect, it } from 'vitest';
import { dayOf } from '@/core/log';
import { about, byKind, kindOf, periods, readSpending, startOf } from './spending';
import type { Spent } from './spending';

// Wednesday, February 3, 2027
const now = new Date(2027, 1, 3, 12);
const today = dayOf(now);
describe('reading', () => {
  it.each([
    ['spent $12 on lunch', 12, 'Lunch', 0], ['I spent 4.50 on a coffee yesterday', 4.5, 'Coffee', 1], ['bought a hoodie for $1,040', 1040, 'Hoodie', 0], ['paid 20 bucks for gas on Monday', 20, 'Gas', 2], ['spent $9 on tacos last night', 9, 'Tacos', 1],
  ])('%s', (q, amount, what, ago) => expect(readSpending(q, now)).toEqual({ kind: 'add', amount, what, day: today - ago }));
  it('asks', () => {
    expect(readSpending('my spending')).toEqual({ kind: 'list', every: 'week', about: null });
    expect(readSpending('how much have I spent on food this month')).toEqual({ kind: 'list', every: 'month', about: 'food' });
    expect(readSpending('spending limit $50 a week')).toEqual({ kind: 'limit', amount: 50, every: 'week' });
  });
  it.each(['government spending', 'spent', 'spent time', '$12', 'spent $0 on lunch'])('leaves %s alone', (q) => expect(readSpending(q)).toBeNull());
});
it.each([['Lunch', 'food'], ['Movie tickets', 'out'], ['Uber', 'travel'], ['Uber Eats', 'food'], ['Las Vegas', 'other'], ['Birthday present', 'gifts'], ['Basketball shoes', 'clothes'], ['Robux', 'fun']])('%s is %s', (what, kind) => expect(kindOf(what)).toBe(kind));
it('adds up by week and kind', () => {
  const x = (day: number, amount: number, what: string): Spent => ({ id: `${day}${what}`, day, amount, what, kind: kindOf(what), at: 0 });
  const list = [x(today, 10.1, 'Lunch'), x(today - 1, 0.2, 'Snacks'), x(today - 4, 7, 'Bus'), x(today - 40, 3, 'Pens')];
  expect(startOf(today, 'week')).toBe(today - 3);
  expect(startOf(today, 'month')).toBe(today - 2);
  expect(periods(list, today, 'week', 3).map((p) => p.sum)).toEqual([0, 7, 10.3]);
  expect(byKind(list)[0]).toEqual({ kind: 'food', sum: 10.3 });
  expect(about(list, 'food')).toHaveLength(2);
  expect(about(list, 'pens')).toHaveLength(1);
});
