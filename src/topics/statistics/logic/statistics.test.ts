import { describe, expect, it } from 'vitest';
import { below, fiveOf, readStatistics, similarStatistics, zFor } from './statistics';

const last = (q: string) => readStatistics(q)!.steps.at(-1)!.latex!;
describe('statistics', () => {
  it.each([
    ['sample standard deviation of 2, 4, 4, 4, 5, 5, 7, 9', '2.1381'],
    ['population standard deviation of 2, 4, 4, 4, 5, 5, 7, 9', '= 2'],
    ['variance of 1, 2, 3, 4, 5', '= 2.5'],
    ['z-score of 85 with mean 70 and standard deviation 10', '= 1.5'],
    ['z score 62 mean 70 sd 10', '= -0.8'],
    ['P(z < 1.96)', '0.975'],
    ['P(-1 < z < 1)', '0.6827'],
    ['probability above 130 with mean 100 and sd 15', '0.0228'],
    ['percent between 85 and 115 mean 100 standard deviation 15', '0.6827'],
    ['90th percentile with mean 70 and standard deviation 10', '82.82'],
    ['box plot of 3, 5, 7, 8, 9, 12, 30', '3,\\ 5,\\ 8,\\ 12,\\ 30'],
    ['iqr of 1, 2, 3, 4, 5, 6, 7, 8', '= 4'],
    ['outliers in 3, 5, 7, 8, 9, 12, 30', '30'],
    ['line of best fit for (1, 2), (2, 4), (3, 5), (4, 4), (5, 5)', '0.6x + 2.2'],
    ['line of best fit x: 1, 2, 3 y: 3, 5, 7', 'y = 2x + 1'],
    ['correlation of (1, 2), (2, 4), (3, 5), (4, 4), (5, 5)', '0.7746'],
  ])('%s', (q, want) => expect(last(q)).toContain(want));
  it('agrees with z-tables', () => {
    for (const [z, p] of [[0, 0.5], [1, 0.8413], [-1.28, 0.1003], [2.33, 0.9901], [3.5, 0.9998]]) expect(below(z)).toBeCloseTo(p, 4);
    expect(zFor(0.975)).toBeCloseTo(1.96, 3);
    expect(fiveOf([7, 1, 3, 9])).toEqual([1, 2, 5, 8, 9]);
  });
  it('explains a near miss', () => {
    const mark = (q: string, a: string) => readStatistics(q)!.check(a).status;
    expect(mark('sample standard deviation of 2, 4, 4, 4, 5, 5, 7, 9', '2')).toBe('partial');
    expect(mark('sample standard deviation of 2, 4, 4, 4, 5, 5, 7, 9', '2.14')).toBe('correct');
    expect(mark('box plot of 3, 5, 7, 8, 9, 12, 30', '3, 5, 8, 12, 30')).toBe('correct');
    expect(mark('P(z < 1.96)', '97.5%')).toBe('correct');
    expect(mark('line of best fit x: 1, 2, 3 y: 3, 5, 7', 'y = 2x + 1')).toBe('correct');
  });
  it('leaves other things alone', () => {
    for (const q of ['box', 'boxing', 'percent change from 40 to 50', 'probability of rolling a 6', 'normal heart rate', 'mean of 3, 4, 5', 'p(x) = x^2', 'chance of rain', 'percentile']) {
      let got: unknown;
      try { got = readStatistics(q); } catch { got = 'error'; }
      expect(got, q).toBeNull();
    }
  });
  it('makes new ones', () => {
    let k = 5;
    const rand = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (const q of ['standard deviation of 4, 7, 7, 9, 13', 'z-score of 85 with mean 70 and standard deviation 10', 'box plot of 3, 5, 7, 8, 9, 12, 30', 'line of best fit for (1, 2), (2, 4), (3, 5)', 'correlation of (1, 2), (2, 4), (3, 5)', 'P(z < 1.5)', '90th percentile with mean 70 and standard deviation 10', 'probability between 60 and 80 with mean 70 and standard deviation 10'])
      for (let i = 0; i < 20; i++) { const s = similarStatistics(readStatistics(q)!, q, rand)!; expect(readStatistics(s), s).toBeTruthy(); }
  });
});
