import type { Fraction } from '@/core/math/fraction';
import type { RelOp } from '@/core/math/ast';

export type Rel = Exclude<RelOp, '='>;

export interface Bound {
  value: Fraction;
  inclusive: boolean;
}

/** A set of real numbers: empty, or an interval that may be unbounded at either end. */
export type SolutionSet =
  | { kind: 'empty' }
  | { kind: 'interval'; lower: Bound | null; upper: Bound | null };

export const isStrict = (r: Rel) => r === '<' || r === '>';
export const pointsLeft = (r: Rel) => r === '<' || r === '<=';

/** Reverse the direction: < becomes >, ≤ becomes ≥. */
export function flipRel(r: Rel): Rel {
  return ({ '<': '>', '>': '<', '<=': '>=', '>=': '<=' } as const)[r];
}
