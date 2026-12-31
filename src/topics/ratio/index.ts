import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { RatioError, readRatio, solveRatio } from './logic/ratio';
import type { RatioSolution } from './logic/ratio';

const RatioScene = lazyScene(() => import('./components/RatioScene'), 'RatioScene');

const BADGE = {
  share: 'Sharing in a ratio',
  fromPart: 'Ratio: one share known',
  difference: 'Ratio: difference known',
  simplify: 'Simplifying a ratio',
  oneToN: 'Ratio in the form 1 : n',
  fraction: 'Ratio as fractions',
  proportion: 'Direct proportion',
  inverse: 'Inverse proportion',
} as const;

/** Sharing in a ratio, simplifying, one share or the difference known, and direct / inverse proportion. */
export const ratio: TopicModule<RatioSolution> = {
  id: 'ratio',
  name: 'Ratio & proportion',
  examples: [
    { input: 'share £60 between Amy and Ben in the ratio 2:3' },
    { input: 'divide £90 in the ratio 2:3:4' },
    { input: 'simplify 12:18' },
    { input: 'the ratio of boys to girls is 3:5. there are 24 boys. how many girls?' },
    { input: 'Amy and Ben share money in the ratio 2:7. Ben gets £35 more than Amy' },
    { input: 'write 4:10 in the form 1:n' },
    { input: '3 pens cost £4.20, how much do 7 cost?' },
    { input: '4 workers take 6 days to build a wall. how long would 3 workers take?' },
  ],
  recognise(input) {
    try {
      if (!readRatio(input)) return null;
      const problem = solveRatio(input);
      return { problem, badge: BADGE[problem.kind] };
    } catch (e) {
      if (e instanceof RatioError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: RatioScene,
};
