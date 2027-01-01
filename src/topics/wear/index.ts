import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readWear } from './logic/wear';
import type { WearQuery } from './logic/wear';

/** What to put on, going by the weather and how easily you get cold. */
export const wear: TopicModule<WearQuery> = {
  id: 'wear',
  name: 'What to wear',
  live: true,
  examples: [{ input: 'what should I wear' }, { input: 'do I need a jacket' }, { input: 'do I need an umbrella tomorrow' }],
  recognise(input) {
    const problem = readWear(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/WearScene'), 'WearScene'),
};
