import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readSky } from './logic/ask';
import type { SkyQuery } from './logic/ask';

/** What to look up at tonight: planets, bright stars and the space station. */
export const sky: TopicModule<SkyQuery> = {
  id: 'sky',
  name: 'Night sky',
  live: true,
  examples: [{ input: 'night sky' }, { input: 'what planets can I see tonight' }, { input: 'when can I see the space station' }, { input: 'where is Jupiter tonight' }],
  recognise(input) {
    const problem = readSky(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/SkyScene'), 'SkyScene'),
};
