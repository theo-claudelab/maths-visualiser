import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { QuadraticError, isQuadraticInput, solveQuadratic } from './logic/solve';
import type { QuadraticSolution } from './logic/solve';

const QuadraticScene = lazyScene(() => import('./components/QuadraticScene'), 'QuadraticScene');

export const quadratics: TopicModule<QuadraticSolution> = {
  id: 'quadratics',
  name: 'Quadratics',
  examples: [
    { input: 'x² + 5x + 6 = 0' },
    { input: '2x² + 3x - 2 = 0' },
    { input: 'x² + 4x + 1 = 0' },
    { input: 'x(x + 3) = 10' },
    { input: 'factorise x² - 25' },
    { input: 'complete the square x² + 6x + 5' },
    { input: 'complete the square 2x² - 8x + 3' },
    { input: 'x² + 4x - 3 = 0 by completing the square' },
    { input: 'turning point of y = x² - 2x - 8' },
    { input: '(x + 3)(x - 2)' },
  ],
  recognise(input) {
    if (!isQuadraticInput(input)) return null;
    try {
      const problem = solveQuadratic(input);
      const badge =
        problem.kind === 'square' ? 'Completing the square' : problem.method === 'square' ? 'Quadratic · completing the square' : problem.kind === 'equation' ? 'Quadratic' : problem.kind === 'factorise' ? 'Factorise' : 'Expand';
      return { problem, badge };
    } catch (e) {
      if (e instanceof QuadraticError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: QuadraticScene,
};
