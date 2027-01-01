import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readAddOnQuery, answerWith } from './logic/store';
import type { AddOnQuery } from './logic/store';

const Scene = lazyScene(() => import('./components/AddOnsScene'), 'AddOnsScene');
/** Adding, making and looking after add-ons. */
export const addonsTopic: TopicModule<AddOnQuery> = {
  id: 'addons',
  name: 'Add-ons',
  live: true,
  examples: [{ input: 'add-ons' }],
  recognise(input) {
    const problem = readAddOnQuery(input);
    return problem && { problem };
  },
  Scene,
};
/** The answers they bring. Asked near the end, so an add-on can't take over from what's already here. */
export const addonAnswers: TopicModule<AddOnQuery> = {
  id: 'addon',
  name: 'Add-on',
  live: true,
  examples: [],
  recognise(input) {
    const problem = answerWith(input);
    return problem?.kind === 'use' ? { problem, badge: problem.addon.name } : null;
  },
  Scene,
};
