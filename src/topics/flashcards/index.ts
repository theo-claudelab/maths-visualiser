import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readFlashcards } from './logic/flashcards';
import type { FlashcardQuery } from './logic/flashcards';

/** Your own lists of terms, asked over and over until you know them. */
export const flashcards: TopicModule<FlashcardQuery> = {
  id: 'flashcards',
  name: 'Flashcards',
  live: true,
  examples: [{ input: 'flashcards' }, { input: 'daily review' }],
  recognise(input) {
    const problem = readFlashcards(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/FlashcardsScene'), 'FlashcardsScene'),
};
