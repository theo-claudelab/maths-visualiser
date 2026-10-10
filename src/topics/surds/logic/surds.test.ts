import { describe, expect, it } from 'vitest';
import { checkSurds, readSurds, solveSurds, squareOut, surdTex, value, parseSurd } from './surds';


describe('surd arithmetic', () => {
  it('pulls out square factors', () => {
    expect(squareOut(72n)).toEqual([6n, 2n]);
    expect(squareOut(49n)).toEqual([7n, 1n]);
    expect(squareOut(15n)).toEqual([1n, 15n]);
  });
  it.each([
    ['√72', '6\\sqrt{2}'],
    ['√8 × √2', '4'],
    ['(1 + √2)^2', '3 + 2\\sqrt{2}'],
    ['√3 / √2', '\\frac{\\sqrt{6}}{2}'],
    ['(3 + √5)/2', '\\frac{3 + \\sqrt{5}}{2}'],
  ])('%s = %s', (s, tex) => expect(surdTex(value(parseSurd(s)))).toBe(tex));
});

describe('solving', () => {
  it.each([
    ['simplify √72', '6\\sqrt{2}', 'simplify'],
    ['3√12', '6\\sqrt{3}', 'simplify'],
    ['√49', '7', 'simplify'],
    ['sqrt(72)', '6\\sqrt{2}', 'simplify'],
    ['root 50', '5\\sqrt{2}', 'simplify'],
    ['√12 + √27', '5\\sqrt{3}', 'collect'],
    ['√50 − √8', '3\\sqrt{2}', 'collect'],
    ['√6 × √10', '2\\sqrt{15}', 'multiply'],
    ['2√3 × 5√6', '30\\sqrt{2}', 'multiply'],
    ['√72 ÷ √2', '6', 'divide'],
    ['(2 + √3)(1 − √3)', '-1 - \\sqrt{3}', 'expand'],
    ['(3 + √5)²', '14 + 6\\sqrt{5}', 'expand'],
    ['(√2 + 1)(√2 − 1)', '1', 'expand'],
    ['3(2 + √5)', '6 + 3\\sqrt{5}', 'expand'],
    ['rationalise 5/√2', '\\frac{5\\sqrt{2}}{2}', 'rationalise'],
    ['6/√3', '2\\sqrt{3}', 'rationalise'],
    ['6/(3 + √2)', '\\frac{18 - 6\\sqrt{2}}{7}', 'rationalise'],
    ['1/(√5 - 2)', '2 + \\sqrt{5}', 'rationalise'],
  ])('%s → %s', (s, answer, kind) => {
    const r = solveSurds(s);
    expect(r.answer).toBe(answer);
    expect(r.kind).toBe(kind);
  });
  it('uses the conjugate as written', () => expect(solveSurds('1/(√5 - 2)').steps[0].title).toBe('Multiply top and bottom by $\\sqrt{5} + 2$'));
  it.each(['3x + 2 = 5', '2/3 + 1/4', '45000 in standard form', 'x^2 = 4'])('leaves %s alone', (s) => expect(readSurds(s)).toBeNull());
  it('refuses negative roots', () => expect(() => solveSurds('√(-4)')).toThrow(/negative/));
});

describe('checking', () => {
  it.each([
    ['simplify √72', '6√2', 'correct'],
    ['simplify √72', '6sqrt(2)', 'correct'],
    ['simplify √72', '3√8', 'partial'],
    ['simplify √72', '√72', 'partial'],
    ['simplify √72', '6√3', 'incorrect'],
    ['rationalise 5/√2', '5√2/2', 'correct'],
    ['rationalise 5/√2', '5/√2', 'partial'],
    ['√12 + √27', '5√3', 'correct'],
    ['√12 + √27', '2√3 + 3√3', 'partial'],
    ['(3 + √5)²', '14 + 6√5', 'correct'],
  ])('%s: %s → %s', (q, a, status) => expect(checkSurds(a, solveSurds(q)).status).toBe(status));
});
