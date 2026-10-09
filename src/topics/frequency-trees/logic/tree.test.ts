import { describe, expect, it } from 'vitest';
import { keyOf, parseTreeQuestion } from './parse';
import { addBranch, addLevel, removeBranch, removeLevel, solveTree, sums, totalIds, treeNodes, valuesAfter } from './tree';
import type { TreeInput } from './tree';

const two = (values: Record<string, string>): TreeInput => ({ root: 'people', levels: [['male', 'female'], ['tea', 'coffee']], values });
const vals = (input: TreeInput) => Object.fromEntries(Object.entries(solveTree(input).values).map(([k, v]) => [k, v.toString()]));

describe('tree shape', () => {
  it('names every box by its path', () => {
    expect(treeNodes({ levels: [['a', 'b', 'c'], ['x', 'y']] })).toEqual(['root', '0', '1', '2', '0-0', '0-1', '1-0', '1-1', '2-0', '2-1']);
    expect(totalIds({ levels: [['a', 'b', 'c'], ['x', 'y']] })).toEqual(['t0', 't1']);
  });
  it('links totals to the matching leaves', () => {
    const rel = sums({ levels: [['a', 'b'], ['x', 'y', 'z']] });
    expect(rel).toContainEqual({ total: 't2', parts: ['0-2', '1-2'] });
    expect(rel).toContainEqual({ total: 'root', parts: ['t0', 't1', 't2'] });
  });
});

describe('solveTree', () => {
  it('fills every box from sums and differences', () => {
    const t = two({ root: '120', '0': '70', '0-0': '40', '1-1': '35' });
    const s = solveTree(t);
    expect(s.complete).toBe(true);
    expect(vals(t)).toMatchObject({ root: '120', '0': '70', '1': '50', '0-0': '40', '0-1': '30', '1-0': '15', '1-1': '35' });
    expect(s.steps.at(-1)?.tone).toBe('result');
    expect(s.info[0].uses.length).toBeGreaterThan(0);
  });

  it('works with fractions and percentages of a branch', () => {
    const t = two({ root: '80', '0': '3/8', '0-0': '50%', '1-0': '1/5' });
    expect(vals(t)).toMatchObject({ '0': '30', '1': '50', '0-0': '15', '0-1': '15', '1-0': '10', '1-1': '40' });
    expect(solveTree(t).steps[0].latex).toBe('\\frac{3}{8} \\times 80 = 30');
  });

  it('uses "in total" facts', () => {
    expect(vals(two({ root: '100', '0': '40', '0-0': '25', t0: '55' }))).toMatchObject({ '1-0': '30', '1-1': '30', '0-1': '15' });
  });

  it('works backwards from a share and its sibling', () => {
    const t = two({ '0': '3/5', '1': '24', '0-0': '10', '1-0': '4' });
    expect(vals(t)).toMatchObject({ root: '60', '0': '36' });
    expect(solveTree(t).complete).toBe(true);
  });

  it('handles three branches at a level', () => {
    const t: TreeInput = { root: 'students', levels: [['boys', 'girls'], ['walk', 'bus', 'car']], values: { root: '90', '0': '40', '0-0': '15', '0-1': '20', '1-0': '18', '1-2': '12', t1: '40' } };
    const s = solveTree(t);
    expect(s.complete).toBe(true);
    expect(vals(t)).toMatchObject({ '1': '50', '0-2': '5', '1-1': '20', t0: '33', t2: '17' });
    expect(s.steps.find((x) => x.latex === '40 - 15 - 20 = 5')).toBeTruthy();
  });

  it('works back to a total from several fraction branches', () => {
    const t: TreeInput = { root: 'people', levels: [['a', 'b', 'c']], values: { '0': '1/4', '1': '1/2', '2': '30' } };
    expect(vals(t)).toMatchObject({ root: '120', '0': '30', '1': '60' });
  });

  it('handles three levels', () => {
    const t: TreeInput = { root: 'people', levels: [['a', 'b'], ['x', 'y'], ['p', 'q']], values: { root: '40', '0': '25', '0-0': '10', '0-0-0': '4', '0-1-1': '6', '1-0': '5', '1-0-0': '2', '1-1-0': '3' } };
    const s = solveTree(t);
    expect(s.complete).toBe(true);
    expect(vals(t)).toMatchObject({ '1': '15', '0-1': '15', '0-0-1': '6', '0-1-0': '9', '1-1': '10', '1-0-1': '3', '1-1-1': '7' });
  });

  it('reports missing information and contradictions', () => {
    expect(solveTree(two({ root: '50' })).steps.at(-1)?.title).toBe('Not enough information');
    expect(solveTree(two({ root: '50', '0': '30', '1': '30' })).problems[0]).toMatch(/Check the numbers/);
    expect(solveTree(two({ root: '10', '0': '1/3' })).problems[0]).toMatch(/whole number/);
  });

  it('replays values step by step', () => {
    const s = solveTree(two({ root: '120', '0': '70', '0-0': '40', '1-1': '35' }));
    expect(valuesAfter(s, 0)['1']).toBeUndefined();
    expect(valuesAfter(s, s.steps.length)['1'].toString()).toBe('50');
  });
});

describe('changing the shape', () => {
  const t = two({ root: '120', '0': '70', '1-1': '35', t1: '50' });
  it('adds a branch everywhere at that level, keeping numbers', () => {
    const u = addBranch(t, 1);
    expect(u.levels[1]).toEqual(['tea', 'coffee', 'Z']);
    expect(u.values).toEqual(t.values);
    expect(treeNodes(u)).toContain('1-2');
  });
  it('removes a branch and shifts later ones down', () => {
    const u = removeBranch(addBranch(t, 1), 1, 0);
    expect(u.levels[1]).toEqual(['coffee', 'Z']);
    expect(u.values).toEqual({ root: '120', '0': '70', '1-0': '35', t0: '50' });
  });
  it('never goes below two branches', () => expect(removeBranch(t, 0, 0)).toBe(t));
  it('adds and removes levels', () => {
    const u = addLevel(t);
    expect(u.levels).toHaveLength(3);
    expect(u.values.t1).toBeUndefined();
    expect(removeLevel(removeLevel(u)).levels).toHaveLength(1);
    expect(removeLevel(removeLevel(u)).values).toEqual({ root: '120', '0': '70' });
  });
});

describe('parseTreeQuestion', () => {
  it('reads a typical Sparx question', () => {
    const t = parseTreeQuestion('120 people were asked if they like tea or coffee. 70 of the people were male. 40 of the males like tea. 35 of the females like coffee.')!;
    expect(t.root).toBe('people');
    expect(t.levels[0].map(keyOf)).toEqual(['male', 'female']);
    expect(t.levels[1].map(keyOf)).toEqual(['tea', 'coffee']);
    expect(t.values).toMatchObject({ root: '120', '0': '70', '0-0': '40', '1-1': '35' });
    expect(solveTree(t).complete).toBe(true);
  });

  it('reads "are" sentences and names the other branch', () => {
    const t = parseTreeQuestion('80 students. 35 are boys. 12 of the boys walk to school. 20 of the girls take the bus. 37 students walk to school in total.')!;
    expect(t.values).toMatchObject({ root: '80', '0': '35', '0-0': '12', '1-1': '20', t0: '37' });
    expect(keyOf(t.levels[0][1])).toBe('girl');
    expect(solveTree(t).complete).toBe(true);
  });

  it('reads three categories from a list', () => {
    const t = parseTreeQuestion('90 students travel to school by walk, bus or car. 40 are boys. 15 of the boys walk. 20 of the boys take the bus. 18 of the girls walk. 12 of the girls go by car. 40 students take the bus in total.')!;
    expect(t.levels[1]).toEqual(['walk', 'bus', 'car']);
    expect(solveTree(t).complete).toBe(true);
  });

  it('reads fractions', () => {
    const t = parseTreeQuestion('200 people went on holiday. 3/5 of them went abroad. 1/4 of the abroad went by plane. 30 of the others went by plane.')!;
    expect(t.values['0']).toBe('3/5');
    expect(t.values['0-0']).toBe('1/4');
  });

  it('returns null for things that are not trees', () => expect(parseTreeQuestion('3x - 5 < 10')).toBeNull());
});
