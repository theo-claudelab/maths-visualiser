import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readWords } from './logic/words';
import type { WordsQuery } from './logic/words';

const WordsScene = lazyScene(() => import('./components/WordsScene'), 'WordsScene');

/** Counts words, letters and sentences. */
export const words: TopicModule<WordsQuery> = {
  id: 'words',
  name: 'Word count',
  live: true,
  examples: [{ input: 'word count' }, { input: 'how many letters in supercalifragilistic' }, { input: 'word count: to be or not to be' }],
  recognise(input) {
    const problem = readWords(input);
    return problem && { problem };
  },
  Scene: WordsScene,
};
