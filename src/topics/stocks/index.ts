import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readStocks } from './logic/stocks';
import type { StockQuery } from './logic/stocks';

/** Share, index and crypto prices, with how they've moved. */
export const stocks: TopicModule<StockQuery> = {
  id: 'stocks',
  name: 'Stocks',
  live: true,
  examples: [{ input: 'Apple stock' }, { input: 'my stocks' }, { input: 'bitcoin price' }, { input: 'S&P 500' }, { input: '10 shares of Tesla' }, { input: '0.5 bitcoin' }, { input: 'gold price' }, { input: 'stock market today' }],
  recognise(input) {
    const problem = readStocks(input);
    return problem && { problem, badge: problem.kind === 'coin' ? 'Crypto' : undefined };
  },
  Scene: lazyScene(() => import('./components/StocksScene'), 'StocksScene'),
};
