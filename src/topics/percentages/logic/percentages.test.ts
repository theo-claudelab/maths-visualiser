import { describe, expect, it } from 'vitest';
import { checkPercent, readPercent, solvePercent } from './percentages';

const ans = (s: string) => solvePercent(s).answer;

describe('reading percentage questions', () => {
  it('recognises each kind', () => {
    expect(readPercent('increase 80 by 15%')?.kind).toBe('increase');
    expect(readPercent('Decrease £250 by 12%')?.kind).toBe('decrease');
    expect(readPercent('£40 increased by 5%')?.kind).toBe('increase');
    expect(readPercent('percentage change from 40 to 50')?.kind).toBe('change');
    expect(readPercent('after a 20% increase it costs £60')?.kind).toBe('reverse');
    expect(readPercent('£2000 at 3% compound interest for 5 years')?.kind).toBe('compound');
    expect(readPercent('£2000 at 3% simple interest for 5 years')?.kind).toBe('simple');
    expect(readPercent('a car worth £12000 depreciates by 15% per year for 3 years')?.kind).toBe('compound');
    expect(readPercent('15% of 80')?.kind).toBe('percentOf');
    expect(readPercent('30 as a percentage of 120')?.kind).toBe('asPercent');
  });
  it('ignores other things', () => {
    expect(readPercent('3x - 5 < 10')).toBeNull();
    expect(readPercent('40% of the boys walk')).toBeNull();
  });
});

describe('solving', () => {
  it('increase and decrease with multipliers', () => {
    expect(ans('increase 80 by 15%')).toBe('92');
    expect(ans('decrease £250 by 12%')).toBe('£220.00');
    const s = solvePercent('increase 80 by 15%');
    expect(s.steps[0].latex).toBe('115\\% = 1.15');
  });
  it('percentage of an amount', () => {
    expect(ans('15% of 80')).toBe('12');
    expect(ans('17.5% of £40')).toBe('£7.00');
  });
  it('percentage change divides by the original', () => {
    expect(ans('percentage change from 40 to 50')).toBe('25\\% \\text{ increase}');
    expect(ans('percentage change from 80 to 60')).toBe('25\\% \\text{ decrease}');
    expect(ans('percentage change from 30 to 40')).toBe('33.3\\% \\text{ increase}');
    expect(ans('30 as a percentage of 120')).toBe('25\\%');
  });
  it('reverse percentages divide by the multiplier and warn', () => {
    expect(ans('after a 20% increase it costs £60')).toBe('£50.00');
    expect(ans('after a 15% discount the price is £85')).toBe('£100.00');
    expect(solvePercent('after a 20% increase it costs £60').steps.some((s) => s.tone === 'warning')).toBe(true);
  });
  it('compound and simple interest, depreciation', () => {
    expect(ans('£2000 at 3% compound interest for 5 years')).toBe('£2318.55');
    expect(ans('£2000 at 3% simple interest for 5 years')).toBe('£2300.00');
    expect(ans('a car worth £12000 depreciates by 15% per year for 3 years')).toBe('£7369.50');
    expect(solvePercent('£2000 at 3% compound interest for 5 years').bars).toHaveLength(6);
  });
  it('rejects impossible requests', () => {
    expect(() => solvePercent('decrease 50 by 120%')).toThrow(/100%/);
  });
});

describe('checking', () => {
  it('accepts money, percentages and rounding', () => {
    expect(checkPercent('£2318.55', solvePercent('£2000 at 3% compound interest for 5 years')).status).toBe('correct');
    expect(checkPercent('2318.5', solvePercent('£2000 at 3% compound interest for 5 years')).status).toBe('partial');
    expect(checkPercent('25%', solvePercent('percentage change from 40 to 50')).status).toBe('correct');
    expect(checkPercent('33.3', solvePercent('percentage change from 30 to 40')).status).toBe('correct');
    expect(checkPercent('48', solvePercent('after a 20% increase it costs £60')).message).toMatch(/multiplier/);
  });
});
