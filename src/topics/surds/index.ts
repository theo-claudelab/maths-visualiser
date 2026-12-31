import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { SurdError, readSurds, solveSurds } from './logic/surds';
import type { SurdSolution } from './logic/surds';

const SurdsScene = lazyScene(() => import('./components/SurdsScene'), 'SurdsScene');

const BADGE = { simplify: 'Simplifying radicals', collect: 'Adding radicals', multiply: 'Multiplying radicals', divide: 'Dividing radicals', expand: 'Expanding with radicals', rationalise: 'Rationalizing' } as const;

/** Simplifying, adding, multiplying and dividing surds, expanding brackets and rationalising denominators. */
export const surds: TopicModule<SurdSolution> = {
  id: 'surds',
  name: 'Radicals',
  examples: [
    { input: 'simplify √72' },
    { input: '√12 + √27' },
    { input: '2√3 × 5√6' },
    { input: '(2 + √3)(1 − √3)' },
    { input: '(3 + √5)²' },
    { input: 'rationalize 5/√2' },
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
