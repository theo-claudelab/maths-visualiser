import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readAlgorithm } from './logic/algorithms';
import type { AlgorithmQuery } from './logic/algorithms';

/** Sorting and searching, played back a step at a time. */
export const algorithms: TopicModule<AlgorithmQuery> = {
  id: 'algorithms',
  name: 'Sorting and searching',
  live: true,
  examples: ['bubble sort', 'merge sort', 'quick sort 9, 4, 7, 1, 8', 'binary search for 42', 'insertion sort'].map((input) => ({ input })),
  recognise(input) {
    const problem = readAlgorithm(input);
    return problem && { problem, badge: problem.kind === 'sort' ? 'Sorting' : 'Searching' };
  },
  Scene: lazyScene(() => import('./components/AlgorithmScene'), 'AlgorithmScene'),
};
