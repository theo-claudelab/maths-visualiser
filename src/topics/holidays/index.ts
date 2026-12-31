import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readHolidays } from './logic/holidays';
import type { HolidayQuery } from './logic/holidays';

const HolidaysScene = lazyScene(() => import('./components/HolidaysScene'), 'HolidaysScene');

/** American federal holidays and British bank holidays, year by year. */
export const holidays: TopicModule<HolidayQuery> = {
  id: 'holidays',
  name: 'Holidays',
  live: true,
  examples: [{ input: 'federal holidays' }, { input: 'next holiday' }, { input: 'holidays 2027' }],
  recognise(input) {
    const problem = readHolidays(input);
    return problem && { problem };
  },
  Scene: HolidaysScene,
};
