import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { PercentError, readPercent, solvePercent } from './logic/percentages';
import type { PercentSolution } from './logic/percentages';

const PercentScene = lazyScene(() => import('./components/PercentScene'), 'PercentScene');

const BADGES: Record<PercentSolution['kind'], string> = {
  increase: 'Percentage increase',
  decrease: 'Percentage decrease',
  percentOf: 'Percentage of',
  asPercent: 'As a percentage',
  change: 'Percentage change',
  reverse: 'Reverse percentage',
  compound: 'Compound interest',
  simple: 'Simple interest',
};

export const percentages: TopicModule<PercentSolution> = {
  id: 'percentages',
  name: 'Percentages',
  examples: [
    { input: 'increase $80 by 15%' },
    { input: 'percentage change from 40 to 50' },
    { input: 'after a 20% increase it costs $60' },
    { input: '$2000 at 3% compound interest for 5 years' },
    { input: 'a car worth $12000 depreciates by 15% per year for 3 years' },
    { input: '30 as a percentage of 120' },
  ],
  recognise(input) {
    if (!readPercent(input)) return null;
    try {
      const problem = solvePercent(input);
      return { problem, badge: BADGES[problem.kind] };
    } catch (e) {
      if (e instanceof PercentError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: PercentScene,
};
