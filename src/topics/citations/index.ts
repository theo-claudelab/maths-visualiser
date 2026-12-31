import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readCitation } from './logic/citations';
import type { CitationQuery } from './logic/citations';

/** Works cited entries, from what you fill in. */
export const citations: TopicModule<CitationQuery> = {
  id: 'citations',
  name: 'Citations',
  live: true,
  examples: ['cite a website', 'cite a book in MLA', 'cite a journal article in APA'].map((input) => ({ input })),
  recognise(input) {
    const problem = readCitation(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/CitationsScene'), 'CitationsScene'),
};
