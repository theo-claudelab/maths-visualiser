import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readGrades } from './logic/grades';
import type { GradesQuery } from './logic/grades';

/** What you need on the final, and your GPA. */
export const grades: TopicModule<GradesQuery> = {
  id: 'grades',
  name: 'Grades',
  live: true,
  examples: ['what do I need on my final', 'GPA calculator', 'what grade is 43/50', 'final worth 30%, I have 78%, want 80%'].map((input) => ({ input })),
  recognise(input) {
    const problem = readGrades(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/GradesScene'), 'GradesScene'),
};
