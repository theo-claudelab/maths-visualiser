import { describe, expect, it } from 'vitest';
import { checkQuadraticAnswer, vertexOf } from './check';
import { isQuadraticInput, rootTex, solveQuadratic } from './solve';

describe('completing the square', () => {
  it.each([
    ['complete the square x² + 6x + 5', '\\left(x + 3\\right)^{2} - 4', '-3,-4'],
    ['complete the square x^2 - 4x', '\\left(x - 2\\right)^{2} - 4', '2,-4'],
    ['complete the square x^2 + 3x + 1', '\\left(x + \\frac{3}{2}\\right)^{2} - \\frac{5}{4}', '-3/2,-5/4'],
    ['complete the square 2x² - 8x + 3', '2\\left(x - 2\\right)^{2} - 5', '2,-5'],
    ['complete the square -x^2 + 4x + 1', '-\\left(x - 2\\right)^{2} + 5', '2,5'],
    ['write x^2 + 8x + 3 in the form (x + a)^2 + b', '\\left(x + 4\\right)^{2} - 13', '-4,-13'],
    ['turning point of y = x² - 2x - 8', '\\left(x - 1\\right)^{2} - 9', '1,-9'],
    ['x^2 + 10x + 25 complete the square', '\\left(x + 5\\right)^{2}', '-5,0'],
  ])('%s', (input, answer, vertex) => {
    expect(isQuadraticInput(input)).toBe(true);
    const s = solveQuadratic(input);
    expect(s.kind).toBe('square');
    expect(s.answer).toBe(answer);
    expect(vertexOf(s)!.join(',')).toBe(vertex);
  });

  it('shows the classic steps', () => {
    const s = solveQuadratic('complete the square x² + 6x + 5');
    expect(s.steps.map((t) => t.title)).toEqual([
      'Halve the coefficient of $x$',
      'Write $\\left(x + 3\\right)^{2}$, then take away $9$',
      'Tidy up the numbers',
      'Read off the turning point',
      'Answer',
    ]);
  });

  it.each([
    ['x² + 4x - 3 = 0 by completing the square', ['-2 - \\sqrt{7}', '-2 + \\sqrt{7}']],
    ['solve x^2 - 6x + 5 = 0 by completing the square', ['1', '5']],
    ['solve 2x^2 + 6x - 1 = 0 by completing the square', ['\\frac{-3 - \\sqrt{11}}{2}', '\\frac{-3 + \\sqrt{11}}{2}']],
    ['x^2 + 2x + 5 = 0 completing the square', []],
    ['x^2 = 4x + 1 by completing the square', ['2 - \\sqrt{5}', '2 + \\sqrt{5}']],
  ])('solves %s', (input, roots) => {
    const s = solveQuadratic(input);
    expect(s.kind).toBe('equation');
    expect(s.method).toBe('square');
    expect(s.roots.map(rootTex)).toEqual(roots);
    expect(s.steps.some((t) => t.title === 'Square root both sides' || t.title === 'A square can never be negative')).toBe(true);
  });

  it('still uses the usual method without the words', () => expect(solveQuadratic('x^2 + 4x - 3 = 0').method).toBeUndefined());

  it.each([
    ['(x + 3)^2 - 4', 'correct'],
    ['(x+3)²-4', 'correct'],
    ['x^2 + 6x + 5', 'partial'],
    ['(x + 3)^2 + 4', 'incorrect'],
    ['(-3, -4)', 'correct'],
    ['(3, -4)', 'incorrect'],
  ])('checks %s', (input, status) => expect(checkQuadraticAnswer(input, solveQuadratic('complete the square x² + 6x + 5')).status).toBe(status));

  it('checks solutions', () => expect(checkQuadraticAnswer('x = 0.65, x = -4.65', solveQuadratic('x² + 4x - 3 = 0 by completing the square')).status).toBe('correct'));
});
