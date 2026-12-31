import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { CalcError, calculate, readCalculator } from './logic/calculate';
import type { Desk } from './logic/calculate';

const CalculatorScene = lazyScene(() => import('./components/CalculatorScene'), 'CalculatorScene');

/** Any sum the maths topics don't have a worked method for. */
export const calculator: TopicModule<Desk> = {
  id: 'calculator',
  name: 'Calculator',
  live: true,
  examples: [{ input: 'calculator' }, { input: '12 * 7 + 3' }, { input: '(2 + 3) × 4²' }, { input: '2^10' }, { input: '19.99 * 3' }, { input: '6!' }],
  recognise(input) {
    const desk = readCalculator(input);
    if (desk) return { problem: desk };
    try {
      const sum = calculate(input);
      return sum && { problem: { text: input.trim(), sum, error: null } };
    } catch (e) {
      if (e instanceof CalcError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: CalculatorScene,
};
