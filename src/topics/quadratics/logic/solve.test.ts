import { describe, expect, it } from 'vitest';
import { factorPairs, isQuadraticInput, rootDecimal, rootTex, simplifySqrt, solveQuadratic } from './solve';

const roots = (s: string) => solveQuadratic(s).roots.map(rootTex);
const titles = (s: string) => solveQuadratic(s).steps.map((st) => st.title);

describe('recognising quadratics', () => {
  it('accepts quadratic equations and expressions', () => {
    expect(isQuadraticInput('x^2 + 5x + 6 = 0')).toBe(true);
    expect(isQuadraticInput('x² - 4 = 0')).toBe(true);
    expect(isQuadraticInput('factorise x^2 + 5x + 6')).toBe(true);
    expect(isQuadraticInput('(x + 2)(x + 3)')).toBe(true);
    expect(isQuadraticInput('x(x + 3) = 10')).toBe(true);
  });
  it('leaves linear problems and simpler expressions alone', () => {
    expect(isQuadraticInput('expand 3(x + 2)')).toBe(false);
    expect(isQuadraticInput('factorise 6x + 9')).toBe(false);
    expect(isQuadraticInput('3x - 5 = 10')).toBe(false);
    expect(isQuadraticInput('3x - 5 < 10')).toBe(false);
    expect(isQuadraticInput('2(x + 1) >= x - 4')).toBe(false);
  });
});

describe('solving by factorising', () => {
  it('a = 1', () => {
    expect(roots('x^2 + 5x + 6 = 0')).toEqual(['-3', '-2']);
    const s = solveQuadratic('x^2 + 5x + 6 = 0');
    expect(s.pairSearch?.found?.map(Number).sort()).toEqual([2, 3]);
    expect(s.steps.map((st) => st.latex)).toContain('\\left(x + 3\\right) \\left(x + 2\\right) = 0');
  });
  it('rearranges first', () => {
    expect(roots('x^2 = 5x - 6')).toEqual(['2', '3']);
    expect(roots('x(x + 3) = 10')).toEqual(['-5', '2']);
    expect(titles('x^2 = 5x - 6')).toContain('Make the right-hand side zero');
  });
  it('a ≠ 1 by splitting the middle term', () => {
    expect(roots('2x^2 + 3x - 2 = 0')).toEqual(['-2', '\\frac{1}{2}']);
    expect(titles('2x^2 + 3x - 2 = 0')).toContain('Factorise each pair');
    expect(roots('6x^2 - 7x - 3 = 0')).toEqual(['-\\frac{1}{3}', '\\frac{3}{2}']);
  });
  it('divides out a common factor and fixes a negative x² term', () => {
    expect(roots('2x^2 + 10x + 12 = 0')).toEqual(['-3', '-2']);
    expect(titles('2x^2 + 10x + 12 = 0')).toContain('Divide both sides by $2$');
    expect(roots('-x^2 + x + 6 = 0')).toEqual(['-2', '3']);
  });
  it('repeated roots', () => {
    expect(roots('x^2 - 6x + 9 = 0')).toEqual(['3']);
  });
  it('takes out x when there is no constant', () => {
    expect(roots('x^2 - 5x = 0')).toEqual(['0', '5']);
    expect(roots('3x^2 = 12x')).toEqual(['0', '4']);
  });
  it('goes straight to the brackets when already factorised', () => {
    const s = solveQuadratic('(x - 4)(2x + 1) = 0');
    expect(s.steps[0].title).toBe('Set each bracket equal to zero');
    expect(s.roots.map(rootTex)).toEqual(['-\\frac{1}{2}', '4']);
  });
});

describe('square roots', () => {
  it('x² = k', () => {
    expect(roots('x^2 - 9 = 0')).toEqual(['-3', '3']);
    expect(roots('2x^2 = 50')).toEqual(['-5', '5']);
    expect(roots('x^2 = 7')).toEqual(['-\\sqrt{7}', '\\sqrt{7}']);
    expect(roots('x^2 + 4 = 0')).toEqual([]);
  });
});

describe('quadratic formula', () => {
  it('gives exact surds and 2 d.p. decimals', () => {
    const s = solveQuadratic('x^2 + 4x + 1 = 0');
    expect(s.roots.map(rootTex)).toEqual(['-2 - \\sqrt{3}', '-2 + \\sqrt{3}']);
    expect(s.roots.map(rootDecimal)).toEqual(['-3.73', '-0.27']);
    expect(titles('x^2 + 4x + 1 = 0')).toContain('Use the quadratic formula');
  });
  it('keeps a denominator when needed', () => {
    const s = solveQuadratic('2x^2 - 3x - 4 = 0');
    expect(s.roots.map(rootDecimal)).toEqual(['-0.85', '2.35']);
    expect(rootTex(s.roots[1])).toBe('\\frac{3 + \\sqrt{41}}{4}');
  });
  it('spots no real solutions', () => {
    expect(solveQuadratic('x^2 + x + 1 = 0').roots).toEqual([]);
    expect(solveQuadratic('x^2 + x + 1 = 0').answer).toMatch(/no real/);
  });
  it('agrees with the numeric roots on many quadratics', () => {
    for (let a = -3; a <= 3; a++) {
      if (!a) continue;
      for (let b = -6; b <= 6; b += 2) {
        for (let c = -7; c <= 7; c += 3) {
          const q = `${a}x^2 + ${b}x + ${c} = 0`;
          const s = solveQuadratic(q);
          for (const r of s.roots) {
            const x = Number(rootDecimal(r));
            expect(Math.abs(a * x * x + b * x + c), q).toBeLessThan(0.1 * Math.max(1, Math.abs(a * x)));
          }
          const D = b * b - 4 * a * c;
          expect(s.roots.length, q).toBe(D < 0 ? 0 : D === 0 ? 1 : 2);
        }
      }
    }
  });
});

describe('expressions', () => {
  it('expands double brackets showing four terms', () => {
    const s = solveQuadratic('(x + 3)(x - 2)');
    expect(s.kind).toBe('expand');
    expect(s.steps[0].latex).toBe('x^{2} - 2x + 3x - 6');
    expect(s.answer).toBe('x^{2} + x - 6');
  });
  it('expands squares', () => {
    expect(solveQuadratic('(x - 5)^2').answer).toBe('x^{2} - 10x + 25');
  });
  it('factorises', () => {
    expect(solveQuadratic('x^2 + 5x + 6').answer).toBe('\\left(x + 3\\right)\\left(x + 2\\right)');
    expect(solveQuadratic('factorise x^2 - 25').answer).toBe('\\left(x + 5\\right)\\left(x - 5\\right)');
    expect(solveQuadratic('2x^2 + 4x').answer).toBe('2x\\left(x + 2\\right)');
    expect(solveQuadratic('3x^2 + 9x + 6').answer).toBe('3\\left(x + 2\\right)\\left(x + 1\\right)');
    expect(solveQuadratic('2x^2 + 3x - 2').answer).toBe('\\left(2x - 1\\right)\\left(x + 2\\right)');
    expect(solveQuadratic('x^2 + x + 1').steps.some((s) => s.title.includes("doesn't factorise"))).toBe(true);
  });
});

describe('helpers', () => {
  it('simplifies surds', () => {
    expect(simplifySqrt(48n)).toEqual([4n, 3n]);
    expect(simplifySqrt(7n)).toEqual([1n, 7n]);
  });
  it('lists factor pairs', () => {
    expect(factorPairs(6n)).toContainEqual([2n, 3n]);
    expect(factorPairs(-6n)).toContainEqual([-2n, 3n]);
  });
});

import { checkQuadraticAnswer } from './check';

describe('checkQuadraticAnswer', () => {
  const s = solveQuadratic('x^2 + 5x + 6 = 0');
  it('marks root lists in any format', () => {
    expect(checkQuadraticAnswer('x = -2, x = -3', s).status).toBe('correct');
    expect(checkQuadraticAnswer('-3 or -2', s).status).toBe('correct');
    expect(checkQuadraticAnswer('x = -2', s).status).toBe('partial');
    expect(checkQuadraticAnswer('2, 3', s).message).toMatch(/signs/);
    expect(checkQuadraticAnswer('banana', s).status).toBe('invalid');
  });
  it('accepts 2 d.p. for surd roots', () => {
    const f = solveQuadratic('x^2 + 4x + 1 = 0');
    expect(checkQuadraticAnswer('x = -0.27 or x = -3.73', f).status).toBe('correct');
    expect(checkQuadraticAnswer('-0.3, -3.7', f).message).toMatch(/2 decimal/);
  });
  it('marks factorising and expanding', () => {
    const f = solveQuadratic('x^2 + 5x + 6');
    expect(checkQuadraticAnswer('(x + 2)(x + 3)', f).status).toBe('correct');
    expect(checkQuadraticAnswer('x^2 + 5x + 6', f).status).toBe('partial');
    expect(checkQuadraticAnswer('(x + 1)(x + 6)', f).status).toBe('incorrect');
    const g = solveQuadratic('3x^2 + 9x + 6');
    expect(checkQuadraticAnswer('(3x + 3)(x + 2)', g).status).toBe('partial');
    const e = solveQuadratic('(x + 3)(x - 2)');
    expect(checkQuadraticAnswer('x^2 + x - 6', e).status).toBe('correct');
  });
});
