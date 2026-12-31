import type { TopicModule } from '@/core/topic';
import { MoonScene } from './components/MoonScene';
import { readMoon } from './logic/moon';

/** What the moon looks like tonight. */
export const moon: TopicModule<null> = {
  id: 'moon',
  name: 'Moon',
  live: true,
  examples: [{ input: 'moon phase' }, { input: 'next full moon' }],
  recognise: (input) => (readMoon(input) ? { problem: null } : null),
  Scene: MoonScene,
};
