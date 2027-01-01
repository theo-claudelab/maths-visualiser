import { describe, expect, it } from 'vitest';
import { dayOf } from '@/core/log';
import { NO_TERM, leftText, letterOn, lessonsOn, momentAt, readClasses, whyOff } from './classes';
import type { Lesson } from './classes';

const lesson = (name: string, start: number, days = [1, 2, 3, 4, 5], letter?: 'A' | 'B'): Lesson => ({ id: name, name, start, end: start + 50, days, ...(letter && { letter }) });
const all = [lesson('Biology', 480), lesson('Gym', 540, [1, 3, 5]), lesson('Art', 600, [1, 2, 3, 4, 5], 'A'), lesson('Music', 600, [1, 2, 3, 4, 5], 'B')];
// Tuesday, February 2, 2027
const at = (d: number, h: number, m = 0, month = 1) => new Date(2027, month, d, h, m);
const day = (d: number, month = 1) => dayOf(at(d, 12, 0, month));

describe('reading', () => {
  it.each(['class schedule', 'my class schedule', 'my classes', 'bell schedule'])('%s', (q) => expect(readClasses(q)).toEqual({ kind: 'all' }));
  it.each(["what's next", 'next class', 'what class do i have next', 'what class am I in'])('%s', (q) => expect(readClasses(q)).toEqual({ kind: 'next' }));
  it.each(['when does school end', 'what time does school get out', 'how long until school is over', 'when does the bell ring'])('%s', (q) => expect(readClasses(q)).toEqual({ kind: 'end' }));
  it('days', () => {
    expect(readClasses('classes tomorrow', at(2, 9))).toEqual({ kind: 'day', day: day(3) });
    expect(readClasses('what classes do I have on Friday', at(2, 9))).toEqual({ kind: 'day', day: day(5) });
  });
  it('finds yours by name, and leaves the rest alone', () => {
    expect(readClasses('when is biology', at(2, 9), all)).toEqual({ kind: 'find', name: 'Biology' });
    expect(readClasses('when is Easter', at(2, 9), all)).toBeNull();
    for (const q of ['schedule', 'social classes', 'working class', 'class']) expect(readClasses(q, at(2, 9), all)).toBeNull();
  });
});
describe('the day', () => {
  it('knows what is on and what is next', () => {
    expect(momentAt(at(1, 8, 10), all.slice(0, 2), NO_TERM)).toMatchObject({ now: { name: 'Biology' }, next: { lesson: { name: 'Gym' }, day: day(1) }, over: false });
    expect(momentAt(at(1, 8, 55), all.slice(0, 2), NO_TERM)).toMatchObject({ now: null, next: { lesson: { name: 'Gym' } } });
    expect(momentAt(at(1, 15), all.slice(0, 2), NO_TERM)).toMatchObject({ over: true, next: { lesson: { name: 'Biology' }, day: day(2) } });
  });
  it('skips weekends, federal holidays and breaks', () => {
    // Friday the 12th, then a weekend, then Presidents' Day
    expect(whyOff(day(15), NO_TERM)).toMatch(/President|Washington/);
    expect(momentAt(at(12, 20), all.slice(0, 1), NO_TERM).next?.day).toBe(day(16));
    const off = { ...NO_TERM, off: [[day(16), day(18)]] as [number, number][] };
    expect(momentAt(at(12, 20), all.slice(0, 1), off).next?.day).toBe(day(19));
    expect(whyOff(day(15), { ...NO_TERM, on: [day(15)] })).toBeNull();
  });
  it('takes turns between A and B days, and days off do not use one up', () => {
    const t = { ...NO_TERM, ab: { day: day(11), letter: 'A' as const } };
    expect([11, 12, 13, 15, 16, 17].map((d) => letterOn(day(d), t))).toEqual(['A', 'B', null, null, 'A', 'B']);
    expect([10, 9].map((d) => letterOn(day(d), t))).toEqual(['B', 'A']);
    expect(lessonsOn(day(12), all, t).map((l) => l.name)).toEqual(['Biology', 'Gym', 'Music']);
  });
});
it('says how long is left', () => {
  expect(leftText(61_000)).toBe('1:01');
  expect(leftText(3_600_000 + 20 * 60_000)).toBe('1 h 20 min');
  expect(leftText(3_600_000)).toBe('1 h');
});
