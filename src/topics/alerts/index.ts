import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { by } from '@/core/region';
import { readAlert } from './logic/read';
import type { AlertQuery } from './logic/read';

/** "Tell me when…": a notification when something happens, whether or not the page is open. */
export const alerts: TopicModule<AlertQuery> = {
  id: 'alerts',
  name: 'Alerts',
  live: true,
  examples: [{ input: 'my alerts' }, { input: 'tell me when Apple hits $400' }, { input: `tell me when the ${by('Lakers', 'Arsenal')} game starts` }, { input: "tell me if it'll rain tomorrow" }, { input: 'tell me when bitcoin drops 5%' }],
  recognise(input) {
    const problem = readAlert(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/AlertsScene'), 'AlertsScene'),
};
