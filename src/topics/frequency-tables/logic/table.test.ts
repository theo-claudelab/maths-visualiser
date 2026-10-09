import { describe, expect, it } from 'vitest';
import { readFrequency, solveFrequency } from './table';
import type { GroupedSolution, UngroupedSolution } from './table';

describe('reading frequency tables', () => {
  it('reads each format', () => {
    expect(readFrequency('x: 1, 2, 3, 4 f: 5, 8, 4, 3')).toEqual({
      kind: 'ungrouped',
      rows: [{ x: '1', f: '5' }, { x: '2', f: '8' }, { x: '3', f: '4' }, { x: '4', f: '3' }],
    });
    expect(readFrequency('1:5, 2:8, 3:4')?.kind).toBe('ungrouped');
    expect(readFrequency('0 < x ≤ 10: 4, 10 < x ≤ 20: 9')).toEqual({ kind: 'grouped', rows: [{ lo: '0', hi: '10', f: '4' }, { lo: '10', hi: '20', f: '9' }] });
    expect(readFrequency('0-10: 4, 10-20: 9, 20-30: 2')?.kind).toBe('grouped');
    expect(readFrequency('frequency table')?.kind).toBe('ungrouped');
    expect(readFrequency('grouped frequency table')?.kind).toBe('grouped');
  });
  it('builds a table from raw data', () => {
    expect(readFrequency('3, 5, 2, 5, 7, 3, 5')).toEqual({
      kind: 'ungrouped',
      rows: [{ x: '2', f: '1' }, { x: '3', f: '2' }, { x: '5', f: '3' }, { x: '7', f: '1' }],
    });
    expect(readFrequency('data: 4, 4, 1')?.rows).toHaveLength(2);
  });
  it('ignores other inputs', () => {
    expect(readFrequency('3x - 5 < 10')).toBeNull();
    expect(readFrequency('2, 3')).toBeNull();
    expect(readFrequency('red 0.2, blue 0.3')).toBeNull();
  });
  it('explains mismatched lists', () => {
    expect(() => readFrequency('x: 1, 2, 3 f: 5, 8')).toThrow(/3 values but 2/);
  });
});

describe('ungrouped', () => {
  const s = solveFrequency(readFrequency('x: 0, 1, 2, 3, 4 f: 3, 7, 5, 4, 1')!) as UngroupedSolution;
  it('computes mean, median, mode and range exactly', () => {
    expect(s.n).toBe(20);
    expect(s.sumFx.toString()).toBe('33');
    expect(s.mean.toString()).toBe('33/20');
    expect(s.modes.map(String)).toEqual(['1']);
    expect(s.median.toString()).toBe('3/2');
    expect(s.range.toString()).toBe('4');
    expect(s.rows.map((r) => r.cf)).toEqual([3, 10, 15, 19, 20]);
  });
  it('steps and views line up', () => {
    expect(s.steps).toHaveLength(s.views.length);
    expect(s.views[0].columns).toContain('fx');
  });
  it('odd totals pick the middle value', () => {
    const t = solveFrequency(readFrequency('x: 1, 2, 3 f: 2, 2, 3')!) as UngroupedSolution;
    expect(t.median.toString()).toBe('2');
    expect(t.mean.toString()).toBe('15/7');
  });
  it('checks answers and spots "mode = frequency"', () => {
    const mode = s.answers.find((a) => a.label === 'Mode')!;
    expect(mode.check('1').status).toBe('correct');
    expect(mode.check('7').message).toMatch(/frequency/);
    expect(s.answers[0].check('1.65').status).toBe('correct');
  });
});

describe('grouped', () => {
  const s = solveFrequency(readFrequency('0<x≤10: 4, 10<x≤20: 9, 20<x≤30: 12, 30<x≤50: 5')!) as GroupedSolution;
  it('midpoints, estimated mean and classes', () => {
    expect(s.rows.map((r) => r.mid.toString())).toEqual(['5', '15', '25', '40']);
    expect(s.sumFmid.toString()).toBe('655');
    expect(s.mean.toString()).toBe('131/6');
    expect(s.modal).toEqual([2]);
    expect(s.medianClass).toBe(2);
    expect(s.equalWidths).toBe(false);
    expect(s.rows[3].fd.toString()).toBe('1/4');
  });
  it('checks class answers', () => {
    expect(s.answers[1].check('20 < x ≤ 30').status).toBe('correct');
    expect(s.answers[1].check('20-30').status).toBe('correct');
    expect(s.answers[1].check('10-20').status).toBe('incorrect');
    expect(s.answers[0].check('21.83').status).toBe('correct');
  });
  it('rejects bad classes', () => {
    expect(() => solveFrequency({ kind: 'grouped', rows: [{ lo: '10', hi: '5', f: '2' }, { lo: '0', hi: '1', f: '1' }] })).toThrow(/bigger/);
  });
});
