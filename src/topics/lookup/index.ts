import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readLookup } from './logic/lookup';

const LookupScene = lazyScene(() => import('./components/LookupScene'), 'LookupScene');

/** Everything else: people, places and things, from Wikipedia. */
export const lookup: TopicModule<string> = {
  id: 'lookup',
  name: 'Look it up',
  live: true,
  examples: [{ input: 'who is Ada Lovelace' }, { input: 'what is photosynthesis' }, { input: 'Eiffel Tower' }, { input: 'wiki red panda' }],
  recognise(input) {
    const problem = readLookup(input);
    return problem ? { problem, badge: 'Wikipedia' } : null;
  },
  Scene: LookupScene,
};
