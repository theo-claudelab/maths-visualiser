import { describe, expect, it } from 'vitest';
import { asFraction, calculate } from './calculate';

describe('calculator', () => {
  it.each<[string, number]>([
    ['12 * 7 + 3', 87], ['2 + 3 * 4', 14], ['(2 + 3) × 4²', 80], ['10 - 4 - 3', 3], ['2^3^2', 512], ['-3^2', -9], ['(-3)^2', 9], ['2^-1', 0.5],
    ['0.1 + 0.2', 0.3], ['100 / 8 / 2', 6.25], ['25 x 4', 100], ['6!', 720], ['50 * 10%', 5], ['2(3 + 4)', 14], ['√16 + 1', 5], ['sqrt(2) * sqrt(2)', 2],
    ['1,000,000 * 3', 3_000_000], ['what is 7 times 6?', 42], ['10 divided by 4 =', 2.5], ['sin 30 + 1', 1.5], ['3 - -2', 5],
  ])('%s = %d', (s, v) => expect(calculate(s)?.value).toBeCloseTo(v, 12));
  it('answers the finished part while typing', () => {
    expect(calculate('12 * 7 +')).toMatchObject({ value: 84, partial: true });
    expect(calculate('12 * (3 + 4')).toMatchObject({ value: 84 });
  });
  it('says why there is no answer', () => {
    expect(() => calculate('5 / 0 + 1')).toThrow("can't divide by 0");
    expect(() => calculate('sqrt(0 - 4)')).toThrow('square root');
    expect(() => calculate('200!')).toThrow('too big');
  });
  it.each(['12', '3x + 2', '12 *', 'hello', '1, 2, 3', '5 = 5', '2 3', ''])('leaves "%s" alone', (s) => expect(calculate(s)).toBeNull());
  it('fractions', () => {
    expect(asFraction(0.375)).toEqual([3, 8]);
    expect(asFraction(-1 / 3)).toEqual([-1, 3]);
    expect(asFraction(Math.PI)).toBeNull();
  });
});
