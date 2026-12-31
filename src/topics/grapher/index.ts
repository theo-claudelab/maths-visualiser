import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readGraph } from './logic/grapher';
import type { Graph } from './logic/grapher';

const GrapherScene = lazyScene(() => import('./components/GrapherScene'), 'GrapherScene');

/** Draws any function of x, up to three at once. */
export const grapher: TopicModule<Graph> = {
  id: 'grapher',
  name: 'Graph plotter',
  live: true,
  examples: [{ input: 'graph x^3 - 3x' }, { input: 'y = sin x' }, { input: 'y = x^2 - 4' }, { input: 'graph x^2, 2x + 3' }, { input: 'y = 1/x' }, { input: 'graph sin x, cos x' }],
  recognise(input) {
    const problem = readGraph(input);
    return problem && { problem, badge: 'Graph' };
  },
  Scene: GrapherScene,
};
