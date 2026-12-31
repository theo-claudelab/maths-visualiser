import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readBreathe } from './logic/breathe';
import type { Pattern } from './logic/breathe';

const BreatheScene = lazyScene(() => import('./components/BreatheScene'), 'BreatheScene');

/** Something to breathe along with. */
export const breathe: TopicModule<Pattern> = {
  id: 'breathe',
  name: 'Breathing',
  live: true,
  examples: [{ input: 'breathing exercise' }, { input: 'box breathing' }, { input: '4-7-8 breathing' }],
  recognise(input) {
    const problem = readBreathe(input);
    return problem && { problem };
  },
  Scene: BreatheScene,
};
