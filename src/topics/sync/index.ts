import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';

const ASKS = /^(?:(?:turn on|set up|start|stop|turn off|my) )?sync(?:ing|hroni[sz]e)?(?: (?:my )?(?:devices?|phone|computer|laptop|tablet|code|settings|history|flash ?cards|everything|across devices|between devices|with (?:my )?(?:phone|computer|other devices?)))?$/i;
/** The same tiles, history and flashcards on all your devices. */
export const sync: TopicModule<object> = {
  id: 'sync',
  name: 'Sync',
  examples: [{ input: 'sync' }, { input: 'sync my devices' }],
  recognise: (input) => (ASKS.test(input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ')) ? { problem: {} } : null),
  Scene: lazyScene(() => import('./components/SyncScene'), 'SyncScene'),
};
