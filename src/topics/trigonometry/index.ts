import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { TrigError, readTrig, solveTrig } from './logic/trig';
import type { TrigSolution } from './logic/trig';

const TrigScene = lazyScene(() => import('./components/TrigScene'), 'TrigScene');

const BADGE = { right: 'SOH CAH TOA', triangle: 'Sine & cosine rules', value: 'Exact value', equation: 'Trig equation' } as const;

/** Right-angled trigonometry, Pythagoras, the sine and cosine rules, exact values and trig equations. */
export const trigonometry: TopicModule<TrigSolution> = {
  id: 'trigonometry',
  name: 'Trigonometry',
  examples: [
    { input: 'opposite 5, hypotenuse 10, find the angle' },
    { input: 'angle 40, adjacent 8, find the opposite' },
    { input: 'opposite 3, adjacent 4, find the hypotenuse' },
    { input: 'a = 7, b = 8, C = 60, find c' },
    { input: 'A = 40, a = 10, B = 65, find b' },
    { input: 'a = 5, b = 6, C = 30, find the area' },
    { input: 'sin 30' },
    { input: 'sin x = 0.5' },
  ],
  recognise(input) {
    try {
      if (!readTrig(input)) return null;
      const problem = solveTrig(input);
      const badge = problem.kind === 'right' && problem.given.angle === undefined && problem.find !== 'angle' ? 'Pythagorean theorem' : BADGE[problem.kind];
      return { problem, badge };
    } catch (e) {
      if (e instanceof TrigError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: TrigScene,
};
