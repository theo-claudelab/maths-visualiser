import { lazyScene } from '@/core/lazyScene';
import { by } from '@/core/region';
import type { TopicModule } from '@/core/topic';
import { readClasses } from './logic/classes';
import type { ClassQuery } from './logic/classes';

/** Your classes: what's now, what's next, and how long until the bell. */
export const classes: TopicModule<ClassQuery> = {
  id: 'classes',
  name: by('Class schedule', 'Timetable'),
  live: true,
  examples: [{ input: by('class schedule', 'school timetable') }, { input: "what's next" }, { input: 'when does school end' }, { input: 'classes tomorrow' }],
  recognise(input) {
    const problem = readClasses(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/ClassesScene'), 'ClassesScene'),
};
