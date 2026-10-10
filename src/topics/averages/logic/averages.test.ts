import { describe, expect, it } from 'vitest';
import { checkAverages, readAverages, solveAverages } from './averages';

const res = (s: string) => {
  const r = solveAverages(s);
  return Object.fromEntries(Object.entries(r.results).map(([k, v]) => [k, v!.map((x) => x.toLatex({ decimals: true }))]));
};

describe('averages', () => {
  it('works out all four', () => expect(res('mean, median, mode and range of 4, 7, 7, 9, 12')).toEqual({ mean: ['7.8'], median: ['7'], mode: ['7'], range: ['8'] }));
  it('"averages" means all four', () => expect(Object.keys(res('find the averages of 3, 8, 2, 8, 5, 1'))).toEqual(['mean', 'median', 'mode', 'range']));
  it('takes the median of an even list halfway', () => expect(res('median of 12, 5, 9, 3')).toEqual({ median: ['7'] }));
  it('finds two modes', () => expect(res('mode of 2, 3, 3, 5, 5')).toEqual({ mode: ['3', '5'] }));
  it('finds no mode', () => expect(res('mode of 1, 2, 3')).toEqual({ mode: [] }));
  it('handles negatives', () => expect(res('range of -3, 5, 2')).toEqual({ range: ['8'] }));
  it('keeps exact means', () => expect(res('mean of 1, 2, 2')).toEqual({ mean: ['\\frac{5}{3}'] }));
  it('sorts by sliding the same tokens', () => {
    const r = solveAverages('median of 9, 3, 5');
    expect(r.steps[0].frames![0].map((t) => t.id)).toEqual(['v1', 'v2', 'v0']);
  });
  it.each([
    ['mean of 6, 7, 9, 10 and x is 8', '8'],
    ['the mean of 4, x and 10 is 7', '7'],
    ['mean of 2, 5, ? is 4', '5'],
  ])('finds the missing value: %s', (s, x) => expect(solveAverages(s).missing!.found.toLatex()).toBe(x));
  it.each(['3, 5, 2, 5, 7', 'x: 0, 1, 2 f: 3, 7, 5 mean', 'what is the mean', '3x + 2 = 11', '0<x≤10: 4, 10<x≤20: 9 mean'])('leaves %s alone', (s) => expect(readAverages(s)).toBeNull());
});

describe('checking', () => {
  const all = solveAverages('mean, median, mode and range of 4, 7, 7, 9, 12');
  it.each([
    ['mean 7.8, median 7, mode 7, range 8', 'correct'],
    ['7.8, 7, 7, 8', 'correct'],
    ['mean 7.8, median 9, mode 7, range 8', 'partial'],
    ['mean 7.8', 'partial'],
    ['mean 5 median 9', 'incorrect'],
    ['hello', 'invalid'],
  ])('%s → %s', (a, s) => expect(checkAverages(a, all).status).toBe(s));
  it('accepts a rounded mean', () => expect(checkAverages('1.67', solveAverages('mean of 1, 2, 2')).status).toBe('correct'));
  it('accepts a fraction mean', () => expect(checkAverages('5/3', solveAverages('mean of 1, 2, 2')).status).toBe('correct'));
  it('checks two modes', () => expect(checkAverages('3 and 5', solveAverages('mode of 2, 3, 3, 5, 5')).status).toBe('correct'));
  it('checks no mode', () => expect(checkAverages('no mode', solveAverages('mode of 1, 2, 3')).status).toBe('correct'));
  it('checks a missing value', () => expect(checkAverages('x = 8', solveAverages('mean of 6, 7, 9, 10 and x is 8')).status).toBe('correct'));
});
