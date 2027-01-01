import { describe, expect, it } from 'vitest';
import { route } from '@/core/router';
import { topics } from '@/topics';
import { coming, when } from './logic/calendar';
import { LOOKS, isSouth, lookFor, readSeason, seasonOf } from './logic/looks';

const on = (y: number, m: number, d: number, south = false) => lookFor(new Date(y, m - 1, d, 21, 30), south);
describe('the look for the day', () => {
  it('follows the year', () => {
    const want: [number, number, string][] = [[1, 1, 'newyear'], [1, 2, 'winter'], [1, 10, 'awards'], [2, 6, 'lunar'], [2, 9, 'winter'], [2, 11, 'valentine'], [2, 14, 'valentine'], [2, 21, 'basketball'], [3, 9, 'eid'], [3, 14, 'awards'], [3, 16, 'patrick'], [3, 20, 'spring'], [3, 28, 'easter'], [3, 29, 'spring'], [4, 5, 'basketball'], [4, 6, 'spring'], [5, 28, 'movies'], [6, 30, 'movies'], [7, 2, 'fourth'], [7, 4, 'fourth'], [7, 5, 'summer'], [8, 25, 'school'], [9, 6, 'school'], [9, 7, 'fall'], [10, 20, 'halloween'], [10, 29, 'diwali'], [10, 31, 'halloween'], [11, 1, 'fall'], [11, 25, 'thanksgiving'], [11, 26, 'fall'], [12, 2, 'christmas'], [12, 17, 'movies'], [12, 24, 'hanukkah'], [12, 25, 'christmas'], [12, 28, 'hanukkah'], [12, 31, 'newyear']];
    for (const [m, d, id] of want) expect(on(2027, m, d).id, `${m}/${d}`).toBe(id);
  });
  it('draws the name for special days, and leaves it alone the rest of the time', () => {
    for (const [m, d] of [[1, 1], [2, 14], [3, 20], [7, 4], [10, 24], [10, 31], [12, 18], [12, 25], [6, 30]]) expect(on(2027, m, d).doodle, `${m}/${d}`).toBe(true);
    for (const [m, d] of [[1, 2], [3, 2], [5, 5], [7, 20], [10, 16], [11, 10], [12, 2]]) expect(on(2027, m, d).doodle, `${m}/${d}`).toBe(false);
    let plain = 0;
    for (let d = 1; d <= 365; d++) if (!on(2027, 1, d).doodle) plain++;
    expect(plain).toBeGreaterThan(220);
  });
  it('says what it is', () => {
    expect(on(2027, 12, 31).hello).toBe("It's New Year's Eve!");
    expect(on(2027, 1, 1).hello).toBe('Happy New Year!');
    expect(on(2027, 10, 30).hello).toBe('Halloween is tomorrow');
    expect(on(2027, 12, 5).hello).toBe('Christmas is 20 days away');
    expect(on(2027, 6, 30).hello).toBe('Shrek 5 is out today');
    expect(on(2027, 4, 4).hello).toBe('Men’s Final Four: on now');
  });
  it('carries on when the lists of dates run out, and turns round in the south', () => {
    for (let d = new Date(2040, 0, 1); d.getFullYear() === 2040; d = new Date(2040, d.getMonth(), d.getDate() + 1)) expect(LOOKS[lookFor(d).id]).toBeDefined();
    expect(on(2040, 7, 20).id).toBe('summer');
    expect([0, 3, 6, 9].map((m) => seasonOf(new Date(2027, m, 10), true))).toEqual(['summer', 'fall', 'winter', 'spring']);
    expect([isSouth('Australia/Sydney'), isSouth('America/Argentina/Salta'), isSouth('America/New_York')]).toEqual([true, true, false]);
  });
});
describe("what's coming up", () => {
  const now = new Date(2027, 0, 1, 23);
  it('is in order, within a year, and nothing twice', () => {
    const c = coming(now);
    expect(c[0].name).toBe("New Year's Day");
    expect(c.map((x) => x.date.getTime())).toEqual(c.map((x) => x.date.getTime()).sort((a, b) => a - b));
    expect(new Set(c.map((x) => `${x.name}${x.date}`)).size).toBe(c.length);
    expect(c.some((x) => x.name === 'The Batman: Part II')).toBe(false);
    expect(when(c.find((x) => x.name === 'Golden Globes')!, now)).toBe('in 9 days');
    expect(coming(new Date(2027, 3, 5)).some((x) => x.name === 'Men’s Final Four')).toBe(true);
    expect(coming(new Date(2027, 3, 6)).some((x) => x.name === 'Men’s Final Four')).toBe(false);
  });
  it('everything in it, and every idea, is a question with an answer', () => {
    const asked = [...coming(now).map((c) => c.ask), ...Object.values(LOOKS).flatMap((l) => l.ideas)];
    expect(asked.filter((q) => route(q, topics).kind !== 'match')).toEqual([]);
    expect(coming(now).filter((c) => { const r = route(c.ask, topics); return c.kind === 'screen' && !(r.kind === 'match' && r.module.id === 'watch'); }).map((c) => c.ask)).toEqual([]);
    expect(Object.values(LOOKS).flatMap((l) => l.ideas).filter((q) => { const r = route(q, topics); return r.kind === 'match' && r.module.id === 'lookup'; })).toEqual([]);
  });
  it('reads the ways of asking', () => {
    for (const q of ["what's coming up", 'upcoming events', 'upcoming movies', 'turn off snow', 'preview holidays', 'preview the seasonal looks', 'doodles', 'seasonal look', 'what season is it', 'movies coming out this year']) expect(readSeason(q), q).not.toBeNull();
    for (const q of ['season', 'snow', 'next holiday', 'upcoming holidays', 'Halloween movie', 'weather coming up']) expect(readSeason(q), q).toBeNull();
  });
});
