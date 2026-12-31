import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readMetronome } from './logic/metronome';
import type { Beat } from './logic/metronome';

const MetronomeScene = lazyScene(() => import('./components/MetronomeScene'), 'MetronomeScene');

/** Keeps time for music. */
export const metronome: TopicModule<Beat> = {
  id: 'metronome',
  name: 'Metronome',
  live: true,
  examples: [{ input: 'metronome' }, { input: 'metronome 120 bpm' }, { input: '90 bpm 3/4' }],
  recognise(input) {
    const problem = readMetronome(input);
    return problem && { problem };
  },
  Scene: MetronomeScene,
};
