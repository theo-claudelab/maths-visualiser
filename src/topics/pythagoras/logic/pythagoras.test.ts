import { describe, expect, it } from 'vitest';
import { route } from '@/core/router';
import { topics } from '@/topics';
import { checkPythagoras, readPythagoras, solvePythagoras } from './pythagoras';

describe('reading', () => {
  it.each([
    ['pythagoras 3 and 4', 'side'],
    ["Pythagoras' theorem 6, 8", 'side'],
    ['a = 5, b = 7, find c', 'side'],
    ['a = 5, c = 13, b = ?', 'side'],
    ['hypotenuse 13, side 5', 'side'],
    ['shorter sides 6 and 8', 'side'],
    ['distance between (1, 2) and (7, 10)', 'distance'],
    ['is 5, 12, 13 a right-angled triangle?', 'check'],
  ])('%s → %s', (s, kind) => expect(readPythagoras(s)?.kind).toBe(kind));
  it.each(['opposite 3, adjacent 4, find the hypotenuse', '(1, 3) and (4, 9)', 'a + b = 7, a - b = 1', 'a = 7, b = 8, C = 60, find c', '3x - 5 = 10'])('leaves %s alone', (s) => expect(readPythagoras(s)).toBeNull());
});

describe('solving', () => {
  it.each([
    ['pythagoras 3 and 4', 'c = 5'],
    ['a = 5, b = 7, find c', 'c = \\sqrt{74} \\approx 8.6'],
    ['a = 5, b = 5, find c', 'c = 5\\sqrt{2} \\approx 7.1'],
    ['hypotenuse 13, side 5', 'b = 12'],
    ['a = 5, c = 13, b = ?', 'b = 12'],
    ['hypotenuse 10, side 7', 'b = \\sqrt{51} \\approx 7.1'],
    ['distance between (1, 2) and (7, 10)', 'd = 10'],
    ['distance between (-2, 1) and (3, -3)', 'd = \\sqrt{41} \\approx 6.4'],
    ['is 5, 12, 13 a right-angled triangle?', '\\text{Yes, it is a right triangle}'],
    ['is 5, 6, 8 right-angled', '\\text{No: } 61 \\neq 64'],
  ])('%s → %s', (s, answer) => expect(solvePythagoras(s).answer).toBe(answer));

  it('walks through the theorem', () => {
    expect(solvePythagoras('pythagoras 3 and 4').steps.map((s) => s.title)).toEqual([
      'Find the hypotenuse',
      "The Pythagorean theorem: $a^2 + b^2 = c^2$",
      'Put the numbers in and square them',
      'Square root',
      'Answer',
    ]);
  });

  it('rejects impossible triangles', () => {
    expect(() => solvePythagoras('hypotenuse 5, side 7')).toThrow(/longest/);
    expect(() => solvePythagoras('is 1, 2, 10 right-angled')).toThrow(/can't make a triangle/);
  });

  it.each([
    ['pythagoras 3 and 4', 'pythagoras'],
    ['distance between (1, 2) and (7, 10)', 'pythagoras'],
    ['opposite 3, adjacent 4, find the hypotenuse', 'trigonometry'],
    ['(1, 2) and (7, 10)', 'lines'],
  ])('routes %s to %s', (s, id) => {
    const r = route(s, topics);
    expect(r.kind === 'match' ? r.module.id : r.kind).toBe(id);
  });
});

describe('checking', () => {
  const s = solvePythagoras('a = 5, b = 7, find c');
  it.each([
    ['8.6', 'correct'],
    ['c = 8.60', 'correct'],
    ['√74', 'correct'],
    ['74', 'partial'],
    ['8.1', 'partial'],
    ['3', 'incorrect'],
  ])('%s → %s', (a, status) => expect(checkPythagoras(a, s).status).toBe(status));
  it('spots adding instead of subtracting', () => expect(checkPythagoras('13.9', solvePythagoras('hypotenuse 13, side 5')).message).toMatch(/subtract/));
  it('checks yes/no', () => {
    expect(checkPythagoras('yes', solvePythagoras('is 5, 12, 13 right-angled')).status).toBe('correct');
    expect(checkPythagoras('yes', solvePythagoras('is 5, 6, 8 right-angled')).status).toBe('incorrect');
  });
});
