import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { readCalculus, similarCalculus } from './logic/calculus';
import type { CalculusProblem, Kind } from './logic/calculus';
import { CalculusError } from './logic/read';

const Scene = lazyScene(() => import('./components/CalculusScene'), 'CalculusScene');
const topic = (kind: Kind, id: string, name: string, badge: string, examples: string[]): TopicModule<CalculusProblem> => ({
  id,
  name,
  examples: examples.map((input) => ({ input })),
  recognise(input) {
    try {
      const problem = readCalculus(input, kind);
      return problem && { problem, badge: kind === 'integral' && problem.from !== undefined ? 'Definite integral' : badge };
    } catch (e) {
      if (e instanceof CalculusError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  similar: similarCalculus,
  Scene,
});

export const derivatives = topic('derivative', 'derivatives', 'Derivatives', 'Derivative', ['derivative of x^3 + 2x', 'derivative of x^2 sin(x)', 'derivative of (3x + 1)^5', 'derivative of (2x + 1)/(x - 3)', 'derivative of ln(x^2 + 1)', 'derivative of x^3 at x = 2', 'second derivative of x^4 - 6x^2']);
export const integrals = topic('integral', 'integrals', 'Integrals', 'Integral', ['integral of 3x^2 + 4x', 'integrate x^2 from 0 to 3', 'integrate x e^x', 'integrate 2x(x^2 + 1)^4', 'integrate cos(3x)', 'integral of 1/x', 'integrate sin(x) from 0 to pi']);
export const limits = topic('limit', 'limits', 'Limits', 'Limit', ['limit of (x^2 - 4)/(x - 2) as x approaches 2', 'limit of sin(x)/x as x approaches 0', 'limit of (3x^2 + 1)/(2x^2 - x) as x approaches infinity', 'limit of 1/x as x approaches 0', 'limit of 2x^2 + 1 as x approaches 3']);
