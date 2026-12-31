import { describe, expect, it } from 'vitest';
import { addMonths, daysBetween, easter, monthGrid, readDates, spanText, weekNumber } from './dates';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const now = new Date(2026, 11, 31, 16, 0); // Thursday 31 December 2026
const read = (s: string) => readDates(s, now);

describe('calendar', () => {
  it('Easter', () => {
    expect(easter(2024)).toEqual(d(2024, 3, 31));
    expect(easter(2025)).toEqual(d(2025, 4, 20));
    expect(easter(2027)).toEqual(d(2027, 3, 28));
  });
  it('weeks start on Sunday, and week 1 has January 1', () => {
    expect(weekNumber(d(2026, 12, 31))).toBe(53);
    expect(weekNumber(d(2027, 1, 1))).toBe(1);
    expect(weekNumber(d(2027, 1, 2))).toBe(1);
    expect(weekNumber(d(2027, 1, 3))).toBe(2);
  });
  it('months and spans', () => {
    expect(addMonths(d(2026, 1, 31), 1)).toEqual(d(2026, 2, 28));
    expect(spanText(d(2024, 1, 31), d(2024, 3, 1))).toBe('1 month, 1 day');
    expect(spanText(d(2000, 2, 29), d(2001, 2, 28))).toBe('1 year');
    expect(daysBetween(d(2026, 3, 1), d(2026, 6, 25))).toBe(116);
    expect(monthGrid(d(2026, 2, 10)).filter(Boolean)).toHaveLength(28);
  });
});

describe('reading', () => {
  it.each<[string, Date]>([
    ['days until christmas', d(2027, 12, 25)],
    ['days since christmas', d(2026, 12, 25)],
    ['how long until 14 feb?', d(2027, 2, 14)],
    ['what day was 20 July 1969', d(1969, 7, 20)],
    ['July 20, 1969', d(1969, 7, 20)],
    ['25/12/2030', d(2030, 12, 25)],
    ['3/4/2027', d(2027, 3, 4)],
    ['thanksgiving 2027', d(2027, 11, 25)],
    ['labor day 2027', d(2027, 9, 6)],
    ["mother's day 2027", d(2027, 5, 9)],
    ['memorial day 2027', d(2027, 5, 31)],
    ['4th of july 2027', d(2027, 7, 4)],
    ['election day 2028', d(2028, 11, 7)],
    ['2030-12-25', d(2030, 12, 25)],
    ['next friday', d(2027, 1, 1)],
    ['days until thursday', d(2027, 1, 7)],
    ['last thursday', d(2026, 12, 24)],
    ['new year', d(2027, 1, 1)],
    ['easter 2030', d(2030, 4, 21)],
    ['29 february', d(2028, 2, 29)],
  ])('%s', (s, want) => expect(read(s)).toMatchObject({ kind: 'date', date: want }));
  it('moves from a date', () => {
    expect(read('90 days from now')).toMatchObject({ date: d(2027, 3, 31) });
    expect(read('3 weeks ago')).toMatchObject({ date: d(2026, 12, 10) });
    expect(read('2 months after 31 december 2026')).toMatchObject({ date: d(2027, 2, 28) });
    expect(read('in a week')).toMatchObject({ date: d(2027, 1, 7) });
  });
  it('ages and gaps', () => {
    expect(read('born 4 May 2008')).toEqual({ kind: 'age', born: d(2008, 5, 4) });
    expect(read('1 march 2026 to 25 june 2026')).toMatchObject({ kind: 'between' });
  });
  it('explains impossible dates', () => {
    expect(() => read('31 february 2026')).toThrow("February 2026 doesn't have a day 31");
    expect(() => read('29 february 2027')).toThrow();
    expect(() => read('born 4 may 2050')).toThrow("hasn't happened");
  });
  it.each(['3 pens cost £4', 'mean of 2, 3', 'x to y', 'march of the penguins'])('leaves %s alone', (s) => expect(read(s)).toBeNull());
});
