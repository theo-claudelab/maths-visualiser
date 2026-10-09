import { describe, expect, it } from 'vitest';
import { route } from '@/core/router';
import { topics } from '@/topics';
import { checkStandardForm, readStandardForm, solveStandardForm } from './standardForm';

const ans = (s: string) => solveStandardForm(s).answer;

describe('reading', () => {
  it.each(['45000 in standard form', 'write 0.00032 in standard form', '3.2 × 10^4', '3.2 × 10⁻³ as an ordinary number', '3.2x10^4', '4e5', '(3 × 10^4) + (5 × 10^3)', '2.5 × 10^-3 × 4 × 10^7', '45,000 in standard form'])('claims %s', (s) =>
    expect(readStandardForm(s)).not.toBeNull(),
  );
  it.each(['45000', '2 + 3', '3x - 5 = 10', 'x^2 + 5x + 6 = 0', '15% of 80', 'simplify 3x × 4x'])('leaves %s alone', (s) => expect(readStandardForm(s)).toBeNull());
});

describe('converting', () => {
  it.each([
    ['45000 in standard form', '4.5 \\times 10^{4}'],
    ['45,000 in standard form', '4.5 \\times 10^{4}'],
    ['write 0.00032 in standard form', '3.2 \\times 10^{-4}'],
    ['7 in standard form', '7 \\times 10^{0}'],
    ['123456 in standard form', '1.23456 \\times 10^{5}'],
    ['3.2 × 10^4', '32\\,000'],
    ['3.2 × 10⁻³ as an ordinary number', '0.0032'],
    ['6.02e3', '6020'],
    ['45 × 10^3', '4.5 \\times 10^{4}'],
    ['0.6 × 10^5 in standard form', '6 \\times 10^{4}'],
  ])('%s → %s', (s, expected) => expect(ans(s)).toBe(expected));

  it('hops the point 4 places left for 45000', () => expect(solveStandardForm('45000 in standard form').hop).toMatchObject({ digits: '45000', from: 5, to: 1, power: 4 }));
  it('hops the point right for small numbers', () => expect(solveStandardForm('0.00032 in standard form').hop).toMatchObject({ digits: '000032', from: 1, to: 5, power: -4 }));
});

describe('calculating', () => {
  it.each([
    ['(3 × 10^4) × (2 × 10^3)', '6 \\times 10^{7}'],
    ['(6 × 10^5) × (4 × 10^3)', '2.4 \\times 10^{9}'],
    ['(8 × 10^6) ÷ (2 × 10^2)', '4 \\times 10^{4}'],
    ['(2 × 10^3) ÷ (8 × 10^5)', '2.5 \\times 10^{-3}'],
    ['(3 × 10^4) + (5 × 10^3)', '3.5 \\times 10^{4}'],
    ['(9 × 10^4) + (2 × 10^4)', '1.1 \\times 10^{5}'],
    ['(5 × 10^4) - (3 × 10^3)', '4.7 \\times 10^{4}'],
    ['(3 × 10^-2) + (4 × 10^-3)', '3.4 \\times 10^{-2}'],
    ['2.5x10^-3 x 4x10^7', '1 \\times 10^{5}'],
    ['(1 × 10^4) ÷ (3 × 10^2)', '3.33 \\times 10^{1}'],
  ])('%s → %s', (s, expected) => expect(ans(s)).toBe(expected));

  it('matches the powers before adding', () => expect(solveStandardForm('(3 × 10^4) + (5 × 10^3)').steps[0].title).toBe('Write both with $10^{4}$'));
  it('can give an ordinary number', () => expect(ans('(3 × 10^4) × (2 × 10^3) as an ordinary number')).toBe('60\\,000\\,000'));
  it('refuses to divide by zero', () => expect(() => solveStandardForm('(3 × 10^4) ÷ (0 × 10^2)')).toThrow(/divide by 0/));
});

describe('routing', () => {
  it.each(['45000 in standard form', '(6 × 10^5) × (4 × 10^3)', '3.2 × 10^4'])('%s → standard-form', (s) => {
    const r = route(s, topics);
    expect(r.kind === 'match' ? r.module.id : r.kind).toBe('standard-form');
  });
});

describe('checking', () => {
  const s = solveStandardForm('45000 in standard form');
  it.each([
    ['4.5 × 10^4', 'correct'],
    ['4.5x10^4', 'correct'],
    ['4.5 × 10⁴', 'correct'],
    ['45 × 10^3', 'partial'],
    ['45000', 'partial'],
    ['4.5 × 10^3', 'incorrect'],
    ['5.4 × 10^4', 'incorrect'],
  ])('%s → %s', (a, status) => expect(checkStandardForm(a, s).status).toBe(status));
  it('says when the power is off', () => expect(checkStandardForm('4.5 × 10^3', s).message).toMatch(/too small by 1/));
  it('accepts an ordinary-number answer', () => expect(checkStandardForm('32000', solveStandardForm('3.2 × 10^4')).status).toBe('correct'));
  it('accepts 3 s.f. for rounded answers', () => expect(checkStandardForm('3.33 × 10^1', solveStandardForm('(1 × 10^4) ÷ (3 × 10^2)')).status).toBe('correct'));
});

describe('words and more ways of writing it', () => {
  it.each([
    ['7 billion', '7 \\times 10^{9}'],
    ['3.2 million in standard form', '3.2 \\times 10^{6}'],
    ['forty-five thousand in standard form', '4.5 \\times 10^{4}'],
    ['two hundred and fifty thousand', '2.5 \\times 10^{5}'],
    ['three point two million', '3.2 \\times 10^{6}'],
    ['a million', '1 \\times 10^{6}'],
    ['5 millionths in standard form', '5 \\times 10^{-6}'],
    ['write 0.00032 in index form', '3.2 \\times 10^{-4}'],
    ['3.2 times 10 to the power of 4', '32\\,000'],
    ['4 × 10 to the power of minus 3', '0.004'],
    ['3.2 · 10^4', '32\\,000'],
    ['3.2 X 10^4', '32\\,000'],
    ['3.2 ✕ 10^+4', '32\\,000'],
    ['3.2 × 10**4', '32\\,000'],
    ['3.2E-3', '0.0032'],
    ['10^5', '100\\,000'],
    ['10⁻²', '0.01'],
    ['(3 × 10^4) times (2 × 10^3)', '6 \\times 10^{7}'],
    ['6 × 10^5 divided by 2 × 10^2', '3 \\times 10^{3}'],
    ['3 × 10^4 plus 5 × 10^3', '3.5 \\times 10^{4}'],
    ['subtract 3 × 10^3 from 5 × 10^4', '4.7 \\times 10^{4}'],
    ['multiply 2 × 10^3 by 4 × 10^5', '8 \\times 10^{8}'],
    ['the product of 2 × 10^3 and 3 × 10^2', '6 \\times 10^{5}'],
    ['the sum of 4 × 10^2 and 6 × 10^2', '1 \\times 10^{3}'],
    ['what is 7 billion times 3 million', '2.1 \\times 10^{16}'],
  ])('%s → %s', (s, expected) => expect(ans(s)).toBe(expected));

  it.each([
    ['(2 × 10^3) × (3 × 10^4) × (5 × 10^2)', '3 \\times 10^{10}'],
    ['(8 × 10^6) ÷ (2 × 10^2) ÷ (4 × 10^1)', '1 \\times 10^{3}'],
    ['(6 × 10^5) × (4 × 10^3) ÷ (3 × 10^2)', '8 \\times 10^{6}'],
    ['(3 × 10^4) + (5 × 10^3) + (2 × 10^2)', '3.52 \\times 10^{4}'],
    ['(5 × 10^4) - (3 × 10^3) + (1 × 10^3)', '4.8 \\times 10^{4}'],
  ])('three numbers: %s → %s', (s, expected) => expect(ans(s)).toBe(expected));

  it('explains mixing + with ×', () => expect(() => solveStandardForm('(3 × 10^4) + (5 × 10^3) × (2 × 10^2)')).toThrow(/one calculation at a time/));
  it('still leaves plain sums alone', () => expect(readStandardForm('two plus three')).toBeNull());
  it('accepts a word answer', () => expect(checkStandardForm('45 thousand', solveStandardForm('4.5 × 10^4')).status).toBe('correct'));
});
