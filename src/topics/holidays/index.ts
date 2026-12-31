import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readHolidays } from './logic/holidays';
import type { HolidayQuery } from './logic/holidays';

const HolidaysScene = lazyScene(() => import('./components/HolidaysScene'), 'HolidaysScene');

/** UK bank holidays, year by year. */
export const holidays: TopicModule<HolidayQuery> = {
  id: 'holidays',
  name: 'Bank holidays',
  live: true,
  examples: [{ input: 'bank holidays' }, { input: 'next bank holiday' }, { input: 'bank holidays 2027 in Scotland' }],
  recognise(input) {
    const problem = readHolidays(input);
    return problem && { problem };
  },
  Scene: HolidaysScene,
};
