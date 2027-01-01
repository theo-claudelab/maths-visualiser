import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readWatch } from './logic/watch';
import type { WatchQuery } from './logic/watch';

/** Movies and shows: who's in them, when the next episode is, and what's on tonight. */
export const watch: TopicModule<WatchQuery> = {
  id: 'watch',
  name: 'Movies and TV',
  live: true,
  examples: [{ input: 'next episode of Severance' }, { input: 'Inception movie' }, { input: 'cast of The Office' }, { input: 'who directed Jaws' }, { input: 'on TV tonight' }],
  recognise(input) {
    const problem = readWatch(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/WatchScene'), 'WatchScene'),
};
