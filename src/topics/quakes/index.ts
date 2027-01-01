import { lazyScene } from '@/core/lazyScene';
import { by } from '@/core/region';
import type { TopicModule } from '@/core/topic';
import { readDanger } from './logic/quakes';
import type { DangerQuery } from './logic/quakes';

/** Earthquakes as they happen, and weather warnings. */
export const quakes: TopicModule<DangerQuery> = {
  id: 'quakes',
  name: by('Quakes and warnings', 'Earthquakes'),
  live: true,
  examples: [{ input: 'recent earthquakes' }, ...by([{ input: 'weather warnings' }, { input: 'earthquakes near San Francisco' }], [{ input: 'earthquakes near Athens' }])],
  recognise(input) {
    const problem = readDanger(input);
    return problem && { problem, badge: problem.about === 'quakes' ? 'Earthquakes' : 'Weather warnings' };
  },
  Scene: lazyScene(() => import('./components/DangerScene'), 'DangerScene'),
};
