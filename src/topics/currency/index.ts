import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readMoney } from './logic/currency';
import type { Money } from './logic/currency';

const CurrencyScene = lazyScene(() => import('./components/CurrencyScene'), 'CurrencyScene');

/** Money in other currencies, at the latest daily rates. */
export const currency: TopicModule<Money> = {
  id: 'currency',
  name: 'Currency',
  live: true,
  examples: [{ input: 'currency converter' }, { input: '$50 in euros' }, { input: '£20 in dollars' }, { input: '10000 yen to dollars' }, { input: 'USD to MXN' }, { input: '€100' }],
  recognise(input) {
    const problem = readMoney(input);
    return problem && { problem };
  },
  Scene: CurrencyScene,
};
