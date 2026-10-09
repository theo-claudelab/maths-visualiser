import { describe, expect, it } from 'vitest';
import { checkSimultaneous, solveSimultaneous, splitSystem } from './simultaneous';

const sol = (s: string) => {
  const r = solveSimultaneous(s);
  return r.solution.kind === 'unique' ? [r.solution.x.toString(), r.solution.y.toString()] : r.solution.kind;
};

describe('simultaneous equations', () => {
  it('splits systems', () => {
    expect(splitSystem('2x + 3y = 13, x - y = 4')).toHaveLength(2);
    expect(splitSystem('2x + 3y = 13 and x - y = 4')).toHaveLength(2);
    expect(splitSystem('y > 1, x < 3')).toBeNull();
    expect(splitSystem('x + 2 = 5')).toBeNull();
  });

  it('solves by elimination, multiplying one equation', () => {
    const r = solveSimultaneous('2x + 3y = 13, x - y = 4');
    expect(sol('2x + 3y = 13, x - y = 4')).toEqual(['5', '1']);
    expect(r.method).toBe('elimination');
    const titles = r.steps.map((s) => s.title);
    expect(titles[0]).toMatch(/Multiply/);
    expect(titles.some((t) => /eliminate/.test(t))).toBe(true);
    expect(titles.some((t) => /^Substitute/.test(t))).toBe(true);
    expect(titles.at(-2)).toMatch(/Check/);
    expect(r.answer).toBe('x = 5, \\quad y = 1');
  });

  it('adds when signs differ and subtracts when they match', () => {
    expect(solveSimultaneous('3x + 2y = 16, 5x - 2y = 0').steps.some((s) => s.title === 'Add to eliminate $y$')).toBe(true);
    expect(solveSimultaneous('3x + 2y = 16, x + 2y = 8').steps.some((s) => s.title === 'Subtract to eliminate $y$')).toBe(true);
    expect(sol('3x + 2y = 16, 5x - 2y = 0')).toEqual(['2', '5']);
  });

  it('multiplies both equations when needed', () => {
    expect(sol('3x + 4y = 18, 2x + 3y = 13')).toEqual(['2', '3']);
    expect(solveSimultaneous('3x + 4y = 18, 2x + 3y = 13').steps[0].title).toMatch(/\(1\) by .* and \(2\) by/);
  });

  it('uses substitution when a letter is already on its own', () => {
    const r = solveSimultaneous('y = 2x + 1, 3x + y = 11');
    expect(r.method).toBe('substitution');
    expect(sol('y = 2x + 1, 3x + y = 11')).toEqual(['2', '5']);
    expect(r.steps[0].title).toMatch(/Substitute \$y = 2x \+ 1\$/);
  });

  it('rearranges messy equations and handles fractions and negatives', () => {
    expect(sol('2x = 13 - 3y, x - 4 = y')).toEqual(['5', '1']);
    expect(sol('x + y = 1, x - y = 2')).toEqual(['3/2', '-1/2']);
    expect(sol('-2a + b = 7, a + 3b = 0')).toEqual(['-3', '1']);
  });

  it('agrees with direct solving on many systems', () => {
    for (let a = -3; a <= 3; a++)
      for (let b = 1; b <= 3; b++)
        for (let d = 1; d <= 3; d++) {
          if (!a) continue;
          const q = `${a}x + ${b}y = 7, ${d}x - y = 2`;
          const r = solveSimultaneous(q);
          if (r.solution.kind !== 'unique') continue;
          const { x, y } = r.solution;
          expect(x.mul(a).add(y.mul(b)).toString(), q).toBe('7');
          expect(x.mul(d).sub(y).toString(), q).toBe('2');
        }
  });

  it('spots parallel and identical lines', () => {
    expect(sol('x + y = 3, 2x + 2y = 10')).toBe('none');
    expect(sol('x + y = 3, 2x + 2y = 6')).toBe('infinite');
  });

  it('rejects non-linear or wrong letter counts', () => {
    expect(() => solveSimultaneous('y = x^2, y = 2x')).toThrow(/linear/);
    expect(() => solveSimultaneous('x + y + z = 3, x = 1')).toThrow(/two letters/);
  });

  it('checks answers', () => {
    const r = solveSimultaneous('2x + 3y = 13, x - y = 4');
    expect(checkSimultaneous('x = 5, y = 1', r).status).toBe('correct');
    expect(checkSimultaneous('y=1 x=5', r).status).toBe('correct');
    expect(checkSimultaneous('x = 1, y = 5', r).message).toMatch(/swapped/);
    expect(checkSimultaneous('x = 5, y = 2', r).status).toBe('partial');
    expect(checkSimultaneous('5', r).status).toBe('invalid');
  });
});
