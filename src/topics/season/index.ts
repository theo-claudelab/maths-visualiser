import { by } from '@/core/region';
import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readSeason } from './logic/looks';
import type { SeasonQuery } from './logic/looks';

/** What's coming up, and how the page dresses up for it. */
export const season: TopicModule<SeasonQuery> = {
  id: 'season',
  name: 'Coming up',
  live: true,
  examples: [{ input: "what's coming up" }, { input: by('upcoming movies', 'upcoming films') }, { input: 'seasonal looks' }],
  recognise(input) {
    const problem = readSeason(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/SeasonScene'), 'SeasonScene'),
};
