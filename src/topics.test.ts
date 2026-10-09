import { describe, expect, it } from 'vitest';
import { route } from './core/router';
import { topics } from './topics';

/** Every example must be recognised by the topic that offers it: this catches topics stealing each other's inputs. */
describe('routing', () => {
  for (const t of topics) {
    for (const ex of t.examples) {
      it(`${t.id}: ${ex.input}`, () => {
        const r = route(ex.input, topics);
        expect(r.kind === 'match' ? r.module.id : r.kind === 'error' ? `error: ${r.message}` : r.kind).toBe(t.id);
      });
    }
  }

  it.each([
    ['3x - 5 = 10', 'linear'],
    ['expand 3(x + 2)', 'algebra'],
    ['factorise 6x + 9', 'algebra'],
    ['factorise x^2 + 5x + 6', 'quadratics'],
    ['(x + 3)(x - 2)', 'quadratics'],
    ['y > 2x + 1, x < 3', 'graph'],
    ['2x + y = 7, x - y = 2', 'simultaneous'],
    ['15% of 80', 'percentages'],
    ['40 people. 25 are boys. 10 of the boys walk. 5 of the girls walk.', 'frequency-trees'],
    ['two dice, sum of 8', 'probability'],
    ['red 0.5, blue x', 'probability'],
    ['1, 2, 2, 3, 3, 3, 4', 'frequency-tables'],
    ['y = 3x - 2', 'lines'],
    ['2x + 3y = 12', 'lines'],
    ['line through (1, 2) and (3, 8)', 'lines'],
    ['table of values for y = 2x + 1', 'lines'],
    ['find the equation of the line with gradient -2 passing through (3, 1)', 'lines'],
    ['complete the square x^2 + 2x', 'quadratics'],
    ['simplify x³ × x⁴', 'algebra'],
    ['x^3 = 8', 'polynomials'],
    ['sin 45', 'trigonometry'],
    ['cos x = 0.5', 'trigonometry'],
    ['hypotenuse 10, opposite 6, find adjacent', 'trigonometry'],
    ['a = 5, b = 6, c = 7, find C', 'trigonometry'],
    ['a + b = 7, a - b = 1', 'simultaneous'],
    ['solve x³ + x² = 4x + 4', 'polynomials'],
    ['factorise x^3 - x', 'polynomials'],
    ['expand (x + 1)^3', 'algebra'],
    ['x^2 + 5x + 6 = 0', 'quadratics'],
    ['simplify xy + 2xy', 'algebra'],
    ['solve x^2 + 4x + 1 = 0 by completing the square', 'quadratics'],
    ['find the turning point of y = x^2 - 6x + 2', 'quadratics'],
  ])('%s → %s', (input, id) => {
    const r = route(input, topics);
    expect(r.kind === 'match' ? r.module.id : r.kind === 'error' ? `error: ${r.message}` : r.kind).toBe(id);
  });
});
