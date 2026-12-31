import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { FractionsError, readFractions, solveFractions } from './logic/fractions';
import type { FractionsSolution } from './logic/fractions';

const FractionsScene = lazyScene(() => import('./components/FractionsScene'), 'FractionsScene');

const BADGE = {
  add: 'Adding fractions',
  subtract: 'Subtracting fractions',
  multiply: 'Multiplying fractions',
  divide: 'Dividing fractions',
  simplify: 'Simplifying',
  toMixed: 'To a mixed number',
  toImproper: 'To an improper fraction',
  toDecimal: 'Fraction to decimal',
  toPercent: 'Fraction to percentage',
  of: 'Fraction of an amount',
} as const;

/** Adding, subtracting, multiplying and dividing fractions and mixed numbers, simplifying and converting. */
export const fractions: TopicModule<FractionsSolution> = {
  id: 'fractions',
  name: 'Fractions',
  examples: [
    { input: '2/3 + 1/4' },
    { input: '2 3/4 - 1 2/3' },
    { input: '3/4 × 2/5' },
    { input: '3/4 ÷ 2/5' },
    { input: 'simplify 18/24' },
    { input: '17/5 as a mixed number' },
    { input: '3/5 of 40' },
    { input: '3/8 as a decimal' },
  ],
  recognise(input) {
    try {
      if (!readFractions(input)) return null;
      const problem = solveFractions(input);
      return { problem, badge: BADGE[problem.kind] };
    } catch (e) {
      if (e instanceof FractionsError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: FractionsScene,
};
