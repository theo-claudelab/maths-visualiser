import { describe, expect, it } from 'vitest';
import { checkTrig } from './check';
import { exactValue, fmt, readTrig, solveTrig } from './trig';

const ans = (s: string) => fmt(solveTrig(s).values[0]);

describe('reading', () => {
  it.each([
    ['sin 30', 'value'],
    ['cos(45°)', 'value'],
    ['sin x = 0.5', 'equation'],
    ['2cos θ = 1', 'equation'],
    ['opposite 5, hypotenuse 10, find the angle', 'right'],
    ['adj = 8, angle = 40°, opp = x', 'right'],
    ['a = 7, b = 8, C = 60, find c', 'triangle'],
    ['a = 5, b = 6, c = 7, find angle C', 'triangle'],
  ])('%s → %s', (s, kind) => expect(readTrig(s)?.kind).toBe(kind));
  it.each(['a = 5, b = 3', '3x - 5 = 10', 'y = 2x + 1', 'simplify ab + 2ab'])('leaves %s alone', (s) => expect(readTrig(s)).toBeNull());
});

describe('right-angled triangles', () => {
  it.each([
    ['opposite 5, hypotenuse 10, find the angle', '30'],
    ['adjacent 4, hypotenuse 8, find the angle', '60'],
    ['opposite 3, adjacent 4, find the angle', '36.9'],
    ['angle 30, hypotenuse 12, find the opposite', '6'],
    ['adjacent = 8, angle = 40, opposite = x', '6.7'],
    ['opposite = 7, angle = 35, hypotenuse = x', '12.2'],
    ['angle 50, hypotenuse 10, find adjacent', '6.4'],
    ['opposite 3, adjacent 4, find the hypotenuse', '5'],
    ['hypotenuse 13, adjacent 5, find opposite', '12'],
  ])('%s → %s', (s, expected) => expect(ans(s)).toBe(expected));

  it('picks the right ratio', () => {
    expect(solveTrig('adjacent = 8, angle = 40, opposite = x').steps.map((s) => s.title)).toContain('Choose $TOA$');
    expect(solveTrig('opposite 3, adjacent 4, find the hypotenuse').steps[1].title).toMatch(/Pythagorean/);
  });

  it('rejects impossible triangles', () => {
    expect(() => solveTrig('opposite 12, hypotenuse 10, find the angle')).toThrow(/longest/);
    expect(() => solveTrig('angle 95, hypotenuse 10, find opposite')).toThrow(/between 0° and 90°/);
  });
});

describe('any triangle', () => {
  it.each([
    ['a = 7, b = 8, C = 60, find c', '7.5'],
    ['a = 5, b = 6, c = 7, find C', '78.5'],
    ['A = 40, a = 10, B = 65, find b', '14.1'],
    ['A = 40, a = 10, B = 65, find c', '15.0'],
    ['a = 8, A = 50, b = 6, find B', '35.1'],
    ['a = 5, b = 6, C = 30, find the area', '7.5'],
    ['A = 30, B = 70, find C', '80'],
  ])('%s → %s', (s, expected) => expect(ans(s)).toBe(expected));
  it('rejects sides that cannot meet', () => expect(() => solveTrig('a = 1, b = 2, c = 10, find C')).toThrow(/can't make a triangle/));
});

describe('exact values and equations', () => {
  it.each([
    ['sin', 30, '\\frac{1}{2}'],
    ['cos', 60, '\\frac{1}{2}'],
    ['tan', 45, '1'],
    ['sin', 210, '-\\frac{1}{2}'],
    ['cos', 135, '-\\frac{\\sqrt{2}}{2}'],
    ['tan', 90, 'undefined'],
    ['sin', 37, null],
  ] as const)('%s %s', (fn, a, expected) => expect(exactValue(fn, a)).toBe(expected));

  it.each([
    ['sin x = 0.5', [30, 150]],
    ['cos x = -0.5', [120, 240]],
    ['tan x = 1', [45, 225]],
    ['tan x = -1', [135, 315]],
    ['sin x = -0.5', [210, 330]],
    ['2sin x = 1', [30, 150]],
    ['sin x = 1', [90]],
    ['sin x = 2', []],
  ] as const)('%s', (s, expected) => expect(solveTrig(s).values.map((v) => +v.toFixed(6))).toEqual(expected));
});

describe('checking', () => {
  it.each([
    ['opposite 5, hypotenuse 10, find the angle', '30', 'correct'],
    ['opposite 5, hypotenuse 10, find the angle', 'θ = 30°', 'correct'],
    ['adjacent = 8, angle = 40, opposite = x', '6.7', 'correct'],
    ['adjacent = 8, angle = 40, opposite = x', '6.71', 'correct'],
    ['adjacent = 8, angle = 40, opposite = x', '6.9', 'partial'],
    ['adjacent = 8, angle = 40, opposite = x', '9.5', 'incorrect'],
    ['sin x = 0.5', '30, 150', 'correct'],
    ['sin x = 0.5', 'x = 30', 'partial'],
    ['sin 60', '√3/2', 'correct'],
    ['sin 30', '1/2', 'correct'],
    ['sin 30', '0.5', 'correct'],
    ['tan 90', 'undefined', 'correct'],
  ])('%s: %s → %s', (q, a, status) => expect(checkTrig(a, solveTrig(q)).status).toBe(status));
});
