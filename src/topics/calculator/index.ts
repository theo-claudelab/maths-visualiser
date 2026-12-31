import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { CalculatorScene } from './components/CalculatorScene';
import { CalcError, calculate } from './logic/calculate';
import type { Calculation } from './logic/calculate';

/** Any sum the maths topics don't have a worked method for. */
export const calculator: TopicModule<Calculation> = {
  id: 'calculator',
  name: 'Calculator',
  live: true,
  examples: [{ input: '12 * 7 + 3' }, { input: '(2 + 3) × 4²' }, { input: '2^10' }, { input: '3.5 + 1.25' }, { input: '19.99 * 3' }, { input: '6!' }],
  recognise(input) {
    try {
      const problem = calculate(input);
      return problem && { problem };
    } catch (e) {
      if (e instanceof CalcError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: CalculatorScene,
};
