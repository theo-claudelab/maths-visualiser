import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { AveragesError, readAverages, solveAverages } from './logic/averages';
import type { AveragesSolution } from './logic/averages';

const AveragesScene = lazyScene(() => import('./components/AveragesScene'), 'AveragesScene');

/** Mean, median, mode and range of a list, and finding a missing value from the mean. */
export const averages: TopicModule<AveragesSolution> = {
  id: 'averages',
  name: 'Averages',
  examples: [
    { input: 'mean, median, mode and range of 4, 7, 7, 9, 12' },
    { input: 'find the averages of 3, 8, 2, 8, 5, 1' },
    { input: 'median of 12, 5, 9, 3' },
    { input: 'mode of 2, 3, 3, 5, 5, 6' },
    { input: 'mean of 6, 7, 9, 10 and x is 8' },
  ],
  recognise(input) {
    try {
      if (!readAverages(input)) return null;
      const problem = solveAverages(input);
      const badge = problem.kind === 'missing' ? 'Missing value' : problem.measures.length === 1 ? problem.measures[0][0].toUpperCase() + problem.measures[0].slice(1) : 'Averages';
      return { problem, badge };
    } catch (e) {
      if (e instanceof AveragesError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: AveragesScene,
};
