import { describe, expect, it } from 'vitest';
import { route } from '@/core/router';
import { topics } from '@/topics';
import { checkFractions, readFractions, solveFractions } from './fractions';

const ans = (s: string) => solveFractions(s).answer;

describe('reading', () => {
  it.each(['2/3 + 1/4', '2 3/4 - 1 2/3', '2¾ + 1⅔', '2 and 3/4 + 1/2', '3/4 × 2/5', '3/4 x 2/5', '3/4 ÷ 2/5', '1/2 plus 1/3', '7/8 divided by 1/4', '3/5 of 40', 'simplify 18/24', '17/5 as a mixed number'])('claims %s', (s) =>
    expect(readFractions(s)).not.toBeNull(),
  );
  it.each(['x/2 + 1', '3x/4', '(x + 3)/4 ≤ 2', '2 + 3', '15% of 80', 'y = 2/3x + 1', 'simplify (x² + 5x + 6)/(x + 2)', '45000 in standard form'])('leaves %s alone', (s) => expect(readFractions(s)).toBeNull());
});

describe('calculating', () => {
  it.each([
    ['2/3 + 1/4', '\\frac{11}{12}'],
    ['1/2 + 1/3', '\\frac{5}{6}'],
    ['3/4 - 1/6', '\\frac{7}{12}'],
    ['1/4 + 3/4', '1'],
    ['2 3/4 - 1 2/3', '1\\tfrac{1}{12}'],
    ['2¾ + 1⅔', '4\\tfrac{5}{12}'],
    ['3/4 × 2/5', '\\frac{3}{10}'],
    ['3/4 ÷ 2/5', '\\frac{15}{8} = 1\\tfrac{7}{8}'],
    ['2 1/2 × 1 1/3', '3\\tfrac{1}{3}'],
    ['5 × 2/3', '\\frac{10}{3} = 3\\tfrac{1}{3}'],
    ['1/2 + 1/3 + 1/4', '\\frac{13}{12} = 1\\tfrac{1}{12}'],
    ['1/2 × 2/3 × 3/4', '\\frac{1}{4}'],
    ['1/2 - 3/4', '-\\frac{1}{4}'],
  ])('%s → %s', (s, expected) => expect(ans(s)).toBe(expected));

  it('finds a common denominator first', () => expect(solveFractions('2/3 + 1/4').steps[0].title).toBe('Make the bottoms the same: $12$'));
  it('keeps, changes and flips', () => expect(solveFractions('3/4 ÷ 2/5').steps[0].title).toBe('Keep, change, flip'));
  it('explains mixing + with ×', () => expect(() => solveFractions('1/2 + 1/3 × 1/4')).toThrow(/one calculation at a time/));
});

describe('one fraction', () => {
  it.each([
    ['simplify 18/24', '\\frac{3}{4}'],
    ['simplify 7/9', '\\frac{7}{9}'],
    ['17/5 as a mixed number', '3\\tfrac{2}{5}'],
    ['2 3/4 as an improper fraction', '\\frac{11}{4}'],
    ['3/8 as a decimal', '0.375'],
    ['2/3 as a decimal', '0.667'],
    ['3/4 as a percentage', '75\\%'],
    ['3/5 of 40', '24'],
    ['2/3 of £45', '30'],
  ])('%s → %s', (s, expected) => expect(ans(s)).toBe(expected));
});

describe('routing', () => {
  it.each(['2/3 + 1/4', '3/5 of 40', 'simplify 18/24'])('%s → fractions', (s) => {
    const r = route(s, topics);
    expect(r.kind === 'match' && r.module.id).toBe('fractions');
  });
  it('leaves algebraic fractions to algebra', () => {
    const r = route('simplify (x² + 5x + 6)/(x + 2)', topics);
    expect(r.kind === 'match' && r.module.id).toBe('algebra');
  });
});

describe('checking', () => {
  const s = solveFractions('2 3/4 - 1 2/3');
  it.each([
    ['1 1/12', 'correct'],
    ['13/12', 'correct'],
    ['26/24', 'partial'],
    ['1.0833', 'partial'],
    ['1 1/6', 'incorrect'],
  ])('%s → %s', (a, status) => expect(checkFractions(a, s).status).toBe(status));
  it('accepts decimals when asked for one', () => expect(checkFractions('0.375', solveFractions('3/8 as a decimal')).status).toBe('correct'));
  it('accepts a simplified answer', () => expect(checkFractions('3/4', solveFractions('simplify 18/24')).status).toBe('correct'));
});
