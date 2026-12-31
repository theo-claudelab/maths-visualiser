import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { asksProgress } from './logic/progress';

/** How practice is going: days in a row, the last two weeks, and what to work on. */
export const progress: TopicModule<null> = {
  id: 'progress',
  name: 'Progress',
  live: true,
  examples: [{ input: 'my progress' }],
  recognise: (input) => (asksProgress(input) ? { problem: null } : null),
  Scene: lazyScene(() => import('./components/ProgressScene'), 'ProgressScene'),
};
