import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { SequenceScene } from './components/SequenceScene';
import { SequenceError, readSequence, solveSequence } from './logic/sequences';
import type { SequenceSolution } from './logic/sequences';

const BADGE = {
  linear: 'Linear sequence',
  quadratic: 'Quadratic sequence',
  geometric: 'Geometric sequence',
  fibonacci: 'Fibonacci-type',
  rule: 'Sequence',
} as const;

/** nth terms (linear, quadratic, geometric), next terms, a given term, and whether a number is in a sequence. */
export const sequences: TopicModule<SequenceSolution> = {
  id: 'sequences',
  name: 'Sequences',
  examples: [
    { input: 'nth term of 3, 7, 11, 15' },
    { input: 'nth term of 20, 17, 14, 11' },
    { input: 'nth term of 2, 6, 12, 20, 30' },
    { input: 'next two terms of 3, 6, 12, 24' },
    { input: '1, 1, 2, 3, 5, …' },
    { input: '20th term of 3, 7, 11, 15' },
    { input: 'is 151 in the sequence 3, 7, 11, 15?' },
    { input: 'first 5 terms of n² + 3' },
  ],
  recognise(input) {
    try {
      if (!readSequence(input)) return null;
      const problem = solveSequence(input);
      return { problem, badge: BADGE[problem.pattern] };
    } catch (e) {
      if (e instanceof SequenceError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: SequenceScene,
};
