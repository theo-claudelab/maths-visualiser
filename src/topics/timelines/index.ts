import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { EXAMPLES, readTimeline } from './logic/timelines';
import type { TimelineQuery } from './logic/timelines';

/** What happened in order, and who was in charge. */
export const timelines: TopicModule<TimelineQuery> = {
  id: 'timelines',
  name: 'Timelines',
  live: true,
  examples: EXAMPLES.map((input) => ({ input })),
  recognise(input) {
    const problem = readTimeline(input);
    return problem && { problem, badge: problem.kind === 'timeline' ? 'Timeline' : problem.of === 'presidents' ? 'Presidents' : 'Monarchs' };
  },
  Scene: lazyScene(() => import('./components/TimelineScene'), 'TimelineScene'),
};
