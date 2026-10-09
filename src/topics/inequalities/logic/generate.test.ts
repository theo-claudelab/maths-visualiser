import { describe, expect, it } from 'vitest';
import { linearText, randomDouble, randomGraphical, randomLinear } from './generate';
import { solveInequality } from './solve';
import { parseHalfPlane, solveGraphical, autoViewport } from './graphical';

/** Deterministic pseudo-random numbers. */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

describe('generators', () => {
  it('formats linear expressions', () => {
    expect(linearText(3, -5)).toBe('3x - 5');
    expect(linearText(-1, 4)).toBe('-x + 4');
    expect(linearText(1, 0, 'n')).toBe('n');
    expect(linearText(0, 7)).toBe('7');
  });

  it('always produces solvable inequalities with integer boundaries', () => {
    const rng = seeded(42);
    for (let i = 0; i < 300; i++) {
      const q = randomLinear(rng);
      const s = solveInequality(q);
      expect(s.set.kind, q).toBe('interval');
      if (s.set.kind === 'interval') {
        const b = s.set.lower ?? s.set.upper;
        expect(b?.value.isInteger(), q).toBe(true);
      }
    }
  });

  it('produces non-empty double inequalities', () => {
    const rng = seeded(7);
    for (let i = 0; i < 300; i++) {
      const q = randomDouble(rng);
      const s = solveInequality(q);
      expect(s.kind, q).toBe('double');
      expect(s.set.kind, q).toBe('interval');
    }
  });

  it('produces bounded graphical regions with integer points', () => {
    const rng = seeded(3);
    for (let i = 0; i < 100; i++) {
      const qs = randomGraphical(rng);
      const hps = qs.map(parseHalfPlane);
      const sol = solveGraphical(hps, autoViewport(hps));
      expect(sol.bounded, qs.join(', ')).toBe(true);
      expect(sol.points.length, qs.join(', ')).toBeGreaterThan(0);
    }
  });
});
