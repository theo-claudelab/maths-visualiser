import { Fraction } from '@/core/math/fraction';
import { evaluate } from '@/core/math/linear';
import { parseExpression } from '@/core/math/parser';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { PolynomialScene } from './components/PolynomialScene';
import { PolynomialError, readPolynomial, solvePolynomial } from './logic/polynomial';
import type { PolySolution } from './logic/polynomial';

/** Cubics and higher powers: the factor theorem, pure powers, and trial and improvement. */
export const polynomials: TopicModule<PolySolution> = {
  id: 'polynomials',
  name: 'Cubics & beyond',
  examples: [
    { input: 'x³ - 6x² + 11x - 6 = 0' },
    { input: 'x³ = 27' },
    { input: '2x³ + 3x² - 8x + 3 = 0' },
    { input: 'x⁴ - 5x² + 4 = 0' },
    { input: 'x³ - 2x - 5 = 0' },
    { input: 'factorise x³ - 7x - 6' },
  ],
  recognise(input) {
    if (!readPolynomial(input)) return null;
    try {
      const problem = solvePolynomial(input);
      const degree = problem.coefs.length - 1;
      const name = degree === 3 ? 'Cubic' : degree === 4 ? 'Quartic' : `Power ${degree}`;
      return { problem, badge: problem.kind === 'factorise' ? `Factorise · ${name.toLowerCase()}` : name };
    } catch (e) {
      if (e instanceof PolynomialError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: PolynomialScene,
  // A cubic with whole-number roots ("x³ − 6x² + 11x − 6 = 0") stays one: build it from three random roots
  similar(_problem, input, rand) {
    const m = /^\s*(factorise\s+)?x³\s*([+-][^=]*?)(\s*=\s*0)?\s*$/i.exec(input.replace(/[−–]/g, '-'));
    if (!m || /x⁴|\^/.test(input)) return null;
    // Only when the original has a whole-number root; otherwise it's a trial-and-improvement question
    try {
      const poly = parseExpression(`x³${m[2]}`);
      if (![-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].some((k) => evaluate(poly, { x: Fraction.of(k) }).isZero())) return null;
    } catch {
      return null;
    }
    const pick = () => (Math.floor(rand() * 11) - 5) || 2;
    const [a, b, c] = [pick(), pick(), pick()];
    const coefs = [-(a + b + c), a * b + b * c + c * a, -(a * b * c)];
    const term = (k: number, power: string) => (k === 0 ? '' : ` ${k < 0 ? '-' : '+'} ${Math.abs(k) === 1 && power ? '' : Math.abs(k)}${power}`);
    const body = `x³${term(coefs[0], 'x²')}${term(coefs[1], 'x')}${term(coefs[2], '')}`;
    return `${m[1] ?? ''}${body}${m[3] ? ' = 0' : ''}`;
  },
};
