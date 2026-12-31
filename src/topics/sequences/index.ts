import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { SequenceError, readSequence, solveSequence } from './logic/sequences';
import type { SequenceSolution } from './logic/sequences';

const SequenceScene = lazyScene(() => import('./components/SequenceScene'), 'SequenceScene');

const BADGE = {
  linear: 'Linear sequence',
  quadratic: 'Quadratic sequence',
  geometric: 'Geometric sequence',
  fibonacci: 'Fibonacci-type',
  rule: 'Sequence',
} as const;

/** nth terms (linear, quadratic, geometric), next terms, a given term, and whether a number is in a sequence. */
export const sequences: TopicModule<SequenceSolution> = {
  id: 'sequences',
  name: 'Sequences',
  examples: [
    { input: 'nth term of 3, 7, 11, 15' },
    { input: 'nth term of 20, 17, 14, 11' },
    { input: 'nth term of 2, 6, 12, 20, 30' },
    { input: 'next two terms of 3, 6, 12, 24' },
    { input: '1, 1, 2, 3, 5, …' },
    { input: '20th term of 3, 7, 11, 15' },
    { input: 'is 151 in the sequence 3, 7, 11, 15?' },
    { input: 'first 5 terms of n² + 3' },
  ],
  recognise(input) {
    try {
      if (!readSequence(input)) return null;
      const problem = solveSequence(input);
      return { problem, badge: BADGE[problem.pattern] };
    } catch (e) {
      if (e instanceof SequenceError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: SequenceScene,
  // Random numbers won't make a pattern: build a fresh sequence of the same kind instead
  similar(problem, input, rand) {
    if (problem.pattern === 'rule') return null;
    const list = /(-?\d+(?:\.\d+)?)(?:\s*,\s*-?\d+(?:\.\d+)?){2,}/.exec(input);
    if (!list) return null;
    const count = list[0].split(',').length;
    const pick = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
    const nonZero = (lo: number, hi: number) => {
      const v = pick(lo, hi - 1);
      return v >= 0 ? v + 1 : v;
    };
    let term: (n: number) => number;
    if (problem.pattern === 'linear') {
      const falling = problem.term(2).sub(problem.term(1)).isNegative();
      const d = falling ? -pick(2, 7) : nonZero(1, 9);
      // Falling sequences start high enough to stay positive for a while
      const c = falling ? pick(25, 45) : pick(-6, 9);
      term = (n) => d * n + c;
    } else if (problem.pattern === 'quadratic') {
      const a = pick(1, 3);
      const b = pick(-4, 5);
      const c = pick(-5, 6);
      term = (n) => a * n * n + b * n + c;
    } else if (problem.pattern === 'geometric') {
      const a = pick(1, 6);
      const r = pick(2, 4);
      term = (n) => a * r ** (n - 1);
    } else {
      const [x, y] = [pick(1, 5), pick(2, 7)];
      const fib = [x, y];
      while (fib.length < count) fib.push(fib.at(-1)! + fib.at(-2)!);
      term = (n) => fib[n - 1];
    }
    const terms = Array.from({ length: count }, (_, i) => term(i + 1));
    let out = input.replace(list[0], terms.join(', '));
    // "is 151 in the sequence…?": half the time a real term, half the time just off one
    if (problem.ask === 'contains' && problem.pattern !== 'fibonacci') {
      const target = term(pick(8, 30)) + (rand() < 0.5 ? 0 : 1);
      out = out.replace(/\bis\s+-?\d+(?:\.\d+)?/i, `is ${target}`);
    }
    return out;
  },
};
