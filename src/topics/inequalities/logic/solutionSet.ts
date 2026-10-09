import { Fraction } from '@/core/math/fraction';
import { chainLatex } from '@/core/math/latex';
import type { Bound, Rel, SolutionSet } from './types';

export const ALL: SolutionSet = { kind: 'interval', lower: null, upper: null };
export const EMPTY: SolutionSet = { kind: 'empty' };

/** The set described by `v rel k`. */
export function fromRelation(rel: Rel, k: Fraction): SolutionSet {
  const bound: Bound = { value: k, inclusive: rel === '<=' || rel === '>=' };
  return rel === '<' || rel === '<='
    ? { kind: 'interval', lower: null, upper: bound }
    : { kind: 'interval', lower: bound, upper: null };
}

/** Build an interval, collapsing to empty when the bounds cross. */
export function interval(lower: Bound | null, upper: Bound | null): SolutionSet {
  if (lower && upper) {
    const c = lower.value.cmp(upper.value);
    if (c > 0 || (c === 0 && !(lower.inclusive && upper.inclusive))) return EMPTY;
  }
  return { kind: 'interval', lower, upper };
}

export function intersect(a: SolutionSet, b: SolutionSet): SolutionSet {
  if (a.kind === 'empty' || b.kind === 'empty') return EMPTY;
  const tighterLower = (p: Bound | null, q: Bound | null) => {
    if (!p) return q;
    if (!q) return p;
    const c = p.value.cmp(q.value);
    if (c !== 0) return c > 0 ? p : q;
    return { value: p.value, inclusive: p.inclusive && q.inclusive };
  };
  const tighterUpper = (p: Bound | null, q: Bound | null) => {
    if (!p) return q;
    if (!q) return p;
    const c = p.value.cmp(q.value);
    if (c !== 0) return c < 0 ? p : q;
    return { value: p.value, inclusive: p.inclusive && q.inclusive };
  };
  return interval(tighterLower(a.lower, b.lower), tighterUpper(a.upper, b.upper));
}

const sameBound = (p: Bound | null, q: Bound | null) =>
  p === null || q === null ? p === q : p.value.eq(q.value) && p.inclusive === q.inclusive;

export function setsEqual(a: SolutionSet, b: SolutionSet): boolean {
  if (a.kind === 'empty' || b.kind === 'empty') return a.kind === b.kind;
  return sameBound(a.lower, b.lower) && sameBound(a.upper, b.upper);
}

export function contains(set: SolutionSet, x: Fraction): boolean {
  if (set.kind === 'empty') return false;
  const { lower, upper } = set;
  if (lower && (lower.inclusive ? x.lt(lower.value) : x.lte(lower.value))) return false;
  if (upper && (upper.inclusive ? x.gt(upper.value) : x.gte(upper.value))) return false;
  return true;
}

/** Standard GCSE notation, e.g. "-3 < x \le 2" or "x > 4". */
export function setToLatex(set: SolutionSet, v: string, opts: { decimals?: boolean } = {}): string {
  if (set.kind === 'empty') return '\\text{no values of } ' + v;
  const { lower, upper } = set;
  const lowRel = (b: Bound): Rel => (b.inclusive ? '<=' : '<');
  if (lower && upper) {
    if (lower.value.eq(upper.value)) return `${v} = ${lower.value.toLatex(opts)}`;
    return chainLatex([lower.value.toLatex(opts), v, upper.value.toLatex(opts)], [lowRel(lower), lowRel(upper)]);
  }
  if (upper) return chainLatex([v, upper.value.toLatex(opts)], [lowRel(upper)]);
  if (lower) return chainLatex([v, lower.value.toLatex(opts)], [lower.inclusive ? '>=' : '>']);
  return `\\text{all values of } ${v}`;
}

/** A plain-English description for explanations. */
export function describeSet(set: SolutionSet, v: string, opts: { decimals?: boolean } = {}): string {
  if (set.kind === 'empty') return `No value of $${v}$ works.`;
  const { lower, upper } = set;
  const fmt = (b: Bound) => `$${b.value.toLatex(opts)}$`;
  const inc = (b: Bound) => (b.inclusive ? 'including' : 'not including');
  if (lower && upper) {
    if (lower.value.eq(upper.value)) return `Only $${v} = ${lower.value.toLatex(opts)}$ works.`;
    return `$${v}$ is between ${fmt(lower)} (${inc(lower)} it) and ${fmt(upper)} (${inc(upper)} it).`;
  }
  if (upper) return `$${v}$ is any number less than ${upper.inclusive ? 'or equal to ' : ''}${fmt(upper)}.`;
  if (lower) return `$${v}$ is any number greater than ${lower.inclusive ? 'or equal to ' : ''}${fmt(lower)}.`;
  return `Every value of $${v}$ works.`;
}
