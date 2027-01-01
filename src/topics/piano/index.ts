import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readPiano } from './logic/chords';
import type { PianoQuery } from './logic/chords';

/** A small piano that names the chord you're holding, and shows you ones you ask for. */
export const piano: TopicModule<PianoQuery> = {
  id: 'piano',
  name: 'Piano and chords',
  live: true,
  examples: [{ input: 'piano' }, { input: 'C major chord' }, { input: 'what chord is A C E' }, { input: 'D major scale' }],
  recognise(input) {
    const problem = readPiano(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/PianoScene'), 'PianoScene'),
};
