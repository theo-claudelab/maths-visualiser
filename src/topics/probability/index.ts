import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { ProbabilityError, recogniseProbability } from './logic/probability';
import type { ProbabilitySolution } from './logic/probability';

const ProbabilityScene = lazyScene(() => import('./components/ProbabilityScene'), 'ProbabilityScene');

const BADGES = { table: 'Probability table', bag: 'Tree diagram', dice: 'Sample space' } as const;

export const probability: TopicModule<ProbabilitySolution> = {
  id: 'probability',
  name: 'Probability',
  examples: [
    { input: 'red 0.2, blue 0.35, green x, yellow 2x' },
    { input: 'win 1/4, draw 1/3, lose ?, 120 games' },
    { input: '3 red and 5 blue counters, two picked without replacement' },
    { input: 'bag of 4 green 6 yellow, pick 2 with replacement' },
    { input: 'two dice, total of 7' },
    { input: 'two dice, a double' },
  ],
  recognise(input) {
    try {
      const problem = recogniseProbability(input);
      return problem ? { problem, badge: BADGES[problem.kind] } : null;
    } catch (e) {
      if (e instanceof ProbabilityError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: ProbabilityScene,
};
