import { describe, expect, it } from 'vitest';
import { Fraction, frac, gcd, lcm } from './fraction';

describe('Fraction', () => {
  it('stores values in lowest terms with a positive denominator', () => {
    const f = Fraction.of(6, -8);
    expect(f.n).toBe(-3n);
    expect(f.d).toBe(4n);
  });

  it('rejects a zero denominator', () => {
    expect(() => Fraction.of(1, 0)).toThrow();
    expect(() => frac(1).div(0)).toThrow();
  });

  it('does exact arithmetic where floats fail', () => {
    expect(frac('0.1').add('0.2').eq('0.3')).toBe(true);
    expect(frac(1).div(3).mul(3).eq(1)).toBe(true);
    expect(frac('1/3').add('1/6').toString()).toBe('1/2');
    expect(frac('2/3').sub('3/4').toString()).toBe('-1/12');
    expect(frac(-2).pow(3).toString()).toBe('-8');
    expect(frac('2/3').pow(-2).toString()).toBe('9/4');
  });

  it('parses integers, decimals, fractions and scientific notation', () => {
    expect(frac('-12').toString()).toBe('-12');
    expect(frac('2.5').toString()).toBe('5/2');
    expect(frac('.75').toString()).toBe('3/4');
    expect(frac('-0.125').toString()).toBe('-1/8');
    expect(frac('3/-6').toString()).toBe('-1/2');
    expect(frac('1.5e2').toString()).toBe('150');
    expect(frac(0.1).toString()).toBe('1/10');
    expect(() => frac('abc')).toThrow();
    expect(() => frac('.')).toThrow();
  });

  it('compares values', () => {
    expect(frac('1/3').lt('0.34')).toBe(true);
    expect(frac(-2).gt(-3)).toBe(true);
    expect(frac('2/4').eq('1/2')).toBe(true);
    expect(frac(0).sign()).toBe(0);
  });

  it('floors and ceils correctly for negatives', () => {
    expect(frac('7/2').floor()).toBe(3n);
    expect(frac('7/2').ceil()).toBe(4n);
    expect(frac('-7/2').floor()).toBe(-4n);
    expect(frac('-7/2').ceil()).toBe(-3n);
    expect(frac(-3).floor()).toBe(-3n);
    expect(frac(-3).ceil()).toBe(-3n);
  });

  it('formats as LaTeX', () => {
    expect(frac('-5/3').toLatex()).toBe('-\\frac{5}{3}');
    expect(frac(4).toLatex()).toBe('4');
    expect(frac('5/2').toLatex({ decimals: true })).toBe('2.5');
    expect(frac('1/3').toLatex({ decimals: true })).toBe('\\frac{1}{3}');
  });

  it('writes exact decimals', () => {
    expect(frac('-1/8').toDecimalString()).toBe('-0.125');
    expect(frac('1/20').toDecimalString()).toBe('0.05');
    expect(frac('7/4').toDecimalString()).toBe('1.75');
    expect(frac('1/3').isTerminating()).toBe(false);
  });

  it('computes gcd and lcm', () => {
    expect(gcd(12n, -18n)).toBe(6n);
    expect(lcm(4n, 6n)).toBe(12n);
  });
});
