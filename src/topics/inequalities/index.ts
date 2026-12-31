import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { variablesIn } from '@/core/math/ast';
import { parseStatement } from '@/core/math/parser';
import { parseHalfPlane } from './logic/graphical';
import type { HalfPlane } from './logic/graphical';
import { InequalityError, solveInequality } from './logic/solve';
import type { InequalitySolution } from './logic/solve';

const GraphScene = lazyScene(() => import('./components/GraphScene'), 'GraphScene');
const LinearScene = lazyScene(() => import('./components/LinearScene'), 'LinearScene');
const NumberLineScene = lazyScene(() => import('./components/NumberLineScene'), 'NumberLineScene');

/** Linear equations and inequalities in one letter: 3x − 5 < 10, −3 < 2x + 1 ≤ 7, 3(x − 2) = x + 4. */
export const linear: TopicModule<InequalitySolution> = {
  id: 'linear',
  name: 'Inequalities',
  examples: [
    { input: '3x - 5 < 10' },
    { input: '2(x + 1) ≥ x - 4' },
    { input: '5 - 2x > 1' },
    { input: '-3 < 2x + 1 ≤ 7' },
    { input: '(x + 3)/4 ≤ 2' },
    { input: '3(x - 2) = x + 4' },
  ],
  recognise(input) {
    try {
      const problem = solveInequality(input);
      const badge = problem.kind === 'equation' ? 'Equation' : problem.kind === 'double' ? 'Double inequality' : 'Inequality';
      return { problem, badge };
    } catch (e) {
      if (e instanceof InequalityError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: LinearScene,
};

/** Several inequalities in x and y, separated by commas: y > 2x + 1, x ≤ 3. */
export const graph: TopicModule<{ hps: HalfPlane[] }> = {
  id: 'graph',
  name: 'Graphs',
  examples: [
    { input: 'y > 2x + 1' },
    { input: 'y > 1, x ≥ 0, x + y ≤ 4' },
    { input: '2x + 3y ≤ 12, x ≥ 0, y ≥ 0' },
  ],
  recognise(input) {
    // Graphs here are of inequalities: without a sign like < or ≥ it's something else (a line, or "simplify xy")
    if (!/[<>≤≥⩽⩾]/.test(input)) return null;
    const parts = input.split(/[,;]|\band\b/).map((p) => p.trim()).filter(Boolean);
    const looksLikeGraph =
      parts.length > 1 ||
      (() => {
        try {
          const s = parseStatement(input);
          const vars = new Set<string>();
          s.parts.forEach((p) => variablesIn(p, vars));
          return vars.has('x') && vars.has('y');
        } catch {
          return false;
        }
      })();
    if (!looksLikeGraph) return null;
    const hps: HalfPlane[] = [];
    for (const [i, p] of parts.entries()) {
      try {
        hps.push(parseHalfPlane(p));
      } catch (e) {
        if (e instanceof InequalityError) throw new TopicInputError(parts.length > 1 ? `Inequality ${i + 1}: ${e.message}` : e.message);
        throw e;
      }
    }
    if (hps.length > 6) throw new TopicInputError('Use at most 6 inequalities.');
    return { problem: { hps }, badge: hps.length > 1 ? `${hps.length} inequalities` : 'Graph' };
  },
  Scene: GraphScene,
};

/** Type "number line" to draw one and read the inequality off it. */
export const numberLine: TopicModule<null> = {
  id: 'number-line',
  name: 'Number lines',
  examples: [{ label: 'Draw a number line', input: 'number line' }],
  recognise: (input) => (/number\s*line/i.test(input) ? { problem: null, badge: 'Number line' } : null),
  Scene: NumberLineScene,
};
