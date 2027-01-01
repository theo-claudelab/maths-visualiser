import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readTheo } from './logic/theoweb';
import type { TheoQuery } from './logic/theoweb';

/** Takes you to .theo sites. Left out of the topic bar on purpose: picking it there would leave the page. */
export const theoweb: TopicModule<TheoQuery> = {
  id: 'theoweb',
  name: 'TheoWeb',
  live: true,
  examples: [{ input: 'welcome.theo' }],
  recognise(input) {
    const problem = readTheo(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/TheoWebScene'), 'TheoWebScene'),
};
