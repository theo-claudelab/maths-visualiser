import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { SurdError, readSurds, solveSurds } from './logic/surds';
import type { SurdSolution } from './logic/surds';

const SurdsScene = lazyScene(() => import('./components/SurdsScene'), 'SurdsScene');

const BADGE = { simplify: 'Simplifying surds', collect: 'Adding surds', multiply: 'Multiplying surds', divide: 'Dividing surds', expand: 'Expanding with surds', rationalise: 'Rationalising' } as const;

/** Simplifying, adding, multiplying and dividing surds, expanding brackets and rationalising denominators. */
export const surds: TopicModule<SurdSolution> = {
  id: 'surds',
  name: 'Surds',
  examples: [
    { input: 'simplify √72' },
    { input: '√12 + √27' },
    { input: '2√3 × 5√6' },
    { input: '(2 + √3)(1 − √3)' },
    { input: '(3 + √5)²' },
    { input: 'rationalise 5/√2' },
    { input: '6/(3 + √2)' },
  ],
  recognise(input) {
    try {
      if (!readSurds(input)) return null;
      const problem = solveSurds(input);
      return { problem, badge: BADGE[problem.kind] };
    } catch (e) {
      if (e instanceof SurdError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: SurdsScene,
};
