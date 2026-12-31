import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readColour } from './logic/colour';
import type { Colour } from './logic/colour';

const ColourScene = lazyScene(() => import('./components/ColourScene'), 'ColourScene');

/** Colour codes and names. */
export const colour: TopicModule<Colour> = {
  id: 'colour',
  name: 'Colours',
  live: true,
  examples: [{ input: 'colour picker' }, { input: '#8b8cf8' }, { input: 'rgb(45, 212, 191)' }, { input: 'hsl(340, 80%, 60%)' }, { input: 'turquoise' }],
  recognise(input) {
    const problem = readColour(input);
    return problem && { problem, badge: 'Colour' };
  },
  Scene: ColourScene,
};
