import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readMoon } from './logic/moon';

const MoonScene = lazyScene(() => import('./components/MoonScene'), 'MoonScene');

/** What the moon looks like tonight. */
export const moon: TopicModule<null> = {
  id: 'moon',
  name: 'Moon',
  live: true,
  examples: [{ input: 'moon phase' }, { input: 'next full moon' }],
  recognise: (input) => (readMoon(input) ? { problem: null } : null),
  Scene: MoonScene,
};
