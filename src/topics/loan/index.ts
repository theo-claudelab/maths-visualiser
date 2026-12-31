import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readLoan } from './logic/loan';
import type { Loan } from './logic/loan';

const LoanScene = lazyScene(() => import('./components/LoanScene'), 'LoanScene');

/** Repayments on a loan or mortgage. */
export const loan: TopicModule<Loan> = {
  id: 'loan',
  name: 'Loans',
  live: true,
  examples: [{ input: 'mortgage calculator' }, { input: 'mortgage £250000 at 4.5% for 25 years' }, { input: 'loan £8000 at 6% over 3 years' }],
  recognise(input) {
    const problem = readLoan(input);
    return problem && { problem, badge: problem.mortgage ? 'Mortgage' : 'Loan' };
  },
  Scene: LoanScene,
};
