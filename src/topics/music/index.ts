import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readMusic } from './logic/music';
import type { MusicQuery } from './logic/music';

/** Who a song is by, and everything an artist has released. */
export const music: TopicModule<MusicQuery> = {
  id: 'music',
  name: 'Music',
  live: true,
  examples: [{ input: 'who sings Bohemian Rhapsody' }, { input: 'Taylor Swift albums' }, { input: 'Thriller album' }, { input: 'Blinding Lights song' }],
  recognise(input) {
    const problem = readMusic(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/MusicScene'), 'MusicScene'),
};
