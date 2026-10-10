import { describe, expect, it } from 'vitest';
import { checkRearrange, readRearrange, solveRearrange } from './rearrange';

describe('rearranging', () => {
  it.each([
    ['make x the subject of y = mx + c', String.raw`x = \frac{y - c}{m}`],
    ['rearrange v = u + at to make t the subject', String.raw`t = \frac{v - u}{a}`],
    ['make r the subject of V = πr²h', String.raw`r = \sqrt{\frac{V}{\pi h}}`],
    ['make r the subject of A = πr²', String.raw`r = \sqrt{\frac{A}{\pi}}`],
    ['make b the subject of a = (b + c)/2', 'b = 2a - c'],
    ['make h the subject of A = 1/2 bh', String.raw`h = \frac{2A}{b}`],
    ['make h the subject of A = ½(a + b)h', String.raw`h = \frac{2A}{a + b}`],
    ['make u the subject of v² = u² + 2as', String.raw`u = \sqrt{v^{2} - 2as}`],
    ['make l the subject of T = 2π√(l/g)', String.raw`l = g\left(\frac{T}{2\pi}\right)^{2}`],
    ['make r the subject of V = 4/3 πr³', String.raw`r = \sqrt[3]{\frac{3V}{4\pi}}`],
    ['make c the subject of a = b - c', 'c = b - a'],
    ['make x the subject of y = 5/x', String.raw`x = \frac{5}{y}`],
    ['make F the subject of C = 5(F - 32)/9', String.raw`F = \frac{9C}{5} + 32`],
    ['make y the subject of 3x + 2y = 12', String.raw`y = \frac{12 - 3x}{2}`],
    ['make x the subject of ax + b = cx + d', String.raw`x = \frac{d - b}{a - c}`],
    ['make x the subject of y = (x + 1)/(x - 2)', String.raw`x = \frac{2y + 1}{y - 1}`],
    ['make x the subject of 2(x + y) = 3x - 1', 'x = 2y + 1'],
  ])('%s', (s, answer) => expect(solveRearrange(s).answer).toBe(answer));

  it('builds the function machine in order', () => {
    const r = solveRearrange('make r the subject of V = πr²h');
    expect(r.ops.map((o) => o.forward)).toEqual(['(\\square)^{2}', '\\times \\pi', '\\times h']);
  });
  it('refuses quadratics in the subject', () => expect(() => solveRearrange('make x the subject of x² + 3x = y')).toThrow(/quadratic/));
  it.each(['2x + 3 = 11', 'y = 3x + 2', 'expand 3(x + 2)', 'make a the subject'])('leaves %s alone or asks for a formula', (s) => {
    try {
      expect(readRearrange(s)).toBeNull();
    } catch (e) {
      expect((e as Error).message).toMatch(/formula/);
    }
  });
});

describe('checking', () => {
  const r = solveRearrange('make r the subject of V = πr²h');
  it.each([
    ['r = √(V/(πh))', 'correct'],
    ['r = sqrt(V/(pi h))', 'correct'],
    ['√(V/(πh))', 'correct'],
    ['r = √(V/π)', 'incorrect'],
    ['r = V/(πh)', 'incorrect'],
  ])('%s → %s', (a, s) => expect(checkRearrange(a, r).status).toBe(s));
  it('accepts equivalent forms', () => expect(checkRearrange('x = (c - y)/(-m)', solveRearrange('make x the subject of y = mx + c')).status).toBe('correct'));
});
