import { describe, expect, it } from 'vitest';
import { frac } from '@/core/math/fraction';
import { checkInequalityAnswer, checkIntegerList } from './check';
import { integerSteps, integersIn } from './integers';
import { numberLineSteps, readNumberLine } from './numberLine';
import { setToLatex } from './solutionSet';
import { solveInequality } from './solve';

const set = (s: string) => solveInequality(s).set;

describe('integersIn', () => {
  it('lists integers in a closed range', () => {
    expect(integersIn(set('-3 < 2n + 1 <= 7'))).toEqual({ kind: 'finite', values: [-1n, 0n, 1n, 2n, 3n] });
  });
  it('handles fractional bounds', () => {
    expect(integersIn(set('1/2 < x < 7/2'))).toEqual({ kind: 'finite', values: [1n, 2n, 3n] });
    expect(integersIn(set('-5/2 <= x <= -1/2'))).toEqual({ kind: 'finite', values: [-2n, -1n] });
  });
  it('reports unbounded and empty sets', () => {
    expect(integersIn(set('3x > 7'))).toEqual({ kind: 'unbounded', smallest: 3n, largest: null });
    expect(integersIn(set('2 < x < 3'))).toEqual({ kind: 'none' });
    expect(integersIn(set('x <= -2'))).toEqual({ kind: 'unbounded', smallest: null, largest: -2n });
  });
  it('explains the endpoints', () => {
    const steps = integerSteps(set('-3 < n <= 2'), 'n');
    expect(steps.map((s) => s.title)).toEqual(['Smallest integer: $-2$', 'Largest integer: $2$', 'List them']);
    expect(steps[2].latex).toBe('-2,\\ -1,\\ 0,\\ 1,\\ 2');
  });
});

describe('checkInequalityAnswer', () => {
  const expected = set('5 - 2x > 1'); // x < 2
  it('accepts equivalent solved forms', () => {
    expect(checkInequalityAnswer('x < 2', expected, 'x').status).toBe('correct');
    expect(checkInequalityAnswer('2 > x', expected, 'x').status).toBe('correct');
    expect(checkInequalityAnswer('x<4/2', expected, 'x').status).toBe('correct');
  });
  it('spots a missed sign flip', () => {
    const r = checkInequalityAnswer('x > 2', expected, 'x');
    expect(r.status).toBe('incorrect');
    expect(r.message).toMatch(/negative/);
  });
  it('spots wrong inclusivity', () => {
    expect(checkInequalityAnswer('x <= 2', expected, 'x').message).toMatch(/included/);
  });
  it('asks for exact answers', () => {
    expect(checkInequalityAnswer('x > 1.67', set('3x > 5'), 'x').message).toMatch(/exact/);
  });
  it('wants the letter on its own', () => {
    expect(checkInequalityAnswer('2x < 4', expected, 'x').status).toBe('partial');
  });
  it('handles junk and other letters', () => {
    expect(checkInequalityAnswer('', expected, 'x').status).toBe('invalid');
    expect(checkInequalityAnswer('y < 2', expected, 'x').status).toBe('invalid');
    expect(checkInequalityAnswer('x <', expected, 'x').status).toBe('invalid');
  });
  it('handles double inequalities and "none"', () => {
    expect(checkInequalityAnswer('-2 < x <= 3', set('-3 < 2x + 1 <= 7'), 'x').status).toBe('correct');
    expect(checkInequalityAnswer('none', set('5 < 2x + 1 < 3'), 'x').status).toBe('correct');
  });
});

describe('checkIntegerList', () => {
  const s = set('-3 < 2n + 1 <= 7');
  it('marks lists', () => {
    expect(checkIntegerList('-1, 0, 1, 2, 3', s).status).toBe('correct');
    expect(checkIntegerList('3 2 1 0 -1', s).status).toBe('correct');
    expect(checkIntegerList('0, 1, 2, 3', s).status).toBe('partial');
    expect(checkIntegerList('-2, -1, 0, 1, 2, 3', s).message).toMatch(/-2 doesn't/);
    expect(checkIntegerList('1.5', s).status).toBe('invalid');
  });
});

describe('readNumberLine', () => {
  it('reads a ray', () => {
    const r = readNumberLine([{ value: frac(3), filled: false }], 'left');
    expect(setToLatex(r, 'x')).toBe('x < 3');
    expect(setToLatex(readNumberLine([{ value: frac(-1), filled: true }], 'right'), 'x')).toBe('x \\ge -1');
  });
  it('reads a segment in either click order', () => {
    const r = readNumberLine([{ value: frac(4), filled: false }, { value: frac(-2), filled: true }], 'left');
    expect(setToLatex(r, 'x')).toBe('-2 \\le x < 4');
  });
  it('explains the reading', () => {
    const steps = numberLineSteps([{ value: frac(3), filled: false }], 'left', 'x');
    expect(steps.at(-1)?.latex).toBe('x < 3');
    expect(steps[0].title).toBe('Open circle at $3$');
  });
});
