import { describe, expect, it } from 'vitest';
import { checkSequence, readSequence, solveSequence } from './sequences';

describe('sequences', () => {
  it.each([
    ['nth term of 3, 7, 11, 15', String.raw`\text{nth term} = 4n - 1`, 'linear'],
    ['find the nth term of 20, 17, 14, 11', String.raw`\text{nth term} = 23 - 3n`, 'linear'],
    ['nth term of 5, 10, 15, 20', String.raw`\text{nth term} = 5n`, 'linear'],
    ['nth term of 2, 6, 12, 20, 30', String.raw`\text{nth term} = n^{2} + n`, 'quadratic'],
    ['nth term of 4, 7, 12, 19, 28', String.raw`\text{nth term} = n^{2} + 3`, 'quadratic'],
    ['nth term of 3, 9, 19, 33', String.raw`\text{nth term} = 2n^{2} + 1`, 'quadratic'],
    ['nth term of 0, 5, 12, 21', String.raw`\text{nth term} = n^{2} + 2n - 3`, 'quadratic'],
    ['nth term of 3, 6, 12, 24', String.raw`\text{nth term} = 3 \times 2^{n-1}`, 'geometric'],
    ['next two terms of 5, 8, 11', String.raw`14,\; 17`, 'linear'],
    ['next term of 3, 6, 12, 24', '48', 'geometric'],
    ['1, 1, 2, 3, 5, ...', String.raw`8,\; 13`, 'fibonacci'],
    ['20th term of 3, 7, 11, 15', String.raw`\text{20th term} = 79`, 'linear'],
    ['is 151 in the sequence 3, 7, 11, 15', String.raw`\text{Yes: } 151 \text{ is the 38th term}`, 'linear'],
    ['is 150 in the sequence 3, 7, 11, 15?', String.raw`\text{No: } 150 \text{ is not in the sequence}`, 'linear'],
    ['is 56 in the sequence 2, 6, 12, 20, 30', String.raw`\text{Yes: } 56 \text{ is the 7th term}`, 'quadratic'],
    ['first 5 terms of 4n - 1', String.raw`3,\; 7,\; 11,\; 15,\; 19`, 'rule'],
    ['first 5 terms of n² + 3', String.raw`4,\; 7,\; 12,\; 19,\; 28`, 'rule'],
    ['the nth term is 4n - 1. is 99 a term?', String.raw`\text{Yes: } 99 \text{ is the 25th term}`, 'rule'],
    ['10th term of n^2 + 1', String.raw`\text{10th term} = 101`, 'rule'],
  ])('%s', (s, answer, pattern) => {
    const r = solveSequence(s);
    expect(r.answer).toBe(answer);
    expect(r.pattern).toBe(pattern);
  });
  it('fails gracefully without a pattern', () => expect(() => solveSequence('nth term of 1, 2, 4, 7, 9')).toThrow(/pattern/));
  it.each(['3, 5, 2, 5, 7', 'mean of 3, 7, 11', '2x + 3 = 11', 'simplify √72', 'factors of 36'])('leaves %s alone', (s) => expect(readSequence(s)).toBeNull());
});

describe('checking', () => {
  const lin = solveSequence('nth term of 3, 7, 11, 15');
  it.each([
    ['4n - 1', 'correct'],
    ['4n-1', 'correct'],
    ['-1 + 4n', 'correct'],
    ['4n + 1', 'partial'],
    ['3n', 'incorrect'],
    ['???', 'invalid'],
  ])('%s → %s', (a, s) => expect(checkSequence(a, lin).status).toBe(s));
  it('checks quadratics', () => expect(checkSequence('n² + n', solveSequence('nth term of 2, 6, 12, 20, 30')).status).toBe('correct'));
  it('checks geometric', () => expect(checkSequence('3 × 2^(n-1)', solveSequence('nth term of 3, 6, 12, 24')).status).toBe('correct'));
  it('checks next terms', () => expect(checkSequence('14, 17', solveSequence('next two terms of 5, 8, 11')).status).toBe('correct'));
  it('checks yes / no', () => {
    const s = solveSequence('is 151 in the sequence 3, 7, 11, 15');
    expect(checkSequence('yes, the 38th term', s).status).toBe('correct');
    expect(checkSequence('yes 37th', s).status).toBe('partial');
    expect(checkSequence('no', s).status).toBe('incorrect');
  });
});
