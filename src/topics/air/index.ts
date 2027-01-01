import { lazyScene } from '@/core/lazyScene';
import { by } from '@/core/region';
import type { TopicModule } from '@/core/topic';
import { readAir } from './logic/air';
import type { AirQuery } from './logic/air';

/** What the air's like to be out in, and how strong the sun is. */
export const air: TopicModule<AirQuery> = {
  id: 'air',
  name: 'Air and sun',
  live: true,
  examples: [{ input: 'air quality' }, { input: by('air quality in Los Angeles', 'pollen count') }, { input: 'UV index' }, { input: 'do I need sunscreen' }],
  recognise(input) {
    const problem = readAir(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/AirScene'), 'AirScene'),
};
