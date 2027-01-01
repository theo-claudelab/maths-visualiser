import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { asksMistakes } from './logic/mistakes';

/** What keeps going wrong in practice, and questions to put it right. */
export const mistakesTopic: TopicModule<null> = {
  id: 'mistakes',
  name: 'My mistakes',
  live: true,
  examples: [{ input: 'my mistakes' }, { input: 'what do I keep getting wrong' }],
  recognise: (input) => (asksMistakes(input) ? { problem: null } : null),
  Scene: lazyScene(() => import('./components/MistakesScene'), 'MistakesScene'),
};
