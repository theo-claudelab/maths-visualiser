import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { CalculusError } from '@/topics/calculus/logic/read';
import { LogsError, readLogs, similarLogs } from './logic/logs';
import type { LogsProblem } from './logic/logs';

const BADGES = { evaluate: 'Logarithm', exponential: 'Exponential equation', logarithmic: 'Log equation', expand: 'Expanding logs', condense: 'Condensing logs' };
/** Logs with any base, equations with x in the power or in a log, and the log rules both ways. */
export const logs: TopicModule<LogsProblem> = {
  id: 'logs',
  name: 'Logs and exponentials',
  examples: ['log base 2 of 8', '2^x = 32', '3^x = 20', 'log2(x) = 5', 'e^(2x) = 7', 'log(x) + log(x - 3) = 1', 'expand log(x^2 y / z)', 'condense 2log(x) + log(y)'].map((input) => ({ input })),
  recognise(input) {
    try {
      const problem = readLogs(input);
      return problem && { problem, badge: BADGES[problem.kind] };
    } catch (e) {
      if (e instanceof LogsError || e instanceof CalculusError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  similar: similarLogs,
  Scene: lazyScene(() => import('./components/LogsScene'), 'LogsScene'),
};
