import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readElement } from './logic/elements';
import type { ElementQuery } from './logic/elements';

const ElementsScene = lazyScene(() => import('./components/ElementsScene'), 'ElementsScene');

/** The periodic table, and each element in it. */
export const elements: TopicModule<ElementQuery> = {
  id: 'elements',
  name: 'Periodic table',
  live: true,
  examples: [{ input: 'periodic table' }, { input: 'element gold' }, { input: 'atomic number of iron' }, { input: 'symbol for sodium' }],
  recognise(input) {
    const problem = readElement(input);
    return problem && { problem };
  },
  Scene: ElementsScene,
};
