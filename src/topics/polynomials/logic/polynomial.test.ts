import { describe, expect, it } from 'vitest';
import { checkPolynomial } from './check';
import { readPolynomial, realRoots, solvePolynomial } from './polynomial';

const answer = (s: string) => solvePolynomial(s).answer;
const roots = (s: string) => solvePolynomial(s).roots.map((r) => r.tex);

describe('recognising', () => {
  it.each(['x³ = 27', 'x^3 - 6x^2 + 11x - 6 = 0', 'factorise x³ - 7x - 6', 'x⁴ - 5x² + 4 = 0', '(x - 1)(x + 2)(x - 3) = 0'])('claims %s', (s) => expect(readPolynomial(s)).not.toBeNull());
  it.each(['x^2 + 5x + 6 = 0', 'expand (x + 1)^3', 'x³ + y = 2', 'simplify x³ × x⁴', '3x - 5 = 10', 'x^3 + 1 - x^3 = 2x'])('leaves %s alone', (s) => expect(readPolynomial(s)).toBeNull());
});

describe('solving', () => {
  it.each([
    ['x³ - 6x² + 11x - 6 = 0', ['1', '2', '3']],
    ['2x³ + 3x² - 8x + 3 = 0', ['-3', '\\frac{1}{2}', '1']],
    ['x⁴ - 5x² + 4 = 0', ['-2', '-1', '1', '2']],
    ['x³ + x² = 4x + 4', ['-2', '-1', '2']],
    ['x³ - 3x² + 3x - 1 = 0', ['1']],
    ['x³ = 27', ['3']],
    ['x³ = -8', ['-2']],
    ['x⁴ = 16', ['-2', '2']],
    ['2x³ = 250', ['5']],
    ['x³ = 10', ['\\sqrt[3]{10} \\approx 2.15']],
    ['x^4 + 1 = 0', []],
    ['x³ + 2x² - x = 0', ['-1 - \\sqrt{2}', '0', '-1 + \\sqrt{2}']],
    ['x³ - 2x² - 2x + 4 = 0', ['-\\sqrt{2}', '\\sqrt{2}', '2']],
    ['x³ - 2x - 5 = 0', ['2.09']],
    ['x³ - x - 1 = 0', ['1.32']],
    ['(x - 1)(x + 2)(x - 3) = 0', ['-2', '1', '3']],
    ['x^5 - x = 0', ['-1', '0', '1']],
  ])('%s', (s, expected) => expect(roots(s)).toEqual(expected));

  it('uses the factor theorem then factorises the quadratic', () => {
    expect(solvePolynomial('x³ - 6x² + 11x - 6 = 0').steps.map((t) => t.title)).toEqual([
      'Find a value of $x$ that makes it zero',
      'So $(x - 1)$ is a factor: divide it out',
      'Factorise the quadratic',
      'Set each factor equal to zero',
      'Solve each one',
      'Answer',
    ]);
  });

  it('finds every real root of a cubic with no neat roots', () => {
    const r = realRoots([1n, -3n, 0n, 1n]); // x³ − 3x + 1
    expect(r.map((x) => x.toFixed(2))).toEqual(['-1.88', '0.35', '1.53']);
    expect(roots('x³ - 3x + 1 = 0')).toEqual(['-1.88', '0.35', '1.53']);
  });

  it('writes several answers in one line', () => expect(answer('x³ - 6x² + 11x - 6 = 0')).toBe(String.raw`x = 1,\; x = 2 \;\text{or}\; x = 3`));
});

describe('factorising', () => {
  it.each([
    ['factorise x³ - 7x - 6', '\\left(x + 1\\right) \\left(x - 3\\right) \\left(x + 2\\right)'],
    ['factorise 2x³ - 2x', '2 x \\left(x - 1\\right) \\left(x + 1\\right)'],
    ['factorise x³ + x² + x + 1', '\\left(x + 1\\right) \\left(x^{2} + 1\\right)'],
  ])('%s', (s, expected) => expect(answer(s)).toBe(expected));
});

describe('checking', () => {
  const cubic = solvePolynomial('x³ - 6x² + 11x - 6 = 0');
  it.each([
    ['x = 1, x = 2 or x = 3', 'correct'],
    ['3, 1, 2', 'correct'],
    ['x = 1, x = 2', 'partial'],
    ['x = 4', 'incorrect'],
  ])('%s → %s', (s, status) => expect(checkPolynomial(s, cubic).status).toBe(status));

  it('accepts decimals to 2 d.p.', () => expect(checkPolynomial('x = 2.09', solvePolynomial('x³ - 2x - 5 = 0')).status).toBe('correct'));
  it('accepts a cube root as a decimal', () => expect(checkPolynomial('2.15', solvePolynomial('x³ = 10')).status).toBe('correct'));

  const fac = solvePolynomial('factorise x³ - 7x - 6');
  it.each([
    ['(x + 1)(x - 3)(x + 2)', 'correct'],
    ['(x + 2)(x + 1)(x - 3)', 'correct'],
    ['(x + 1)(x^2 - x - 6)', 'partial'],
    ['x^3 - 7x - 6', 'partial'],
    ['(x + 1)(x - 3)(x - 2)', 'incorrect'],
  ])('factorised %s → %s', (s, status) => expect(checkPolynomial(s, fac).status).toBe(status));
});
