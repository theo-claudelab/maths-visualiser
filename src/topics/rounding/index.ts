import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { RoundingError, readRounding, solveRounding } from './logic/rounding';
import type { RoundingSolution } from './logic/rounding';

const RoundingScene = lazyScene(() => import('./components/RoundingScene'), 'RoundingScene');

/** Decimal places, significant figures, nearest 10/100…, estimating, and error intervals. */
export const rounding: TopicModule<RoundingSolution> = {
  id: 'rounding',
  name: 'Rounding',
  examples: [
    { input: 'round 3.14159 to 2 decimal places' },
    { input: '2.996 to 2 decimal places' },
    { input: 'round 45678 to 3 significant figures' },
    { input: '0.004567 to 2 sf' },
    { input: 'round 3456 to the nearest 100' },
    { input: 'estimate 4.87 × 21.3 ÷ 0.48' },
    { input: 'error interval for 7.4 rounded to 1 decimal place' },
  ],
  recognise(input) {
    try {
      const req = readRounding(input);
      if (!req) return null;
      const problem = solveRounding(input);
      const badge = problem.kind === 'estimate' ? 'Estimating' : problem.kind === 'bounds' ? 'Error interval' : req.kind === 'round' && req.sf !== undefined ? 'Significant figures' : 'Rounding';
      return { problem, badge };
    } catch (e) {
      if (e instanceof RoundingError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: RoundingScene,
};
