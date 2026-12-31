import type { TopicModule } from '@/core/topic';
import { TimeScene } from './components/TimeScene';
import { readTime } from './logic/time';
import type { TimeQuery } from './logic/time';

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
