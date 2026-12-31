import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { RearrangeError, readRearrange, solveRearrange } from './logic/rearrange';
import type { RearrangeSolution } from './logic/rearrange';

const RearrangeScene = lazyScene(() => import('./components/RearrangeScene'), 'RearrangeScene');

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
  // Formulas are mostly letters, so there are no numbers to change: pick another formula that uses the same method
  similar(problem, input, rand) {
    if (/\d/.test(input.replace(/make\s+\w\s+the subject|[²³]|\^\d/g, '')) && rand() < 0.5) return null;
    const bank = problem.method === 'undo' ? UNDO : COLLECT;
    const options = bank.filter((q) => q !== input);
    return options[Math.floor(rand() * options.length)] ?? null;
  },
};

const UNDO = [
  'make x the subject of y = mx + c',
  'make t the subject of v = u + at',
  'make a the subject of v = u + at',
  'make r the subject of A = πr²',
  'make h the subject of V = πr²h',
  'make r the subject of V = πr²h',
  'make r the subject of C = 2πr',
  'make w the subject of P = 2(l + w)',
  'make b the subject of A = ½bh',
  'make v the subject of E = ½mv²',
  'make a the subject of F = ma',
  'make R the subject of V = IR',
  'make u the subject of v² = u² + 2as',
  'make a the subject of s = ut + ½at²',
  'make x the subject of y = 3x - 5',
  'make x the subject of y = (x + 4)/3',
  'make F the subject of C = 5(F - 32)/9',
  'make l the subject of T = 2π√(l/g)',
  'make r the subject of V = 4/3 πr³',
  'make x the subject of y = 5/x + 2',
];
const COLLECT = [
  'make x the subject of ax + b = cx + d',
  'make x the subject of y = (x + 1)/(x - 2)',
  'make x the subject of y = x/(x + 3)',
  'make x the subject of 2(x + y) = 3x - 1',
  'make a the subject of a + b = 2a - c',
  'make p the subject of 3p + q = pr - 2',
  'make y the subject of xy + 3 = 2y - x',
  'make x the subject of y = (2x - 1)/(x + 5)',
];
