import { describe, expect, it } from 'vitest';
import { route } from '@/core/router';
import { topics } from '@/topics';
import { checkAlgebraAnswer } from './check';
import { readRequest, solveAlgebra } from './algebra';

const solve = (s: string) => solveAlgebra(readRequest(s)!);

describe('negative powers of brackets and algebraic fractions', () => {
  it.each([
    ['simplify (x + 1)⁻¹', '\\frac{1}{x + 1}'],
    ['simplify (x + 1)⁻²', '\\frac{1}{\\left(x + 1\\right)^{2}}'],
    ['simplify 3(x - 2)⁻¹', '\\frac{3}{x - 2}'],
    ['simplify (x + 1)³ × (x + 1)⁻¹', '\\left(x + 1\\right)^{2}'],
    ['simplify (x² + 5x + 6)/(x + 2)', 'x + 3'],
    ['simplify (x² - 9)/(x² + 5x + 6)', '\\frac{x - 3}{x + 2}'],
    ['simplify (2x + 4)/(x + 2)', '2'],
    ['simplify (x² - 1)/(2x + 2)', '\\frac{x - 1}{2}'],
    ['simplify 1/(x + 1) + 1/(x - 1)', '\\frac{2x}{\\left(x - 1\\right)\\left(x + 1\\right)}'],
    ['simplify (x + 2)/(x + 3)', '\\frac{x + 2}{x + 3}'],
  ])('%s → %s', (s, answer) => expect(solve(s).answer).toBe(answer));

  it('shows the cancelling', () => {
    const titles = solve('simplify (x² + 5x + 6)/(x + 2)').steps.map((t) => t.title);
    expect(titles).toEqual(['Factorise the top and the bottom', 'Cancel the common factors', 'Answer']);
    expect(solve('simplify (x² + 5x + 6)/(x + 2)').steps[1].frames![0][0].tex).toContain('\\cancel{\\left(x + 2\\right)}');
  });

  it('explains negative powers', () => expect(solve('simplify (x + 1)⁻¹').steps[0].title).toBe('A negative power means one over'));

  it('is reached by typing just the expression', () => {
    const r = route('(x + 1)⁻¹', topics);
    expect(r.kind === 'match' && r.module.id).toBe('algebra');
    const q = route('(x² + 5x + 6)/(x + 2)', topics);
    expect(q.kind === 'match' && q.module.id).toBe('algebra');
  });

  it('checks answers', () => {
    const sol = solve('simplify (x² + 5x + 6)/(x + 2)');
    expect(checkAlgebraAnswer('x + 3', sol).status).toBe('correct');
    expect(checkAlgebraAnswer('(x² + 5x + 6)/(x + 2)', sol).status).toBe('partial');
    expect(checkAlgebraAnswer('x + 2', sol).status).toBe('incorrect');
    expect(checkAlgebraAnswer('1/(x+1)', solve('simplify (x + 1)⁻¹')).status).toBe('correct');
    expect(checkAlgebraAnswer('(x+1)^-1', solve('simplify (x + 1)⁻¹')).status).toBe('correct');
  });
});
