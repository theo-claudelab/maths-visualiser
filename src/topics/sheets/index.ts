import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readSheet } from './logic/sheet';
import type { SheetQuery } from './logic/sheet';
import { sheets } from './logic/store';

/** Lines of sums that use each other. */
export const sheetsTopic: TopicModule<SheetQuery> = {
  id: 'sheets',
  name: 'Sheets',
  live: true,
  examples: [{ input: 'sheets' }, { input: 'sheet Monthly budget' }, { input: 'sheet Savings goal' }, { input: 'sheet Live prices' }],
  recognise(input) {
    const problem = readSheet(input, sheets.get().map((s) => s.name));
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/SheetsScene'), 'SheetsScene'),
};
