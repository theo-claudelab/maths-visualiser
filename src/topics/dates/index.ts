import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { DateError, readDates } from './logic/dates';
import type { DateQuery } from './logic/dates';

const DatesScene = lazyScene(() => import('./components/DatesScene'), 'DatesScene');

/** Today, countdowns, days between dates, ages. */
export const dates: TopicModule<DateQuery> = {
  id: 'dates',
  name: 'Dates',
  live: true,
  examples: [{ input: 'today' }, { input: 'days until Christmas' }, { input: 'what day was July 20, 1969' }, { input: '90 days from now' }, { input: 'days between March 1 and June 25' }, { input: 'born May 4, 2008' }, { input: 'Easter 2030' }],
  recognise(input) {
    try {
      const problem = readDates(input);
      return problem && { problem, badge: problem.kind === 'age' ? 'Age' : problem.kind === 'date' && problem.date > new Date() ? 'Countdown' : 'Date' };
    } catch (e) {
      if (e instanceof DateError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: DatesScene,
};
