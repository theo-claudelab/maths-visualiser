import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { StandardFormError, readStandardForm, solveStandardForm } from './logic/standardForm';
import type { SFSolution } from './logic/standardForm';

const StandardFormScene = lazyScene(() => import('./components/StandardFormScene'), 'StandardFormScene');

const BADGE = {
  toSF: 'To standard form',
  fromSF: 'From standard form',
  normalise: 'Standard form',
  add: 'Standard form · add',
  subtract: 'Standard form · subtract',
  multiply: 'Standard form · multiply',
  divide: 'Standard form · divide',
} as const;

/** Standard form: converting both ways, and adding, subtracting, multiplying and dividing with it. */
export const standardForm: TopicModule<SFSolution> = {
  id: 'standard-form',
  name: 'Standard form',
  examples: [
    { input: '45000 in standard form' },
    { input: '0.00032 in standard form' },
    { input: '7.3 billion in standard form' },
    { input: '3.2 × 10⁻³ as an ordinary number' },
    { input: '(6 × 10⁵) × (4 × 10³)' },
    { input: '(8 × 10⁶) ÷ (2 × 10²)' },
    { input: '(3 × 10⁴) + (5 × 10³)' },
    { input: '(5 × 10⁴) - (3 × 10³)' },
    { input: '3 million times 4 thousand' },
  ],
  recognise(input) {
    try {
      if (!readStandardForm(input)) return null;
      const problem = solveStandardForm(input);
      return { problem, badge: BADGE[problem.kind] };
    } catch (e) {
      if (e instanceof StandardFormError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: StandardFormScene,
};
