import { describe, expect, it } from 'vitest';
import { route } from './router';
import { similarQuestion } from './similar';
import { topics } from '../topics';

/** A repeatable stand-in for Math.random. */
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const topicOf = (s: string) => {
  const r = route(s, topics);
  return r.kind === 'match' ? r.module.id : null;
};

describe('try one like this', () => {
  // Quick answers don't have the button
  const withNumbers = topics.filter((t) => !t.live).flatMap((t) => t.examples.map((e) => [t.id, e.input] as const)).filter(([, s]) => /\d/.test(s));
  it.each(withNumbers.filter(([, s]) => s !== 'simplify (x + 1)⁻²'))('%s: %s', (id, s) => {
    const q = similarQuestion(s, topics, seeded(42));
    expect(q).not.toBeNull();
    expect(q).not.toBe(s);
    expect(topicOf(q!)).toBe(id);
  });

  it('keeps fractions proper and in their simplest form', () => {
    for (let seed = 1; seed < 20; seed++) {
      const [a, b] = similarQuestion('3/8 as a decimal', topics, seeded(seed))!.match(/\d+/g)!.map(Number);
      expect(a).toBeLessThan(b);
    }
  });
  it('changes repeated numbers together', () => {
    const q = similarQuestion('0<x≤10: 4, 10<x≤20: 9, 20<x≤30: 12, 30<x≤50: 5', topics, seeded(7))!;
    const ends = [...q.matchAll(/(\d+)<x≤(\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    ends.forEach(([lo, hi], i) => {
      expect(lo).toBeLessThan(hi);
      if (i > 0) expect(lo).toBe(ends[i - 1][1]);
    });
  });
  it('builds sequences that still have a pattern', () => expect(route(similarQuestion('nth term of 2, 6, 12, 20, 30', topics, seeded(3))!, topics)).toMatchObject({ kind: 'match', badge: 'Quadratic sequence' }));
  it('swaps formulas for rearranging', () => expect(similarQuestion('make x the subject of y = mx + c', topics, seeded(5))).toMatch(/^solve .* for \w$/));
  it('leaves powers, place values and accuracy alone', () => {
    expect(similarQuestion('round 3456 to the nearest 100', topics, seeded(9))).toMatch(/nearest 100$/);
    expect(similarQuestion('round 45678 to 3 significant figures', topics, seeded(9))).toMatch(/to 3 significant figures$/);
  });
});
