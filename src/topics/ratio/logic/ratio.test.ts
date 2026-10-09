import { describe, expect, it } from 'vitest';
import { checkRatio, readRatio, solveRatio } from './ratio';

const ans = (s: string) => solveRatio(s).answer;

describe('reading', () => {
  it.each([
    ['share £60 in the ratio 2:3', 'share'],
    ['divide £60 in the ratio 2 : 3 : 5', 'share'],
    ['simplify 12:18', 'simplify'],
    ['12:18', 'simplify'],
    ['write 4:10 in the form 1:n', 'oneToN'],
    ['ratio 2:3 as a fraction', 'fraction'],
    ['the ratio of boys to girls is 3:5. there are 24 boys. how many girls?', 'fromPart'],
    ['ratio 3:5, the larger share is £40', 'fromPart'],
    ['Amy and Ben share money in the ratio 2:7. Ben gets £35 more than Amy', 'difference'],
    ['3 pens cost £4.20, how much do 7 cost?', 'proportion'],
    ['4 workers take 6 days to build a wall. how long would 3 workers take?', 'inverse'],
  ])('%s → %s', (s, kind) => expect(readRatio(s)?.kind).toBe(kind));
  it.each(['3x - 5 = 10', '15% of 80', '2/3 + 1/4', 'y = 2x + 1', '45000 in standard form'])('leaves %s alone', (s) => expect(readRatio(s)).toBeNull());
});

describe('sharing', () => {
  it.each([
    ['share £60 in the ratio 2:3', '\\text{first} = \\pounds24,\\; \\text{second} = \\pounds36'],
    ['share £60 between Amy and Ben in the ratio 2:3', '\\text{Amy} = \\pounds24,\\; \\text{Ben} = \\pounds36'],
    ['divide £60 in the ratio 2 : 3 : 5', '\\text{first} = \\pounds12,\\; \\text{second} = \\pounds18,\\; \\text{third} = \\pounds30'],
    ['share 45 sweets in the ratio 4:5', '\\text{first} = 20,\\; \\text{second} = 25'],
    ['share £100 in the ratio 1:2', '\\text{first} = \\pounds33.33,\\; \\text{second} = \\pounds66.67'],
  ])('%s', (s, expected) => expect(ans(s)).toBe(expected));
});

describe('one share or the difference known', () => {
  it.each([
    ['the ratio of boys to girls is 3:5. there are 24 boys. how many girls?', '\\text{girls} = 40,\\; \\text{total} = 64'],
    ['red and blue are in the ratio 3:5. there are 24 blue. how many red?', '\\text{red} = 14.4,\\; \\text{total} = 38.4'],
    ['ratio 3:5, the larger share is £40', '\\text{first} = \\pounds24,\\; \\text{total} = \\pounds64'],
    ['Amy and Ben share money in the ratio 2:7. Ben gets £35 more than Amy', '\\text{Amy} = \\pounds14,\\; \\text{Ben} = \\pounds49'],
  ])('%s', (s, expected) => expect(ans(s)).toBe(expected));
});

describe('simplifying and rewriting', () => {
  it.each([
    ['simplify 12:18', '2 : 3'],
    ['simplify 15:25:40', '3 : 5 : 8'],
    ['2.5:4 in its simplest form', '5 : 8'],
    ['simplify 7:9', '7 : 9'],
    ['write 4:10 in the form 1:n', '1 : 2.5'],
    ['ratio 2:3 as a fraction', '\\text{first} = \\frac{2}{5},\\; \\text{second} = \\frac{3}{5}'],
  ])('%s', (s, expected) => expect(ans(s)).toBe(expected));
});

describe('proportion', () => {
  it.each([
    ['3 pens cost £4.20, how much do 7 cost?', '\\pounds9.80'],
    ['a recipe for 4 people uses 200 g of flour. how much for 6 people?', '300 g'],
    ['5 apples weigh 800 g. how much do 8 apples weigh?', '1280 g'],
    ['4 workers take 6 days to build a wall. how long would 3 workers take?', '8 \\text{ days}'],
  ])('%s', (s, expected) => expect(ans(s)).toBe(expected));
});

describe('checking', () => {
  it('checks shares', () => {
    const s = solveRatio('share £60 between Amy and Ben in the ratio 2:3');
    expect(checkRatio('£24 and £36', s).status).toBe('correct');
    expect(checkRatio('Amy 24, Ben 36', s).status).toBe('correct');
    expect(checkRatio('24', s).status).toBe('partial');
    expect(checkRatio('12', s).message).toMatch(/one part/);
    expect(checkRatio('30, 30', s).status).toBe('incorrect');
  });
  it('checks ratios', () => {
    const s = solveRatio('simplify 12:18');
    expect(checkRatio('2:3', s).status).toBe('correct');
    expect(checkRatio('4:6', s).status).toBe('partial');
    expect(checkRatio('3:2', s).status).toBe('incorrect');
  });
  it('checks proportion', () => expect(checkRatio('£9.80', solveRatio('3 pens cost £4.20, how much do 7 cost?')).status).toBe('correct'));
});

describe('names from a colon', () => {
  it('reads red : blue = 2 : 3', () => expect(ans('red : blue = 2 : 3, share 40 sweets')).toBe(String.raw`\text{red} = 16,\; \text{blue} = 24`));
  it('leaves class intervals alone', () => expect(readRatio('0<x≤10: 4, 10<x≤20: 9')).toBeNull());
});
