import type { TopicModule } from '@/core/topic';
import { TimerScene } from './components/TimerScene';
import { readTimer } from './logic/timer';
import type { TimerQuery } from './logic/timer';

/** Countdown timers and a stopwatch. */
export const timer: TopicModule<TimerQuery> = {
  id: 'timer',
  name: 'Timer',
  live: true,
  examples: [{ input: 'timer 5 minutes' }, { input: '90 second timer' }, { input: 'timer 1 hour 30 min' }, { input: 'pomodoro' }, { input: 'stopwatch' }],
  recognise(input) {
    const problem = readTimer(input);
    return problem && { problem, badge: problem.kind === 'timer' ? 'Timer' : 'Stopwatch' };
  },
  Scene: TimerScene,
};
