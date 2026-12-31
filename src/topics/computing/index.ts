import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { ComputingError, readComputing, similarComputing } from './logic/computing';
import type { ComputingProblem } from './logic/computing';

const ComputingScene = lazyScene(() => import('./components/ComputingScene'), 'ComputingScene');

export const computing: TopicModule<ComputingProblem> = {
  id: 'computing',
  name: 'Binary and logic',
  examples: [
    { input: '45 in binary' },
    { input: '101101 in decimal' },
    { input: '200 in hex' },
    { input: '2F in decimal' },
    { input: '10110101 to hex' },
    { input: '1011 + 110 in binary' },
    { input: 'truth table for A and not B' },
  ],
  recognise(input) {
    try {
      const problem = readComputing(input);
      return problem && { problem, badge: ({ convert: 'Number bases', add: 'Binary addition', logic: 'Truth table' } as const)[problem.kind] };
    } catch (e) {
      if (e instanceof ComputingError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: ComputingScene,
  similar: (problem, _input, rand) => similarComputing(problem, rand),
};
