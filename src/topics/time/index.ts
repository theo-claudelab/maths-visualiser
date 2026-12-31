import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readTime } from './logic/time';
import type { TimeQuery } from './logic/time';

const TimeScene = lazyScene(() => import('./components/TimeScene'), 'TimeScene');

/** The time here, somewhere else, and what a time here is there. */
export const time: TopicModule<TimeQuery> = {
  id: 'time',
  name: 'Time',
  live: true,
  examples: [{ input: 'time' }, { input: 'time in Tokyo' }, { input: '3pm London in New York' }, { input: '9:30 in Sydney' }, { input: 'time difference between London and Dubai' }],
  recognise(input) {
    const problem = readTime(input);
    return problem && { problem, badge: problem.kind === 'convert' || problem.kind === 'between' ? 'Time zones' : 'Time' };
  },
  Scene: TimeScene,
};
