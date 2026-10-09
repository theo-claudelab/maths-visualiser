import type { Step } from '@/core/steps/types';
import type { Bound, SolutionSet } from './types';

const firstInteger = (b: Bound) => (b.inclusive || !b.value.isInteger() ? b.value.ceil() : b.value.ceil() + 1n);
const lastInteger = (b: Bound) => (b.inclusive || !b.value.isInteger() ? b.value.floor() : b.value.floor() - 1n);

export type IntegerResult =
  | { kind: 'finite'; values: bigint[] }
  | { kind: 'none' }
  | { kind: 'unbounded'; smallest: bigint | null; largest: bigint | null }
  | { kind: 'tooMany'; smallest: bigint; largest: bigint; count: bigint };

export const MAX_LISTED = 60;

/** The integers in a solution set. */
export function integersIn(set: SolutionSet): IntegerResult {
  if (set.kind === 'empty') return { kind: 'none' };
  const { lower, upper } = set;
  const smallest = lower ? firstInteger(lower) : null;
  const largest = upper ? lastInteger(upper) : null;
  if (smallest === null || largest === null) return { kind: 'unbounded', smallest, largest };
  if (smallest > largest) return { kind: 'none' };
  const count = largest - smallest + 1n;
  if (count > BigInt(MAX_LISTED)) return { kind: 'tooMany', smallest, largest, count };
  const values: bigint[] = [];
  for (let n = smallest; n <= largest; n++) values.push(n);
  return { kind: 'finite', values };
}

/** Worked steps for "list the integers that satisfy…". */
export function integerSteps(set: SolutionSet, v: string): Step[] {
  const result = integersIn(set);
  if (set.kind === 'empty' || result.kind === 'none') {
    return [{ title: 'There are no integers', explanation: 'No whole number lies in the solution, so the list is empty.', tone: 'result' }];
  }
  const steps: Step[] = [];
  const { lower, upper } = set;
  if (lower) {
    const b = lower;
    const first = firstInteger(b);
    steps.push({
      title: `Smallest integer: $${first}$`,
      explanation: b.value.isInteger()
        ? b.inclusive
          ? `$${v} \\ge ${b.value.toLatex()}$ includes $${b.value.toLatex()}$, so start there.`
          : `$${v} > ${b.value.toLatex()}$ does not include $${b.value.toLatex()}$, so start at the next integer up.`
        : `$${b.value.toLatex()} \\approx ${b.value.toNumber().toFixed(2)}$, so the first whole number above it is $${first}$.`,
      hint: `Look at the lower end. Is $${b.value.toLatex()}$ itself allowed?`,
    });
  }
  if (upper) {
    const b = upper;
    const last = lastInteger(b);
    steps.push({
      title: `Largest integer: $${last}$`,
      explanation: b.value.isInteger()
        ? b.inclusive
          ? `$${v} \\le ${b.value.toLatex()}$ includes $${b.value.toLatex()}$, so finish there.`
          : `$${v} < ${b.value.toLatex()}$ does not include $${b.value.toLatex()}$, so finish at the integer just below it.`
        : `$${b.value.toLatex()} \\approx ${b.value.toNumber().toFixed(2)}$, so the last whole number below it is $${last}$.`,
      hint: `Look at the upper end. Is $${b.value.toLatex()}$ itself allowed?`,
    });
  }
  if (result.kind === 'finite') {
    steps.push({
      title: 'List them',
      latex: result.values.join(',\\ '),
      explanation: `Remember that negative numbers and $0$ are integers too. That's ${result.values.length} integer${result.values.length === 1 ? '' : 's'}.`,
      hint: 'Write every whole number from the smallest to the largest.',
      tone: 'result',
    });
  } else if (result.kind === 'tooMany') {
    steps.push({
      title: `There are ${result.count} integers`,
      latex: `${result.smallest}, ${result.smallest + 1n}, \\ldots, ${result.largest}`,
      explanation: 'That is too many to write out in full.',
      tone: 'result',
    });
  } else {
    steps.push({
      title: 'There are infinitely many',
      explanation:
        result.smallest !== null
          ? `The integers carry on forever upwards from $${result.smallest}$. The smallest integer that works is $${result.smallest}$.`
          : result.largest !== null
            ? `The integers carry on forever downwards from $${result.largest}$. The largest integer that works is $${result.largest}$.`
            : 'Every integer works.',
      tone: 'result',
    });
  }
  return steps;
}
