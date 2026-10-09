import { describe, expect, it } from 'vitest';
import { keyOf, parseTreeQuestion } from './parse';
import { solveTree, valuesAfter } from './tree';
import type { TreeInput } from './tree';

const labels = { root: 'people', b0: 'male', b1: 'female', c0: 'tea', c1: 'coffee' };
const vals = (input: TreeInput) => Object.fromEntries(Object.entries(solveTree(input).values).map(([k, v]) => [k, v!.toString()]));

describe('solveTree', () => {
  it('fills every box from sums and differences', () => {
    const t: TreeInput = { labels, values: { root: '120', b0: '70', b0c0: '40', b1c1: '35' } };
    const s = solveTree(t);
    expect(s.complete).toBe(true);
    expect(vals(t)).toMatchObject({ root: '120', b0: '70', b1: '50', b0c0: '40', b0c1: '30', b1c0: '15', b1c1: '35' });
    expect(s.steps.at(-1)?.tone).toBe('result');
    // each fill step highlights what it used
    expect(s.info[0].uses.length).toBeGreaterThan(0);
  });

  it('works with fractions and percentages of a branch', () => {
    const t: TreeInput = { labels, values: { root: '80', b0: '3/8', b0c0: '50%', b1c0: '1/5' } };
    expect(vals(t)).toMatchObject({ b0: '30', b1: '50', b0c0: '15', b0c1: '15', b1c0: '10', b1c1: '40' });
    expect(solveTree(t).steps[0].latex).toBe('\\frac{3}{8} \\times 80 = 30');
  });

  it('uses "in total" facts', () => {
    const t: TreeInput = { labels, values: { root: '100', b0: '40', b0c0: '25', t0: '55' } };
    expect(vals(t)).toMatchObject({ b1c0: '30', b1c1: '30', b0c1: '15' });
  });

  it('works backwards from a share and its sibling', () => {
    const t: TreeInput = { labels, values: { b0: '3/5', b1: '24', b0c0: '10', b1c0: '4' } };
    const s = solveTree(t);
    expect(vals(t)).toMatchObject({ root: '60', b0: '36' });
    expect(s.complete).toBe(true);
  });

  it('reports missing information and contradictions', () => {
    expect(solveTree({ labels, values: { root: '50' } }).steps.at(-1)?.title).toBe('Not enough information');
    const bad = solveTree({ labels, values: { root: '50', b0: '30', b1: '30' } });
    expect(bad.problems[0]).toMatch(/Check the numbers/);
    expect(solveTree({ labels, values: { root: '10', b0: '1/3' } }).problems[0]).toMatch(/whole number/);
  });

  it('replays values step by step', () => {
    const s = solveTree({ labels, values: { root: '120', b0: '70', b0c0: '40', b1c1: '35' } });
    expect(valuesAfter(s, 0).b1).toBeUndefined();
    expect(valuesAfter(s, s.steps.length).b1?.toString()).toBe('50');
  });
});

describe('parseTreeQuestion', () => {
  it('reads a typical Sparx question', () => {
    const t = parseTreeQuestion('120 people were asked if they like tea or coffee. 70 of the people were male. 40 of the males like tea. 35 of the females like coffee.')!;
    expect(t.labels.root).toBe('people');
    expect(keyOf(t.labels.b0)).toBe('male');
    expect(keyOf(t.labels.b1)).toBe('female');
    expect(keyOf(t.labels.c0)).toBe('tea');
    expect(keyOf(t.labels.c1)).toBe('coffee');
    expect(t.values).toMatchObject({ root: '120', b0: '70', b0c0: '40', b1c1: '35' });
    expect(solveTree(t).complete).toBe(true);
  });

  it('reads "are" sentences and names the other branch', () => {
    const t = parseTreeQuestion('80 students. 35 are boys. 12 of the boys walk to school. 20 of the girls take the bus. 37 students walk to school in total.')!;
    expect(t.values).toMatchObject({ root: '80', b0: '35', b0c0: '12', b1c1: '20', t0: '37' });
    expect(keyOf(t.labels.b1)).toBe('girl');
    expect(solveTree(t).complete).toBe(true);
  });

  it('reads fractions', () => {
    const t = parseTreeQuestion('200 people went on holiday. 3/5 of them went abroad. 1/4 of the abroad went by plane. 30 of the others went by plane.')!;
    expect(t.values.b0).toBe('3/5');
    expect(t.values.b0c0).toBe('1/4');
  });

  it('returns null for things that are not trees', () => {
    expect(parseTreeQuestion('3x - 5 < 10')).toBeNull();
  });
});
