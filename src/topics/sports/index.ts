import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readSports } from './logic/sports';
import type { SportsQuery } from './logic/sports';

/** Scores, what's on next, and league tables. */
export const sports: TopicModule<SportsQuery> = {
  id: 'sports',
  name: 'Sports',
  live: true,
  examples: [{ input: 'Lakers score' }, { input: 'when do the Chiefs play next' }, { input: 'NFL scores' }, { input: 'Lakers vs Celtics' }, { input: 'NBA games today' }, { input: 'Premier League table' }, { input: 'sports scores' }],
  recognise(input) {
    const problem = readSports(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/SportsScene'), 'SportsScene'),
};
