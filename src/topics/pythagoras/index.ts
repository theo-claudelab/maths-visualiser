import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { PythagorasError, readPythagoras, solvePythagoras } from './logic/pythagoras';
import type { PythagorasSolution } from './logic/pythagoras';

const PythagorasScene = lazyScene(() => import('./components/PythagorasScene'), 'PythagorasScene');

const BADGE = { side: "The Pythagorean theorem", distance: 'Distance between points', check: 'Is it a right triangle?' } as const;

/** Pythagoras' theorem: a missing side, the distance between two points, and checking for a right angle. */
export const pythagoras: TopicModule<PythagorasSolution> = {
  id: 'pythagoras',
  name: 'Pythagorean theorem',
  examples: [
    { input: 'pythagorean theorem 3 and 4' },
    { input: 'a = 5, b = 7, find c' },
    { input: 'hypotenuse 13, side 5' },
    { input: 'distance between (1, 2) and (7, 10)' },
    { input: 'is 5, 12, 13 a right triangle?' },
  ],
  recognise(input) {
    try {
      if (!readPythagoras(input)) return null;
      const problem = solvePythagoras(input);
      return { problem, badge: BADGE[problem.kind] };
    } catch (e) {
      if (e instanceof PythagorasError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: PythagorasScene,
};
