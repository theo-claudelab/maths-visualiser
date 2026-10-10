import { describe, expect, it } from 'vitest';
import { checkRounding, fixed, readRounding, roundTo, sfToDp, solveRounding } from './rounding';
import { Fraction } from '@/core/math/fraction';

const expected = (s: string) => solveRounding(s).expected;

describe('rounding exactly', () => {
  it.each([
    ['3.14159', 2, '3.14'],
    ['2.996', 2, '3.00'],
    ['7.5', 0, '8'],
    ['-3.45', 1, '-3.5'],
    ['3456', -2, '3500'],
    ['0.125', 2, '0.13'],
  ])('%s to %s dp → %s', (x, dp, out) => expect(fixed(roundTo(Fraction.parse(x), dp), dp)).toBe(out));
  it('converts significant figures to decimal places', () => {
    expect(sfToDp(Fraction.parse('45678'), 3)).toBe(-2);
    expect(sfToDp(Fraction.parse('0.004567'), 2)).toBe(4);
  });
});

describe('reading and solving', () => {
  it.each([
    ['round 3.14159 to 2 decimal places', ['3.14']],
    ['2.996 to 2 dp', ['3.00']],
    ['round 45678 to 3 significant figures', ['45700']],
    ['0.004567 to 2 sf', ['0.0046']],
    ['2.996 to 3 s.f.', ['3.00']],
    ['round 3456 to the nearest 100', ['3500']],
    ['7.5 to the nearest whole number', ['8']],
    ['12345 to 1 sf', ['10000']],
    ['45 to the nearest 1000', ['0']],
    ['£3.456 to the nearest penny', ['3.46']],
    ['estimate 4.87 × 21.3 ÷ 0.48', ['200']],
    ['estimate 312 × 48', ['15000']],
    ['error interval for 7.4 rounded to 1 dp', ['7.35', '7.45']],
    ['a length is 12 cm to the nearest cm. find the bounds', ['11.5', '12.5']],
    ['6.3 truncated to 1 dp error interval', ['6.3', '6.4']],
    ['the bounds of 4500 to 2 significant figures', ['4450', '4550']],
  ])('%s', (s, out) => expect(expected(s)).toEqual(out));

  it.each(['3x - 5 = 10', '15% of 80', '2/3 + 1/4', 'share £60 in the ratio 2:3'])('leaves %s alone', (s) => expect(readRounding(s)).toBeNull());
});

describe('checking', () => {
  it('wants trailing zeros kept', () => {
    const s = solveRounding('2.996 to 2 dp');
    expect(checkRounding('3.00', s).status).toBe('correct');
    expect(checkRounding('3', s).status).toBe('partial');
    expect(checkRounding('2.99', s).status).toBe('incorrect');
  });
  it('checks both bounds', () => {
    const s = solveRounding('error interval for 7.4 rounded to 1 dp');
    expect(checkRounding('7.35 ≤ x < 7.45', s).status).toBe('correct');
    expect(checkRounding('7.35 ≤ x < 7.5', s).status).toBe('partial');
    expect(checkRounding('7.35', s).status).toBe('partial');
  });
});
