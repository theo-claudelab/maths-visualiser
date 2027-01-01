import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { asksIntegrations } from './logic/ask';

/** Switches for everything that comes from somewhere else. */
export const integrations: TopicModule<object> = {
  id: 'integrations',
  name: 'Integrations',
  live: true,
  examples: [{ input: 'integrations' }],
  recognise: (input) => (asksIntegrations(input) ? { problem: {} } : null),
  Scene: lazyScene(() => import('./components/IntegrationsScene'), 'IntegrationsScene'),
};
