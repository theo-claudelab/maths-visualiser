import type { TopicModule } from '@/core/topic';
import { CurrencyScene } from './components/CurrencyScene';
import { readMoney } from './logic/currency';
import type { Money } from './logic/currency';

/** Money in other currencies, at the latest daily rates. */
export const currency: TopicModule<Money> = {
  id: 'currency',
  name: 'Currency',
  live: true,
  examples: [{ input: 'currency converter' }, { input: '£50 in euros' }, { input: '$20 in pounds' }, { input: '10000 yen to dollars' }, { input: 'GBP to USD' }, { input: '€100' }],
  recognise(input) {
    const problem = readMoney(input);
    return problem && { problem };
  },
  Scene: CurrencyScene,
};
