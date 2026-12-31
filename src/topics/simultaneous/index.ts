import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { SimultaneousError, solveSimultaneous, splitSystem } from './logic/simultaneous';
import type { SimultaneousSolution } from './logic/simultaneous';

const SimultaneousScene = lazyScene(() => import('./components/SimultaneousScene'), 'SimultaneousScene');

export const simultaneous: TopicModule<SimultaneousSolution> = {
  id: 'simultaneous',
  name: 'Simultaneous equations',
  examples: [
    { input: '2x + 3y = 13, x - y = 4' },
    { input: '3x + 4y = 18, 2x + 3y = 13' },
    { input: 'y = 2x + 1, 3x + y = 11' },
    { input: '5a - 2b = 1, 3a + 2b = 15' },
  ],
  recognise(input) {
    if (!splitSystem(input.replace(/^\s*solve\s*:?\s*/i, ''))) return null;
    try {
      const problem = solveSimultaneous(input.replace(/^\s*solve\s*:?\s*/i, ''));
      return { problem, badge: problem.method === 'substitution' ? 'Simultaneous · substitution' : 'Simultaneous · elimination' };
    } catch (e) {
      if (e instanceof SimultaneousError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: SimultaneousScene,
};
