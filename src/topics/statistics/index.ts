import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { readStatistics, similarStatistics, StatsError } from './logic/statistics';
import type { StatsProblem } from './logic/statistics';

/** Spread, box plots, z-scores, the normal distribution and lines of best fit. */
export const statistics: TopicModule<StatsProblem> = {
  id: 'statistics',
  name: 'Statistics',
  examples: ['standard deviation of 4, 7, 7, 9, 13', 'z-score of 85 with mean 70 and standard deviation 10', 'box plot of 3, 5, 7, 8, 9, 12, 30', 'line of best fit for (1, 2), (2, 4), (3, 5), (4, 8)', 'correlation of (1, 9), (2, 7), (3, 8), (4, 4)', 'probability between 60 and 80 with mean 70 and standard deviation 10', 'P(z < 1.5)', '90th percentile with mean 70 and standard deviation 10', 'outliers in 2, 14, 15, 16, 17, 18, 31'].map((input) => ({ input })),
  recognise(input) {
    try {
      const problem = readStatistics(input);
      return problem && { problem, badge: problem.badge };
    } catch (e) {
      if (e instanceof StatsError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  similar: similarStatistics,
  Scene: lazyScene(() => import('./components/StatisticsScene'), 'StatisticsScene'),
};
