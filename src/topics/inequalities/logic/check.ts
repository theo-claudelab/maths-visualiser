import { Fraction } from '@/core/math/fraction';
import type { CheckResult } from '@/core/steps/types';
import { InequalityError, parseInequality, solveInequality } from './solve';
import { contains, setsEqual } from './solutionSet';
import { integersIn } from './integers';
import type { Bound, SolutionSet } from './types';

const NONE_WORDS = /^(none|no (solutions?|values?|integers?)|empty|\{\s*\}|∅)$/i;
const ALL_WORDS = /^(all|all (real )?(numbers|values)|any|every(thing| number)?)$/i;

/** Is the statement "solved", i.e. the letter alone on one side (or in the middle) and numbers elsewhere? */
function isSolvedForm(input: string): boolean {
  const { stmt } = parseInequality(input);
  const bare = (i: number) => stmt.parts[i].type === 'var';
  return stmt.parts.length === 2 ? bare(0) || bare(1) : bare(1);
}

/** Check a typed answer like "x < 5" or "-2 < x ≤ 3" against the expected solution set. */
export function checkInequalityAnswer(input: string, expected: SolutionSet, v: string): CheckResult {
  const text = input.trim();
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  if (NONE_WORDS.test(text)) {
    return expected.kind === 'empty'
      ? { status: 'correct', message: 'Correct! No value works.' }
      : { status: 'incorrect', message: 'There are values that work. Try again.' };
  }
  if (ALL_WORDS.test(text)) {
    return expected.kind === 'interval' && !expected.lower && !expected.upper
      ? { status: 'correct', message: 'Correct! Every value works.' }
      : { status: 'incorrect', message: 'Not every value works. Try again.' };
  }

  let given: SolutionSet;
  try {
    const sol = solveInequality(text);
    if (sol.variable !== v) return { status: 'invalid', message: `Write your answer using $${v}$.` };
    given = sol.set;
    if (setsEqual(given, expected)) {
      if (!isSolvedForm(text)) {
        return { status: 'partial', message: `That's equivalent, but not fully solved yet. Get $${v}$ on its own.` };
      }
      return { status: 'correct', message: 'Correct! Well done.' };
    }
  } catch (e) {
    if (e instanceof InequalityError) return { status: 'invalid', message: e.message };
    throw e;
  }
  return { status: 'incorrect', message: diagnose(given, expected) };
}

function diagnose(given: SolutionSet, expected: SolutionSet): string {
  if (given.kind === 'empty' || expected.kind === 'empty') return 'Not quite. Check your working step by step.';
  const pairs: [Bound | null, Bound | null][] = [
    [given.lower, expected.lower],
    [given.upper, expected.upper],
  ];
  const flipped =
    (!!given.lower !== !!expected.lower || !!given.upper !== !!expected.upper) &&
    boundaryValues(given).every((g) => boundaryValues(expected).some((e) => e.eq(g)));
  if (flipped) return 'Your boundary is right, but the sign points the wrong way. Did you divide by a negative number?';
  const sameValues = pairs.every(([g, e]) => (g && e ? g.value.eq(e.value) : !g && !e));
  if (sameValues) return 'Nearly! Check whether the boundary is included: < and > leave it out, ≤ and ≥ include it.';
  const close = pairs.every(([g, e]) => (g && e ? Math.abs(g.value.toNumber() - e.value.toNumber()) < 0.01 : !g && !e));
  if (close) return 'Very close! Give the exact value, for example as a fraction, rather than a rounded decimal.';
  return 'Not quite. Use a hint, or reveal the next step.';
}

const boundaryValues = (s: SolutionSet): Fraction[] =>
  s.kind === 'empty' ? [] : [s.lower, s.upper].filter((b): b is Bound => !!b).map((b) => b.value);

/** Check a typed list of integers like "-1, 0, 1, 2". */
export function checkIntegerList(input: string, set: SolutionSet): CheckResult {
  const text = input.trim();
  const expected = integersIn(set);
  if (!text) return { status: 'invalid', message: 'Type the integers, separated by commas.' };
  if (NONE_WORDS.test(text)) {
    return expected.kind === 'none'
      ? { status: 'correct', message: 'Correct! There are none.' }
      : { status: 'incorrect', message: 'Some integers do work.' };
  }
  const tokens = text.replace(/[−–]/g, '-').split(/[\s,;]+/).filter(Boolean);
  const values: bigint[] = [];
  for (const t of tokens) {
    if (!/^-?\d+$/.test(t)) return { status: 'invalid', message: `"${t}" is not an integer.` };
    values.push(BigInt(t));
  }
  const wrong = values.filter((n) => !contains(set, Fraction.of(n)));
  if (wrong.length) return { status: 'incorrect', message: `${wrong.join(', ')} ${wrong.length === 1 ? "doesn't" : "don't"} satisfy the inequality.` };
  if (expected.kind !== 'finite') {
    return { status: 'partial', message: 'Those all work, but there are too many integers to list. The steps explain why.' };
  }
  const unique = new Set(values.map(String));
  if (unique.size !== values.length) return { status: 'partial', message: 'All of those work, but you have written one more than once.' };
  const missing = expected.values.filter((n) => !unique.has(String(n)));
  if (missing.length) return { status: 'partial', message: `Those all work, but you're missing ${missing.length} integer${missing.length === 1 ? '' : 's'}.` };
  return { status: 'correct', message: 'Correct! That is every integer.' };
}
