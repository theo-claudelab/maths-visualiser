import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';

const ASKS = /^(?:set ?up(?: asyou| my day| my stuff)?|get(?:ting)? started|make (?:asyou|it) mine)$/;
/** A few taps to fill in the things everything else goes by. Every step can be skipped. */
export const setup: TopicModule<true> = {
  id: 'setup',
  name: 'Set up',
  live: true,
  examples: [{ input: 'set up my day' }],
  recognise: (input) => (ASKS.test(input.trim().toLowerCase().replace(/[!.]+$/, '').replace(/\s+/g, ' ')) ? { problem: true } : null),
  Scene: lazyScene(() => import('./components/SetupScene'), 'SetupScene'),
};
