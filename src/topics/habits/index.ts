import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readHabits } from './logic/habits';
import type { HabitQuery } from './logic/habits';

/** Things you want to keep doing, ticked off day by day. */
export const habitsTopic: TopicModule<HabitQuery> = {
  id: 'habits',
  name: 'Habits',
  live: true,
  examples: [{ input: 'my habits' }, { input: 'habit read every day' }, { input: 'habit gym 3 times a week' }],
  recognise(input) {
    const problem = readHabits(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/HabitsScene'), 'HabitsScene'),
};
