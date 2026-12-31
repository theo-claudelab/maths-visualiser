import { describe, expect, it } from 'vitest';
import { readRequest, solveAlgebra } from './algebra';

const solve = (s: string) => {
  const r = readRequest(s);
  if (!r) throw new Error(`not recognised: ${s}`);
  return solveAlgebra(r);
};

describe('reading requests', () => {
  it('recognises each kind', () => {
    expect(readRequest('simplify 3a + 2b - a')?.kind).toBe('simplify');
    expect(readRequest('3a + 2b - a + 5b')?.kind).toBe('simplify');
    expect(readRequest('expand 3(2x - 5)')?.kind).toBe('expand');
    expect(readRequest('factorise 6x + 9')?.kind).toBe('factorise');
    expect(readRequest('factor 6x + 9')?.kind).toBe('factorise');
    expect(readRequest('3a + 2b when a = 4 and b = -1')?.kind).toBe('substitute');
    expect(readRequest('make x the subject of y = 3x + 2')?.kind).toBe('subject');
    expect(readRequest('rearrange v = u + at for t')?.kind).toBe('subject');
  });
  it('leaves other topics alone', () => {
    expect(readRequest('3x - 5 < 10')).toBeNull();
    expect(readRequest('frequency tree')).toBeNull();
    expect(readRequest('2x + 3y = 13, x - y = 4')).toBeNull();
  });
});

describe('simplify and expand', () => {
  it('collects like terms with several letters', () => {
    const s = solve('3a + 2b - a + 5b');
    expect(s.answer).toBe('2a + 7b');
    const [f1] = s.steps[0].frames!;
    expect(f1.map((t) => t.tex)).toEqual(['3a', '- a', '+ 2b', '+ 5b']);
    expect(f1.every((t) => t.tone === 'merge')).toBe(true);
  });
  it('orders powers and mixed letters', () => {
    expect(solve('2x^2 + 3xy - x^2 + y^2 - xy').answer).toBe('x^{2} + 2xy + y^{2}');
    expect(solve('4ab + 3ba').answer).toBe('7ab');
  });
  it('multiplies terms', () => {
    expect(solve('3a × 2b').answer).toBe('6ab');
    expect(solve('2x * 3x').answer).toBe('6x^{2}');
  });
  it('expands single and double brackets', () => {
    expect(solve('expand 3(2x - 5)').answer).toBe('6x - 15');
    expect(solve('4(a + 2b) - 3(a - b)').answer).toBe('a + 11b');
    expect(solve('expand (a + b)(a - b)').answer).toBe('a^{2} - b^{2}');
    expect(solve('x(3x - 2y)').answer).toBe('3x^{2} - 2xy');
  });
  it('says when there is nothing to do', () => {
    expect(solve('3a + 2b').steps[0].title).toBe('Already simplified');
  });
});

describe('factorise', () => {
  it('takes out the highest common factor', () => {
    expect(solve('factorise 6x + 9').answer).toBe('3\\left(2x + 3\\right)');
    expect(solve('factorise 4ab + 6a').answer).toBe('2a\\left(2b + 3\\right)');
    expect(solve('factorise 6x^2 - 9x').answer).toBe('3x\\left(2x - 3\\right)');
    expect(solve('factorise 10a^2b + 15ab^2').answer).toBe('5ab\\left(2a + 3b\\right)');
    expect(solve('factorise -4x - 8').answer).toBe('-4\\left(x + 2\\right)');
  });
  it('highlights the factor in each term', () => {
    const s = solve('factorise 6x + 9');
    expect(s.steps[0].title).toBe('The greatest common factor is $3$');
    expect(s.steps[0].frames![0][0].tex).toContain('\\htmlClass{text-accent}{3}');
  });
  it('spots no common factor', () => {
    expect(solve('factorise 3x + 5y').steps[0].title).toBe("There's no common factor");
  });
});

describe('substitution', () => {
  it('evaluates with negatives and powers', () => {
    expect(solve('3a + 2b when a = 4 and b = -1').answer).toBe('10');
    expect(solve('2x^2 - 3x when x = -2').answer).toBe('14');
    expect(solve('find the value of 5p - q^2 if p = 3, q = -4').answer).toBe('-1');
  });
  it('shows the substitution with brackets for negatives', () => {
    const s = solve('3a + 2b when a = 4 and b = -1');
    expect(s.steps[0].latex).toBe('3 \\times 4 + 2 \\times \\left(-1\\right)');
    expect(s.steps[1].latex).toBe('12 - 2');
  });
  it('handles formulas and decimals', () => {
    expect(solve('v = u + at when u = 3, a = 2, t = 5').answer).toBe('v = 13');
    expect(solve('a/2 + b when a = 3, b = 0.25').answer).toBe('1.75');
  });
  it('asks for missing values', () => {
    expect(() => solve('3a + 2b when a = 4')).toThrow(/value for b/);
  });
});

describe('change the subject', () => {
  it('linear', () => {
    expect(solve('make x the subject of y = 3x + 2').answer).toBe('x = \\frac{y - 2}{3}');
    expect(solve('rearrange v = u + at for t').answer).toBe('t = \\frac{v - u}{a}');
    expect(solve('make x the subject of y = 5 - 2x').answer).toBe('x = \\frac{5 - y}{2}');
    expect(solve('make c the subject of y = mx + c').answer).toBe('c = y - mx');
  });
  it('clears fractions first', () => {
    expect(solve('make x the subject of y = (x + 4)/3').answer).toBe('x = 3y - 4');
  });
  it('factorises when the subject appears twice', () => {
    const s = solve('make x the subject of ax + b = cx + d');
    expect(s.answer).toBe('x = \\frac{d - b}{a - c}');
    expect(s.steps.some((st) => st.title.startsWith('Factor'))).toBe(true);
  });
  it('square roots', () => {
    expect(solve('make r the subject of A = 4r^2').answer).toBe('r = \\pm\\sqrt{\\frac{A}{4}}');
  });
  it('rejects what it cannot do', () => {
    expect(() => solve('make x the subject of y = 3/x')).toThrow(/bottom/);
    expect(() => solve('make z the subject of y = 3x')).toThrow(/no z/);
  });
});

import { checkAlgebraAnswer } from './check';

describe('checking answers', () => {
  it('simplify', () => {
    const s = solve('3a + 2b - a + 5b');
    expect(checkAlgebraAnswer('2a + 7b', s).status).toBe('correct');
    expect(checkAlgebraAnswer('7b + 2a', s).status).toBe('correct');
    expect(checkAlgebraAnswer('3a - a + 7b', s).status).toBe('partial');
    expect(checkAlgebraAnswer('2a + 3b', s).status).toBe('incorrect');
  });
  it('factorise', () => {
    const s = solve('factorise 6x^2 - 9x');
    expect(checkAlgebraAnswer('3x(2x - 3)', s).status).toBe('correct');
    expect(checkAlgebraAnswer('3(2x^2 - 3x)', s).status).toBe('partial');
    expect(checkAlgebraAnswer('6x^2 - 9x', s).status).toBe('partial');
  });
  it('substitute', () => {
    const s = solve('2x^2 - 3x when x = -2');
    expect(checkAlgebraAnswer('14', s).status).toBe('correct');
    expect(checkAlgebraAnswer('2', s).status).toBe('incorrect');
  });
  it('change the subject accepts any equivalent form', () => {
    const s = solve('make x the subject of y = 3x + 2');
    expect(checkAlgebraAnswer('x = (y - 2)/3', s).status).toBe('correct');
    expect(checkAlgebraAnswer('y/3 - 2/3', s).status).toBe('correct');
    expect(checkAlgebraAnswer('x = (y + 2)/3', s).status).toBe('incorrect');
    expect(checkAlgebraAnswer('x = y - 2', s).status).toBe('incorrect');
  });
});

describe('index laws', () => {
  it.each([
    ['simplify x³ × x⁴', 'x^{7}'],
    ['simplify x⁵ ÷ x²', 'x^{3}'],
    ['simplify 12a³b² ÷ 4ab', '3a^{2}b'],
    ['simplify (x²)³', 'x^{6}'],
    ['simplify 2x × 3x⁴', '6x^{5}'],
    ['simplify x^10 ÷ x^4', 'x^{6}'],
  ])('%s → %s', (input, answer) => expect(solve(input).answer).toBe(answer));

  it.each([
    ['simplify x² ÷ x⁵', 'x^{-3}'],
    ['simplify x⁻² × x⁵', 'x^{3}'],
    ['simplify x³ × x⁻³', '1'],
    ['simplify 6a² ÷ 3a⁴', '2a^{-2}'],
    ['simplify (2x)⁻²', '\\frac{1}{4}x^{-2}'],
    ['simplify (x⁻²)³', 'x^{-6}'],
  ])('negative powers: %s → %s', (input, answer) => expect(solve(input).answer).toBe(answer));

  it('says what a negative power means', () => expect(solve('simplify x² ÷ x⁵').steps.at(-1)!.explanation).toMatch(/one over/));
  it('handles a negative power of a sum as a fraction', () => expect(solve('simplify (x + 1)⁻¹').answer).toBe('\\frac{1}{x + 1}'));
});
