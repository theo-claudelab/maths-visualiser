import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readEgg } from './logic/eggs';
import type { EggQuery } from './logic/eggs';

/** Things to stumble on. Not in any list, and that's the point: no examples, and no place in the topic bar. */
export const eggs: TopicModule<EggQuery> = {
  id: 'eggs',
  name: 'Easter egg',
  live: true,
  examples: [],
  recognise(input) {
    const problem = readEgg(input);
    return problem && { problem, badge: problem.kind === 'joke' ? 'Joke' : problem.kind === 'list' ? 'Easter eggs' : 'You found one' };
  },
  Scene: lazyScene(() => import('./components/EggScene'), 'EggScene'),
};
