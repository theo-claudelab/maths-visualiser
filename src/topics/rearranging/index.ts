import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { RearrangeError, readRearrange, solveRearrange } from './logic/rearrange';
import type { RearrangeSolution } from './logic/rearrange';

const RearrangeScene = lazyScene(() => import('./components/RearrangeScene'), 'RearrangeScene');

/** Changing the subject of a formula: undoing operations in reverse, or collecting and factorising. */
export const rearranging: TopicModule<RearrangeSolution> = {
  id: 'rearranging',
  name: 'Rearranging formulas',
  examples: [
    { input: 'solve y = mx + b for x' },
    { input: 'solve v = u + at for t' },
    { input: 'solve V = πr²h for r' },
    { input: 'solve A = ½(a + b)h for h' },
    { input: 'solve T = 2π√(l/g) for l' },
    { input: 'solve ax + b = cx + d for x' },
    { input: 'solve y = (x + 1)/(x - 2) for x' },
  ],
  recognise(input) {
    try {
      if (!readRearrange(input)) return null;
      const problem = solveRearrange(input);
      return { problem, badge: 'Solve for a letter' };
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
  'solve y = mx + b for x',
  'solve v = u + at for t',
  'solve v = u + at for a',
  'solve A = πr² for r',
  'solve V = πr²h for h',
  'solve V = πr²h for r',
  'solve C = 2πr for r',
  'solve P = 2(l + w) for w',
  'solve A = ½bh for b',
  'solve E = ½mv² for v',
  'solve F = ma for a',
  'solve V = IR for R',
  'solve v² = u² + 2as for u',
  'solve s = ut + ½at² for a',
  'solve y = 3x - 5 for x',
  'solve y = (x + 4)/3 for x',
  'solve C = 5(F - 32)/9 for F',
  'solve T = 2π√(l/g) for l',
  'solve V = 4/3 πr³ for r',
  'solve y = 5/x + 2 for x',
];
const COLLECT = [
  'solve ax + b = cx + d for x',
  'solve y = (x + 1)/(x - 2) for x',
  'solve y = x/(x + 3) for x',
  'solve 2(x + y) = 3x - 1 for x',
  'solve a + b = 2a - c for a',
  'solve 3p + q = pr - 2 for p',
  'solve xy + 3 = 2y - x for y',
  'solve y = (2x - 1)/(x + 5) for x',
];
