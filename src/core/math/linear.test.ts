import { describe, expect, it } from 'vitest';
import { parseExpression } from './parser';
import { LinearExpr, expandTerms, termsToLatex, NonLinearError, evaluate, termsToNode } from './linear';
import { nodeToLatex } from './latex';
import { frac } from './fraction';

const terms = (s: string) => termsToLatex(expandTerms(parseExpression(s)));
const lin = (s: string) => LinearExpr.fromNode(parseExpression(s));

describe('expandTerms', () => {
  it('expands brackets without collecting', () => {
    expect(terms('2(x + 1) + 3x')).toBe('2x + 2 + 3x');
    expect(terms('-(x - 4)')).toBe('-x + 4');
    expect(terms('3 - 2(x - 5)')).toBe('3 - 2x + 10');
    expect(terms('(x + 3)/4')).toBe('\\frac{1}{4}x + \\frac{3}{4}');
  });

  it('rejects non-linear expressions', () => {
    expect(() => expandTerms(parseExpression('x^2'))).toThrow(NonLinearError);
    expect(() => expandTerms(parseExpression('x(x+1)'))).toThrow(NonLinearError);
    expect(() => expandTerms(parseExpression('3/x'))).toThrow(NonLinearError);
    expect(() => expandTerms(parseExpression('3/(2-2)'))).toThrow(/zero/);
  });

  it('allows constant powers', () => {
    expect(terms('2^3 x')).toBe('8x');
    expect(terms('x^1')).toBe('x');
  });
});

describe('LinearExpr', () => {
  it('collects like terms', () => {
    expect(lin('2(x + 1) + 3x - 7').toLatex()).toBe('5x - 5');
    expect(lin('x - x + 2').toLatex()).toBe('2');
    expect(lin('0').toLatex()).toBe('0');
    expect(lin('2x + 3y - 12').coef('y').toString()).toBe('3');
  });

  it('evaluates exactly', () => {
    expect(lin('x/3 + 1').evaluate({ x: frac(1) }).toString()).toBe('4/3');
    expect(evaluate(parseExpression('2(x+1)/3'), { x: frac(2) }).toString()).toBe('2');
  });

  it('converts terms back to nodes', () => {
    expect(nodeToLatex(termsToNode(lin('3x - 5').toTerms()))).toBe('3x - 5');
    expect(nodeToLatex(termsToNode(lin('-x + 1/2').toTerms()))).toBe('-x + \\frac{1}{2}');
  });
});
