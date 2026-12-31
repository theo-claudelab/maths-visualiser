import { describe, expect, it } from 'vitest';
import { readLogs, similarLogs } from './logs';

const last = (q: string) => readLogs(q)!.steps.at(-1)!.latex!.replace(/\s+/g, ' ');
describe('logs', () => {
  it.each([
    ['log2 8', '= 3'],
    ['log base 3 of 81', '= 4'],
    ['log_4 8', '\\frac{3}{2}'],
    ['log5(0.2)', '= -1'],
    ['log base 2 of 10', '\\approx 3.32'],
    ['2^x = 32', 'x = 5'],
    ['3^x = 20', '\\approx 2.73'],
    ['5(2^x) - 3 = 37', 'x = 3'],
    ['e^(2x) = 7', '\\approx 0.973'],
    ['2^(x+1) = 8^x', 'x = \\frac{1}{2}'],
    ['4^x = 8^(x-1)', 'x = 3'],
    ['2^x = 3^(x-1)', '\\approx 2.71'],
    ['e^(2x) - 5e^x + 6 = 0', 'x = \\ln 3'],
    ['2^x = -4', 'No solutions'],
    ['log2(x) = 5', 'x = 32'],
    ['ln x = 3', 'x = e^{3}'],
    ['log(x) + log(x - 3) = 1', 'x = 5'],
    ['log2(x + 1) = log2(2x - 5)', 'x = 6'],
    ['2log(x) = 4', 'x = 100'],
    ['ln(x) + 2 = 5', 'x = e^{3}'],
    ['log3(x) - log3(x - 2) = 2', 'x = \\frac{9}{4}'],
    ['expand log(x^2 y / z)', '2\\log x + \\log y - \\log z'],
    ['condense 2log(x) + log(y)', 'x^{2} y'],
    ['2^(x^2) = 16', 'x = 2'],
  ])('%s', (q, want) => expect(last(q)).toContain(want));
  it('throws out answers that need the log of a negative', () => expect(last('log(x) + log(x - 3) = 1')).not.toContain('-2'));
  it('marks answers', () => {
    const mark = (q: string, a: string) => readLogs(q)!.check(a).status;
    expect(mark('3^x = 20', '2.73')).toBe('correct');
    expect(mark('3^x = 20', 'x = ln(20)/ln(3)')).toBe('correct');
    expect(mark('log(x) + log(x - 3) = 1', '5, -2')).toBe('partial');
    expect(mark('log2 8', '4')).toBe('incorrect');
    expect(mark('expand log(x^2 y)', '2log(x) + log(y)')).toBe('correct');
    expect(mark('expand log(x^2 y)', 'log(x^2) + log(y)')).toBe('partial');
    expect(mark('condense 2log(x) + log(y)', 'log(x^2 y)')).toBe('correct');
    expect(mark('2^x = -4', 'no solution')).toBe('correct');
  });
  it('leaves other things alone', () => {
    for (const q of ['log 1000', 'ln 5', '2^10', 'x^2 = 9', 'log cabin', '2^x > 5', 'y = 2^x', 'log', 'e^2']) {
      let got: unknown = null;
      try { got = readLogs(q); } catch { got = 'error'; }
      expect(got, q).toBeNull();
    }
  });
  it('makes new ones that work', () => {
    let k = 1;
    const rand = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (const q of ['log2 8', '2^x = 32', 'ln x = 3', 'expand log(x^2 y)', 'condense 2log(x) + log(y)']) for (let i = 0; i < 40; i++) { const s = similarLogs(readLogs(q)!, q, rand); expect(readLogs(s), s).toBeTruthy(); expect(last(s), s).not.toMatch(/No sol|NaN/); }
  });
});
