import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readClocks } from './logic/clocks';
import type { ClocksQuery } from './logic/clocks';

const ClocksScene = lazyScene(() => import('./components/ClocksScene'), 'ClocksScene');

/** When the clocks go forward and back. */
export const clocks: TopicModule<ClocksQuery> = {
  id: 'clocks',
  name: 'Clocks change',
  live: true,
  examples: [{ input: 'when do the clocks change' }, { input: 'when does daylight saving time end' }, { input: 'clocks change in New York' }],
  recognise(input) {
    const problem = readClocks(input);
    return problem && { problem };
  },
  Scene: ClocksScene,
};
