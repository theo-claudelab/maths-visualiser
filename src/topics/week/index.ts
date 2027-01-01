import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readWeek } from './logic/week';

/** How the last seven days went, with a picture to share. */
export const week: TopicModule<true> = {
  id: 'week',
  name: 'My week',
  live: true,
  examples: [{ input: 'my week' }, { input: 'weekly recap' }],
  recognise(input) {
    const problem = readWeek(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/WeekScene'), 'WeekScene'),
};
