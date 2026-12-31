import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readBill } from './logic/bill';
import type { Bill } from './logic/bill';

const BillScene = lazyScene(() => import('./components/BillScene'), 'BillScene');

/** Tips, and splitting a bill. */
export const bill: TopicModule<Bill> = {
  id: 'bill',
  name: 'Tips & bills',
  live: true,
  examples: [{ input: 'tip calculator' }, { input: '20% tip on $42.50' }, { input: 'split $90 between 4' }],
  recognise(input) {
    const problem = readBill(input);
    return problem && { problem, badge: 'Bill' };
  },
  Scene: BillScene,
};
