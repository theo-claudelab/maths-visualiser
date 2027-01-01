import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readMine } from './logic/mine';
import type { MineQuery } from './logic/mine';

/** Notes, and finding anything you've kept here. */
export const mine: TopicModule<MineQuery> = {
  id: 'mine',
  name: 'Notes',
  live: true,
  examples: [{ input: 'my notes' }, { input: 'note bring the blue folder on Friday' }, { input: 'search my stuff' }],
  recognise(input) {
    const problem = readMine(input);
    return problem && { problem, badge: problem.kind === 'find' ? 'Your stuff' : 'Notes' };
  },
  Scene: lazyScene(() => import('./components/MineScene'), 'MineScene'),
};
