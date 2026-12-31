import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { FactorsError, readFactors, solveFactors } from './logic/factors';
import type { FactorsSolution } from './logic/factors';

const FactorsScene = lazyScene(() => import('./components/FactorsScene'), 'FactorsScene');

const BADGE = { primes: 'Prime factors', hcf: 'HCF', lcm: 'LCM', both: 'HCF & LCM', factors: 'Factors', multiples: 'Multiples', isPrime: 'Prime?' } as const;

/** Prime factors with factor trees, HCF and LCM with Venn diagrams, factor lists and prime tests. */
export const factors: TopicModule<FactorsSolution> = {
  id: 'factors',
  name: 'Factors & primes',
  examples: [
    { input: 'prime factors of 360' },
    { input: 'HCF of 84 and 120' },
    { input: 'LCM of 12 and 18' },
    { input: 'HCF and LCM of 24 and 36' },
    { input: 'factors of 36' },
    { input: 'is 91 prime?' },
  ],
  recognise(input) {
    try {
      if (!readFactors(input)) return null;
      const problem = solveFactors(input);
      return { problem, badge: BADGE[problem.kind] };
    } catch (e) {
      if (e instanceof FactorsError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: FactorsScene,
};
