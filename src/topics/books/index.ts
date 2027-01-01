import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readBook } from './logic/titles';
import type { BookQuery } from './logic/titles';

/** The books everybody gets set: what happens, themes, characters and lines worth quoting. */
export const books: TopicModule<BookQuery> = {
  id: 'books',
  name: 'Books',
  live: true,
  examples: ['themes in The Great Gatsby', 'summary of Macbeth', 'Romeo and Juliet characters', '1984 quotes', 'themes in Lord of the Flies'].map((input) => ({ input })),
  recognise(input) {
    const problem = readBook(input);
    return problem && { problem, badge: 'Book' };
  },
  Scene: lazyScene(() => import('./components/BookScene'), 'BookScene'),
};
