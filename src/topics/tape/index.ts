import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { asksTape } from './logic/ask';

/** The portfolios kept in TAPE, with today's prices. */
export const tape: TopicModule<object> = {
  id: 'tape',
  name: 'TAPE',
  live: true,
  examples: [{ input: 'my stocks' }, { input: 'my portfolio' }, { label: 'TAPE', input: 'tape' }],
  recognise: (input) => (asksTape(input) ? { problem: {} } : null),
  Scene: lazyScene(() => import('./components/TapeScene'), 'TapeScene'),
};
