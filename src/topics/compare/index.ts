import { lazyScene } from '@/core/lazyScene';
import { by } from '@/core/region';
import type { TopicModule } from '@/core/topic';
import { readCompare } from './logic/compare';
import type { CompareQuery } from './logic/compare';

export const compare: TopicModule<CompareQuery> = {
  id: 'compare',
  name: 'Compare',
  live: true,
  examples: [{ input: 'Apple vs Tesla' }, { input: by('Texas vs California', 'France vs Germany') }, { input: 'iron vs gold' }, { input: 'bitcoin vs ethereum' }, { input: 'Earth vs Mars' }, { input: 'weather in Paris vs Rome' }],
  recognise(input) {
    const problem = readCompare(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/CompareScene'), 'CompareScene'),
};
