import { describe, expect, it } from 'vitest';
import { route } from '@/core/router';
import { topics } from '@/topics';
import { checkFactors, indexForm, primeFactors, readFactors, solveFactors, treeOf } from './factors';

describe('reading', () => {
  it.each([
    ['prime factors of 360', 'primes'],
    ['write 360 as a product of prime factors', 'primes'],
    ['factor tree 84', 'primes'],
    ['HCF of 84 and 120', 'hcf'],
    ['highest common factor of 18, 24', 'hcf'],
    ['lowest common multiple of 4 and 6', 'lcm'],
    ['HCF and LCM of 24 and 36', 'both'],
    ['factors of 24', 'factors'],
    ['is 91 prime?', 'isPrime'],
    ['multiples of 7', 'multiples'],
  ])('%s → %s', (s, kind) => expect(readFactors(s)?.kind).toBe(kind));
  it.each(['factorise x^2 + 5x + 6', '3x - 5 = 10', '15% of 80', 'factorise 6x + 9'])('leaves %s alone', (s) => expect(readFactors(s)).toBeNull());
});

describe('prime factors', () => {
  it('splits off the smallest prime each time', () => {
    expect(primeFactors(360)).toEqual([2, 2, 2, 3, 3, 5]);
    expect(indexForm(primeFactors(360))).toBe('2^{3} \\times 3^{2} \\times 5');
    expect(treeOf(360).map((s) => `${s.n}=${s.p}×${s.q}`)).toEqual(['360=2×180', '180=2×90', '90=2×45', '45=3×15', '15=3×5']);
  });
  it.each([
    ['prime factors of 360', '360 = 2^{3} \\times 3^{2} \\times 5'],
    ['prime factors of 84', '84 = 2^{2} \\times 3 \\times 7'],
    ['prime factors of 97', '97 = 97'],
    ['prime factors of 1024', '1024 = 2^{10}'],
  ])('%s', (s, answer) => expect(solveFactors(s).answer).toBe(answer));
});

describe('HCF and LCM', () => {
  it.each([
    ['HCF of 84 and 120', 12, undefined],
    ['LCM of 12 and 18', undefined, 36],
    ['HCF and LCM of 24 and 36', 12, 72],
    ['HCF of 8 and 15', 1, undefined],
    ['LCM of 4, 6 and 10', undefined, 60],
    ['HCF of 12, 18 and 30', 6, undefined],
  ])('%s', (s, hcf, lcm) => expect(solveFactors(s).value).toEqual({ hcf, lcm }));

  it('builds the Venn diagram', () => expect(solveFactors('HCF and LCM of 24 and 36').venn).toMatchObject({ left: [2], middle: [2, 2, 3], right: [3] }));
});

describe('factors and primes', () => {
  it('lists factors in pairs', () => {
    const s = solveFactors('factors of 36');
    expect(s.pairs).toEqual([[1, 36], [2, 18], [3, 12], [4, 9], [6, 6]]);
    expect(s.value.list).toEqual([1, 2, 3, 4, 6, 9, 12, 18, 36]);
  });
  it.each([[91, false], [97, true], [1, false], [2, true]])('is %s prime? %s', (n, prime) => expect(solveFactors(`is ${n} prime`).value.prime).toBe(prime));
  it('lists multiples', () => expect(solveFactors('first 5 multiples of 7').value.list).toEqual([7, 14, 21, 28, 35]));
});

describe('routing', () => {
  it.each(['prime factors of 360', 'HCF of 84 and 120', 'is 91 prime?'])('%s', (s) => {
    const r = route(s, topics);
    expect(r.kind === 'match' && r.module.id).toBe('factors');
  });
  it('still sends algebra factorising to algebra', () => {
    const r = route('factorise 6x + 9', topics);
    expect(r.kind === 'match' && r.module.id).toBe('algebra');
  });
});

describe('checking', () => {
  const p = solveFactors('prime factors of 360');
  it.each([
    ['2^3 × 3^2 × 5', 'correct'],
    ['2³ × 3² × 5', 'correct'],
    ['2x2x2x3x3x5', 'correct'],
    ['8 × 9 × 5', 'partial'],
    ['2^3 × 3 × 5', 'incorrect'],
  ])('%s → %s', (a, status) => expect(checkFactors(a, p).status).toBe(status));
  it('checks HCF and LCM', () => {
    const s = solveFactors('HCF and LCM of 24 and 36');
    expect(checkFactors('HCF 12, LCM 72', s).status).toBe('correct');
    expect(checkFactors('12, 72', s).status).toBe('correct');
    expect(checkFactors('HCF 12, LCM 864', s).status).toBe('partial');
    expect(checkFactors('72', solveFactors('HCF of 24 and 36')).message).toMatch(/LCM/);
  });
  it('checks factor lists', () => {
    const s = solveFactors('factors of 12');
    expect(checkFactors('1, 2, 3, 4, 6, 12', s).status).toBe('correct');
    expect(checkFactors('1, 2, 3, 4, 6', s).status).toBe('partial');
    expect(checkFactors('1, 2, 5', s).status).toBe('incorrect');
  });
});
