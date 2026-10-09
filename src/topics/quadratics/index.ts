import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { QuadraticScene } from './components/QuadraticScene';
import { QuadraticError, isQuadraticInput, solveQuadratic } from './logic/solve';
import type { QuadraticSolution } from './logic/solve';

export const quadratics: TopicModule<QuadraticSolution> = {
  id: 'quadratics',
  name: 'Quadratics',
  examples: [
    { input: 'x² + 5x + 6 = 0' },
    { input: '2x² + 3x - 2 = 0' },
    { input: 'x² + 4x + 1 = 0' },
    { input: 'x(x + 3) = 10' },
    { input: 'factorise x² - 25' },
    { input: '(x + 3)(x - 2)' },
  ],
  recognise(input) {
    if (!isQuadraticInput(input)) return null;
    try {
      const problem = solveQuadratic(input);
      const badge = problem.kind === 'equation' ? 'Quadratic' : problem.kind === 'factorise' ? 'Factorise' : 'Expand';
      return { problem, badge };
    } catch (e) {
      if (e instanceof QuadraticError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: QuadraticScene,
};
