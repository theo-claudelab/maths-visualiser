import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { LinesError, readLines, solveLines } from './logic/lines';
import type { LinesSolution } from './logic/lines';

const LinesScene = lazyScene(() => import('./components/LinesScene'), 'LinesScene');

const BADGES = {
  equation: 'Straight line',
  twoPoints: 'Line through two points',
  pointGradient: 'Line from a gradient',
  parallel: 'Parallel line',
  perpendicular: 'Perpendicular line',
} as const;

/** Straight-line graphs: y = mx + c, lines through points, parallel and perpendicular lines. */
export const lines: TopicModule<LinesSolution> = {
  id: 'lines',
  name: 'Straight lines',
  examples: [
    { input: 'y = 2x + 1' },
    { input: '2y + 4x = 8' },
    { input: '(1, 3) and (4, 9)' },
    { input: 'gradient 3 through (2, 5)' },
    { input: 'parallel to y = 2x - 3 through (1, 6)' },
    { input: 'perpendicular to y = 2x + 1 through (4, 1)' },
    { input: 'x = 3' },
  ],
  recognise(input) {
    try {
      if (!readLines(input)) return null;
      const problem = solveLines(input);
      return { problem, badge: BADGES[problem.kind] };
    } catch (e) {
      if (e instanceof LinesError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: LinesScene,
};
