import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';

const HistoryScene = lazyScene(() => import('./components/HistoryScene'), 'HistoryScene');

/** Everything you've asked. */
export const history: TopicModule<null> = {
  id: 'history',
  name: 'History',
  live: true,
  examples: [{ input: 'history' }],
  recognise: (input) => (/^(?:(?:my|show|see|clear|delete|search) )*(?:search )?(?:history|recent questions|recents?)$/i.test(input.trim()) ? { problem: null } : null),
  Scene: HistoryScene,
};
