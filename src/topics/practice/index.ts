import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readPractice } from './logic/practice';
import type { PracticeQuery } from './logic/practice';

const PracticeScene = lazyScene(() => import('./components/PracticeScene'), 'PracticeScene');

/** Ten questions on a topic, marked as you go. */
export const practice: TopicModule<PracticeQuery> = {
  id: 'practice',
  name: 'Practice',
  live: true,
  examples: [{ input: 'practise' }, { input: 'practise fractions' }, { input: 'practise quadratics' }, { input: 'practise mixed' }],
  recognise(input) {
    const problem = readPractice(input);
    return problem && { problem };
  },
  Scene: PracticeScene,
};
