import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readSpending } from './logic/spending';
import type { SpendQuery } from './logic/spending';

/** What you've spent, added from the box as it happens. */
export const spending: TopicModule<SpendQuery> = {
  id: 'spending',
  name: 'Spending',
  live: true,
  examples: [{ input: 'my spending' }, { input: 'spent $12 on lunch' }, { input: 'bought a hoodie for $40 yesterday' }, { input: 'how much have I spent this month' }, { input: 'spending limit $50 a week' }],
  recognise(input) {
    const problem = readSpending(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/SpendingScene'), 'SpendingScene'),
};
