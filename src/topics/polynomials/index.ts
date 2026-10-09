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
};
