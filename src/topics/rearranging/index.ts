import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { RearrangeScene } from './components/RearrangeScene';
import { RearrangeError, readRearrange, solveRearrange } from './logic/rearrange';
import type { RearrangeSolution } from './logic/rearrange';

/** Changing the subject of a formula: undoing operations in reverse, or collecting and factorising. */
export const rearranging: TopicModule<RearrangeSolution> = {
  id: 'rearranging',
  name: 'Rearranging formulae',
  examples: [
    { input: 'make x the subject of y = mx + c' },
    { input: 'rearrange v = u + at to make t the subject' },
    { input: 'make r the subject of V = πr²h' },
    { input: 'make h the subject of A = ½(a + b)h' },
    { input: 'make l the subject of T = 2π√(l/g)' },
    { input: 'make x the subject of ax + b = cx + d' },
    { input: 'make x the subject of y = (x + 1)/(x - 2)' },
  ],
  recognise(input) {
    try {
      if (!readRearrange(input)) return null;
      const problem = solveRearrange(input);
      return { problem, badge: 'Change the subject' };
    } catch (e) {
      if (e instanceof RearrangeError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: RearrangeScene,
};
