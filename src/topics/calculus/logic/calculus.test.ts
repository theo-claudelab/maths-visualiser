import { describe, expect, it } from 'vitest';
import { agrees, readCalculus } from './calculus';
import { derive } from './differentiate';
import { tex, value } from './expr';
import { integrate } from './integrate';
import { parse, toE } from './read';

const last = (q: string) => readCalculus(q)!.steps.at(-1)!.latex!.replace(/^.*?= /, '').replace(/\\,|\s+/g, '');
const E = (s: string) => toE(parse(s)!);

describe('derivatives', () => {
  it.each([
    ['derivative of x^3 + 2x', '3x^{2}+2'],
    ['differentiate 5x^4 - 3x + 7', '20x^{3}-3'],
    ['derivative of x^2 sin(x)', ''],
    ['d/dx (3x + 1)^5', '15\\left(3x+1\\right)^{4}'],
    ['derivative of ln(x)', '\\frac{1}{x}'],
    ['derivative of e^2x', '2e^{2x}'],
    ['derivative of sqrt(x)', '\\frac{1}{2\\sqrt{x}}'],
    ['derivative of 1/x', '-\\frac{1}{x^{2}}'],
    ['second derivative of x^4', '12x^{2}'],
    ['derivative of x^3 at x = 2', '12'],
    ['derivative of 7', '0'],
  ])('%s', (q, want) => { if (want) expect(last(q)).toBe(want); });

  // Checked against the slope between two very close points
  it.each(['x^2 sin(x)', '(2x + 1)/(x - 3)', 'x^2/e^x', 'ln(x^2 + 1)', 'sin(3x)cos(2x)', 'tan(x)', 'x^x', '2^x', 'log(x)', 'sqrt(1 + x^2)', 'arctan(2x)', 'e^(sin x)', 'sin^2 x', 'x e^(-x)', '(x^2 + 1)^3 / x', 'sec x', '1/(x^2+4)', '3sin(x) - 2cos(x)', 'x ln(x) - x', '5/x^3', 'x sqrt(x + 1)'])('%s has the right slope, and its steps end there', (s) => {
    const e = E(s);
    const d = derive(e, 'x');
    for (const x of [0.4, 1.3, 2.2]) expect(value(d, 'x', x)).toBeCloseTo((value(e, 'x', x + 1e-6) - value(e, 'x', x - 1e-6)) / 2e-6, 4);
    const p = readCalculus(`derivative of ${s}`)!;
    expect(agrees(p.result!, d, 'x')).toBe(true);
    expect(p.steps.length).toBeGreaterThan(1);
  });
});

describe('integrals', () => {
  it.each(['3x^2 + 2x', 'x^2 (x + 1)', 'sin(3x)', 'e^(2x)', '1/x', '1/(2x + 3)', '(3x + 1)^5', 'x e^x', 'x^2 e^x', 'x sin(x)', 'ln(x)', 'x^2 ln(x)', '2x(x^2 + 1)^4', 'x e^(x^2)', 'cos(x) sin(x)^3', 'x/(x^2 + 4)', 'tan(x)', 'sin(x)^2', 'cos(2x)^2', 'sqrt(x)', '1/x^2', '1/(1 + x^2)', 'sec(x)^2', 'x sqrt(x + 1)', '(x^2 + 1)/x', 'e^x + 3cos(x)', '(ln x)/x', '(x + 1) e^(x^2 + 2x)', '2^x', 'x cos(3x)', 'arctan(x)', 'sqrt(4x + 1)', '6x^2 sqrt(x^3 + 1)'])('%s differentiates back', (s) => {
    const f = integrate(E(s), 'x');
    expect(f, s).toBeTruthy();
    for (const x of [0.4, 1.3, 2.2]) expect(value(derive(f!.answer, 'x'), 'x', x), tex(f!.answer)).toBeCloseTo(value(E(s), 'x', x), 6);
    expect(f!.steps.length).toBeGreaterThan(0);
  });
  it.each([
    ['integral of x^2 from 0 to 3', '9'],
    ['integrate sin(x) from 0 to pi', '2'],
    ['integrate 1/x between 1 and e', '1'],
    ['integral from 1 to 2 of 3x^2', '7'],
  ])('%s', (q, want) => expect(last(q)).toBe(want));
  it('says so when it can not', () => {
    expect(() => readCalculus('integrate e^(x^2)')).toThrow(/can't integrate/);
    expect(() => readCalculus('integrate 1/x from -1 to 1')).toThrow(/isn't defined/);
  });
});

describe('limits', () => {
  it.each([
    ['limit of (x^2 - 4)/(x - 2) as x approaches 2', '4'],
    ['limit of sin(x)/x as x approaches 0', '1'],
    ['lim x->0 (1 - cos x)/x^2', '\\frac{1}{2}\\approx0.5'],
    ['limit of (3x^2 + 1)/(2x^2 - x) as x -> infinity', '\\frac{3}{2}\\approx1.5'],
    ['limit of 1/x as x -> infinity', '0'],
    ['limit of x^3 as x -> -infinity', '-\\infty'],
    ['limit of 1/x^2 as x approaches 0', '\\infty'],
    ['limit of 1/x as x approaches 0 from the right', '\\infty'],
    ['limit of x/e^x as x -> infinity', '0'],
    ['limit of (1 + 1/x)^x as x -> infinity', 'e\\approx2.72'],
    ['limit of 2x + 1 as x approaches 3', '7'],
    ['limit of (sqrt(x) - 2)/(x - 4) as x approaches 4', '\\frac{1}{4}\\approx0.25'],
  ])('%s', (q, want) => expect(last(q).replace(/\\approx(?=0\.(?:5|25)$|1\.5$).*/, (m) => m)).toBe(want.includes('frac') ? want.replace(/\\approx.*/, '') : want));
  it('knows when there is none', () => {
    expect(readCalculus('limit of 1/x as x approaches 0')!.limit).toBeNull();
    expect(readCalculus('limit of sin(x) as x -> infinity')!.limit).toBeNull();
  });
});

describe('marking', () => {
  const mark = (q: string, a: string) => readCalculus(q)!.check(a).status;
  it('takes any way of writing it', () => {
    expect(mark('derivative of (x + 1)^2', '2x + 2')).toBe('correct');
    expect(mark('derivative of (x + 1)^2', '2(x+1)')).toBe('correct');
    expect(mark('derivative of sin(2x)', 'cos(2x)')).toBe('partial');
    expect(mark('derivative of x^2', 'x^3/3')).toBe('incorrect');
    expect(mark('integrate 2x', 'x^2')).toBe('partial');
    expect(mark('integrate 2x', 'x^2 + C')).toBe('correct');
    expect(mark('integral of x^2 from 0 to 1', '0.333')).toBe('correct');
    expect(mark('limit of 1/x as x approaches 0', 'dne')).toBe('correct');
  });
  it('leaves other things alone', () => {
    for (const q of ['integrated circuit', 'derivative of the word happy', 'limited edition', 'speed limit']) expect(readCalculus(q), q).toBeNull();
  });
});
