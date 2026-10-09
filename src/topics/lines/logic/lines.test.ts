import { describe, expect, it } from 'vitest';
import { Fraction } from '@/core/math/fraction';
import { checkLines, readLines, solveLines } from './lines';

const mc = (input: string) => {
  const l = solveLines(input).line;
  return 'vertical' in l ? `x=${l.vertical}` : `m=${l.m} c=${l.c}`;
};

describe('reading straight-line questions', () => {
  it.each([
    ['y = 2x + 1', 'equation'],
    ['draw the graph of y = 3 - x', 'equation'],
    ['find the gradient of 2y + 4x = 8', 'equation'],
    ['rearrange 3x + 2y = 6 into the form y = mx + c', 'equation'],
    ['(1, 3) and (4, 9)', 'twoPoints'],
    ['line through (−2, 5) and (1, −1)', 'twoPoints'],
    ['gradient 3 through (2, 5)', 'pointGradient'],
    ['gradient = -1/2, passes through (4, 1)', 'pointGradient'],
    ['parallel to y = 2x - 3 through (1, 6)', 'parallel'],
    ['perpendicular to y = 2x + 1 passing through (4, 1)', 'perpendicular'],
    ['x = 3', 'equation'],
  ])('%s → %s', (input, kind) => expect(readLines(input)?.kind).toBe(kind));

  it.each(['3x - 5 = 10', 'y > 2x + 1', 'y = x^2 + 1', '2x + y = 7, x - y = 2', 'make y the subject of 2x + 3y = 6', 'turning point of y = x^2 + 2x', 'x = y^2'])(
    'leaves %s to other topics',
    (input) => expect(readLines(input)).toBeNull(),
  );
});

describe('solving', () => {
  it.each([
    ['y = 2x + 1', 'm=2 c=1'],
    ['y = 3 - x', 'm=-1 c=3'],
    ['2y + 4x = 8', 'm=-2 c=4'],
    ['3x + 2y = 6', 'm=-3/2 c=3'],
    ['x + y = 10', 'm=-1 c=10'],
    ['y - 4 = 3(x + 1)', 'm=3 c=7'],
    ['(1, 3) and (4, 9)', 'm=2 c=1'],
    ['(-2, 5) and (1, -1)', 'm=-2 c=1'],
    ['(0, 1) and (3, 3)', 'm=2/3 c=1'],
    ['(2, 4) and (2, 9)', 'x=2'],
    ['(1, 4) and (5, 4)', 'm=0 c=4'],
    ['gradient 3 through (2, 5)', 'm=3 c=-1'],
    ['parallel to y = 2x - 3 through (1, 6)', 'm=2 c=4'],
    ['perpendicular to y = 2x + 1 through (4, 1)', 'm=-1/2 c=3'],
    ['perpendicular to 2y = 3x + 1 through (3, 0)', 'm=-2/3 c=2'],
    ['parallel to x = 1 through (4, 2)', 'x=4'],
    ['perpendicular to y = 5 through (2, 3)', 'x=2'],
    ['x = -2', 'x=-2'],
    ['y = 4', 'm=0 c=4'],
  ])('%s → %s', (input, expected) => expect(mc(input)).toBe(expected));

  it('rearranges with steps before reading off m and c', () => {
    const s = solveLines('2y + 4x = 8');
    expect(s.steps.map((t) => t.title)).toEqual([
      'Move everything else to the right',
      'Divide both sides by $2$',
      'Read off the gradient and the $y$-intercept',
      'Make a table of values',
      'Plot the points and join them',
      'Answer',
    ]);
    expect(s.steps[1].latex).toBe('y = -2x + 4');
  });

  it('makes a table with whole-number y values', () => {
    const s = solveLines('y = 2/3x + 1');
    expect(s.table!.ys.every((y) => y.isInteger())).toBe(true);
    expect(s.table!.xs.map(String)).toEqual(['-6', '-3', '0', '3', '6']);
  });

  it('finds c by substitution', () => {
    const s = solveLines('(1, 3) and (4, 9)');
    expect(s.steps.find((t) => t.title === 'Solve for $c$')!.latex).toBe('c = 1');
    expect(s.answer).toBe('y = 2x + 1');
  });

  it('rejects the same point twice', () => expect(() => solveLines('(1, 2) and (1, 2)')).toThrow(/same point/));
});

describe('checking', () => {
  const sol = solveLines('(1, 3) and (4, 9)');
  it.each([
    ['y = 2x + 1', 'correct'],
    ['y = 1 + 2x', 'correct'],
    ['2x - y + 1 = 0', 'correct'],
    ['y = 2x + 3', 'partial'],
    ['y = 3x + 1', 'partial'],
    ['y = x', 'incorrect'],
    ['y = ', 'invalid'],
  ])('%s → %s', (input, status) => expect(checkLines(input, sol).status).toBe(status));

  const read = solveLines('y = 3x - 2');
  it.each([
    ['m = 3, c = -2', 'correct'],
    ['gradient 3, intercept (0, -2)', 'correct'],
    ['3, -2', 'correct'],
    ['gradient = 3', 'correct'],
    ['m = 2', 'incorrect'],
    ['y = 3x - 2', 'correct'],
  ])('%s → %s', (input, status) => expect(checkLines(input, read).status).toBe(status));

  it('handles fractions', () => expect(checkLines('y = -1/2x + 3', solveLines('perpendicular to y = 2x + 1 through (4, 1)')).status).toBe('correct'));
  it('keeps Fraction values exact', () => expect(solveLines('gradient 1/3 through (3, 2)').line).toEqual({ m: Fraction.of(1, 3), c: Fraction.of(1) }));
});
