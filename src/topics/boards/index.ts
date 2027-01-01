import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readBoardQuery } from './logic/store';
import type { BoardQuery } from './logic/store';

/** A page a few people share: lists, countdowns, scores and votes. */
export const boardsTopic: TopicModule<BoardQuery> = {
  id: 'boards',
  name: 'Shared boards',
  live: true,
  examples: [{ input: 'shared boards' }, { input: 'family board' }, { input: 'trip board' }, { input: 'split costs with friends' }, { input: 'nfl picks' }, { input: 'study with friends' }],
  recognise(input) {
    const problem = readBoardQuery(input);
    return problem && { problem, badge: 'Board' };
  },
  Scene: lazyScene(() => import('./components/BoardsScene'), 'BoardsScene'),
};
