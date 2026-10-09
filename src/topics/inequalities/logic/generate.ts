/** Random Sparx-style practice questions. `rng` is injectable so tests are deterministic. */
export type Rng = () => number;

const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = <T,>(rng: Rng, xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
const nonZero = (rng: Rng, lo: number, hi: number) => {
  let n = 0;
  while (n === 0) n = int(rng, lo, hi);
  return n;
};

const RELS = ['<', '>', '≤', '≥'] as const;

/** "3x - 5", "-x + 4", "2x" */
export function linearText(a: number, b: number, v = 'x'): string {
  const ax = a === 0 ? '' : a === 1 ? v : a === -1 ? `-${v}` : `${a}${v}`;
  if (b === 0) return ax || '0';
  if (!ax) return `${b}`;
  return `${ax} ${b < 0 ? '-' : '+'} ${Math.abs(b)}`;
}

export function randomLinear(rng: Rng = Math.random): string {
  const rel = pick(rng, RELS);
  const v = rng() < 0.85 ? 'x' : 'n';
  const sol = int(rng, -6, 8);
  switch (int(rng, 0, 4)) {
    case 0: {
      // ax + b rel c
      const a = int(rng, 2, 9);
      const b = nonZero(rng, -12, 12);
      return `${linearText(a, b, v)} ${rel} ${a * sol + b}`;
    }
    case 1: {
      // a(x + b) rel c
      const a = int(rng, 2, 6);
      const b = nonZero(rng, -6, 6);
      return `${a}(${linearText(1, b, v)}) ${rel} ${a * (sol + b)}`;
    }
    case 2: {
      // b - ax rel c  (sign flips)
      const a = int(rng, 2, 7);
      const b = int(rng, 1, 15);
      return `${b} - ${a}${v} ${rel} ${b - a * sol}`;
    }
    case 3: {
      // ax + b rel cx + d
      const c = int(rng, 1, 5);
      const a = c + nonZero(rng, -4, 4);
      const b = nonZero(rng, -10, 10);
      const d = (a - c) * sol + b;
      return `${linearText(a, b, v)} ${rel} ${linearText(c, d, v)}`;
    }
    default: {
      // (x + b)/a rel c
      const a = int(rng, 2, 5);
      const c = int(rng, -3, 6);
      const b = a * c - sol;
      return `(${linearText(1, b, v)})/${a} ${rel} ${c}`;
    }
  }
}

export function randomDouble(rng: Rng = Math.random): string {
  const v = rng() < 0.5 ? 'x' : 'n';
  const lo = int(rng, -5, 2);
  const hi = lo + int(rng, 2, 6);
  const a = pick(rng, [2, 3, 4, 5, -2, -3]);
  const b = nonZero(rng, -7, 7);
  const r1 = pick(rng, ['<', '≤'] as const);
  const r2 = pick(rng, ['<', '≤'] as const);
  const [p, q] = a > 0 ? [a * lo + b, a * hi + b] : [a * hi + b, a * lo + b];
  return `${p} ${r1} ${linearText(a, b, v)} ${r2} ${q}`;
}

export function randomNumberLine(rng: Rng = Math.random): { markers: { value: number; filled: boolean }[]; direction: 'left' | 'right' } {
  const a = int(rng, -5, 3);
  if (rng() < 0.4) return { markers: [{ value: a, filled: rng() < 0.5 }], direction: rng() < 0.5 ? 'left' : 'right' };
  return {
    markers: [
      { value: a, filled: rng() < 0.5 },
      { value: a + int(rng, 2, 6), filled: rng() < 0.5 },
    ],
    direction: 'right',
  };
}

/** Three inequalities that enclose a small region with some integer points. */
export function randomGraphical(rng: Rng = Math.random): string[] {
  const k = int(rng, -2, 1);
  const m = int(rng, -1, 1);
  const n = int(rng, 4, 7);
  const r = () => pick(rng, ['<', '≤'] as const);
  const g = () => pick(rng, ['>', '≥'] as const);
  switch (int(rng, 0, 2)) {
    case 0:
      return [`y ${g()} ${k}`, `x ${g()} ${m}`, `x + y ${r()} ${n}`];
    case 1:
      return [`y ${g()} ${k}`, `y ${r()} ${linearText(2, int(rng, 0, 3))}`, `x ${r()} ${int(rng, 2, 4)}`];
    default:
      return [`y ${r()} ${n - 1}`, `y ${g()} x`, `x ${g()} ${m}`];
  }
}
