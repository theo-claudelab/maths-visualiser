import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readTheo } from './logic/theoweb';
import type { TheoQuery } from './logic/theoweb';

/** .theo sites, and a way into TheoWeb for anything else. */
export const theoweb: TopicModule<TheoQuery> = {
  id: 'theoweb',
  name: 'TheoWeb',
  live: true,
  examples: [{ label: 'TheoWeb', input: 'open TheoWeb' }, { input: 'welcome.theo' }, { input: 'games on TheoWeb' }],
  recognise(input) {
    const problem = readTheo(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/TheoWebScene'), 'TheoWebScene'),
};
