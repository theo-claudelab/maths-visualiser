import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readTuner } from './logic/pitch';
import type { Instrument } from './logic/pitch';

/** Listens through the microphone and says whether to tighten or loosen a string. */
export const tuner: TopicModule<{ instrument: Instrument }> = {
  id: 'tuner',
  name: 'Tuner',
  live: true,
  examples: [{ input: 'guitar tuner' }, { input: 'ukulele tuner' }, { input: 'tune my violin' }],
  recognise(input) {
    const problem = readTuner(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/TunerScene'), 'TunerScene'),
};
