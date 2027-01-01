import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readDay } from './logic/day';

/** Everything of yours for today on one page. */
export const day: TopicModule<true> = {
  id: 'day',
  name: 'My day',
  live: true,
  examples: [{ input: 'my day' }, { input: 'good morning' }],
  recognise(input) {
    const problem = readDay(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/DayScene'), 'DayScene'),
};
