import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readPlan } from './logic/plan';
import type { PlanQuery } from './logic/plan';

/** A short session every day until a test. */
export const plan: TopicModule<PlanQuery> = {
  id: 'plan',
  name: 'Study plan',
  live: true,
  examples: [{ input: 'algebra test Friday' }, { input: 'biology exam in 2 weeks' }, { input: 'my study plan' }],
  recognise(input) {
    const problem = readPlan(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/PlanScene'), 'PlanScene'),
};
