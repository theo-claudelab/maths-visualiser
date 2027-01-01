import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readNews } from './logic/news';
import type { NewsQuery } from './logic/news';

/** Today's headlines, a section at a time. */
export const news: TopicModule<NewsQuery> = {
  id: 'news',
  name: 'News',
  live: true,
  examples: [{ input: 'news' }, { input: 'tech news' }, { input: 'world news' }, { input: 'sports news' }, { input: 'news about space' }],
  recognise(input) {
    const problem = readNews(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/NewsScene'), 'NewsScene'),
};
