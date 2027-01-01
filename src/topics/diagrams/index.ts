import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readDiagram } from './logic/diagrams';
import type { DiagramQuery } from './logic/diagrams';

/** Pictures to explore a part at a time, then find the parts yourself. */
export const diagrams: TopicModule<DiagramQuery> = {
  id: 'diagrams',
  name: 'Diagrams',
  live: true,
  examples: ['animal cell diagram', 'plant cell', 'stages of mitosis', 'water cycle diagram', 'heart diagram', 'layers of the earth', 'solar system', 'electromagnetic spectrum', 'rock cycle', 'volcano diagram', 'layers of the atmosphere'].map((input) => ({ input })),
  recognise(input) {
    const problem = readDiagram(input);
    return problem && { problem, badge: 'Diagram' };
  },
  Scene: lazyScene(() => import('./components/DiagramScene'), 'DiagramScene'),
};
