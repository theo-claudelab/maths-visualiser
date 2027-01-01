import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readMaps } from './logic/maps';
import type { MapQuery } from './logic/maps';

/** Maps, the way between two places, and what there is to see. */
export const maps: TopicModule<MapQuery> = {
  id: 'maps',
  name: 'Maps',
  live: true,
  examples: [{ input: 'directions from Boston to New York' }, { input: 'how far is Chicago from Detroit' }, { input: 'map of Paris' }, { input: 'things to see in Rome' }, { input: 'walk from Central Park to Times Square' }],
  recognise(input) {
    const problem = readMaps(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/MapsScene'), 'MapsScene'),
};
