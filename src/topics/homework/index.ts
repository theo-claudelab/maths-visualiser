import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readHomework } from './logic/homework';
import type { HomeworkQuery } from './logic/homework';

/** What's due and when, from just typing it. */
export const homeworkTopic: TopicModule<HomeworkQuery> = {
  id: 'homework',
  name: 'Homework',
  live: true,
  examples: [{ input: 'my homework' }, { input: 'math worksheet due Friday' }, { input: 'homework read chapter 4 for Tuesday' }],
  recognise(input) {
    const problem = readHomework(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/HomeworkScene'), 'HomeworkScene'),
};
