import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { FrequencyError, readFrequency } from './logic/table';
import type { FreqData } from './logic/table';

const FrequencyScene = lazyScene(() => import('./components/FrequencyScene'), 'FrequencyScene');

export const frequencyTables: TopicModule<FreqData> = {
  id: 'frequency-tables',
  name: 'Frequency tables',
  examples: [
    { input: 'x: 0, 1, 2, 3, 4 f: 3, 7, 5, 4, 1' },
    { input: '0<x≤10: 4, 10<x≤20: 9, 20<x≤30: 12, 30<x≤50: 5' },
    { input: '3, 5, 2, 5, 7, 3, 5, 6, 2, 5' },
    { label: 'Blank frequency table', input: 'frequency table' },
    { label: 'Blank grouped table', input: 'grouped frequency table' },
  ],
  recognise(input) {
    try {
      const data = readFrequency(input);
      return data ? { problem: data, badge: data.kind === 'grouped' ? 'Grouped frequency table' : 'Frequency table' } : null;
    } catch (e) {
      if (e instanceof FrequencyError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: FrequencyScene,
};
