import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { AlgebraError, readRequest, solveAlgebra } from './logic/algebra';
import type { AlgebraSolution } from './logic/algebra';

const AlgebraScene = lazyScene(() => import('./components/AlgebraScene'), 'AlgebraScene');

const BADGES: Record<AlgebraSolution['kind'], string> = {
  simplify: 'Simplify',
  expand: 'Expand',
  factorise: 'Factorise',
  substitute: 'Substitute',
  subject: 'Change the subject',
};

/** Simplify, expand, factorise, substitute and rearrange expressions in any letters. */
export const algebra: TopicModule<AlgebraSolution> = {
  id: 'algebra',
  name: 'Algebra',
  examples: [
    { input: '3a + 2b - a + 5b' },
    { input: 'expand 4(a + 2b) - 3(a - b)' },
    { input: 'factorise 6x² - 9x' },
    { input: '3a + 2b when a = 4 and b = -1' },
    { input: 'rearrange v = u + at for t' },
    { input: 'simplify x³ × x⁴ ÷ x⁹' },
    { input: 'simplify (x + 1)⁻²' },
    { input: 'simplify (x² + 5x + 6)/(x + 2)' },
  ],
  recognise(input) {
    const req = readRequest(input);
    if (!req) return null;
    try {
      const problem = solveAlgebra(req);
      return { problem, badge: BADGES[problem.kind] };
    } catch (e) {
      if (e instanceof AlgebraError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: AlgebraScene,
};
