import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readReminders } from './logic/reminders';
import type { ReminderQuery } from './logic/reminders';

/** Notifications about your own things: homework, habits, classes, flashcards and tests. */
export const reminders: TopicModule<ReminderQuery> = {
  id: 'reminders',
  name: 'Reminders',
  live: true,
  examples: [{ input: 'my reminders' }, { input: 'remind me about homework' }],
  recognise(input) {
    const problem = readReminders(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/RemindersScene'), 'RemindersScene'),
};
