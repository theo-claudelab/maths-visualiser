import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readCombine } from './logic/combine';
import type { CombineQuery } from './logic/combine';

/** Questions that need two answers put together. */
export const combine: TopicModule<CombineQuery> = {
  id: 'combine',
  name: 'What if',
  live: true,
  examples: [{ input: "if I'd put $500 in Apple in 2020" }, { input: '$50 a month in S&P 500 since 2015' }, { input: 'how many hours at $18 an hour to buy a PS5' }, { input: 'how long to save $2000 at $50 a week' }, { input: 'how many Tesla shares can I buy with $1000' }, { input: '2 bitcoin in euros' }, { input: 'what time is the Lakers game in London' }],
  recognise(input) {
    const problem = readCombine(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/CombineScene'), 'CombineScene'),
};
