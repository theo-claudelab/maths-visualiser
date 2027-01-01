import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { LANGS } from './logic/data';
import { readVocab } from './logic/vocab';
import type { VocabQuery } from './logic/vocab';

/** The word lists a language class starts with, said out loud, plus the pairs everyone mixes up. */
export const vocab: TopicModule<VocabQuery> = {
  id: 'vocab',
  name: 'Vocabulary',
  live: true,
  examples: ['numbers in Spanish', 'days of the week in French', 'ser vs estar', 'colors in Italian', 'family in German', 'por vs para', '1999 in French', 'tu or vous', 'der die das', 'Spanish phrases'].map((input) => ({ input })),
  recognise(input) {
    const problem = readVocab(input);
    return problem && { problem, badge: problem.kind === 'note' ? 'Grammar' : LANGS[problem.lang].name };
  },
  Scene: lazyScene(() => import('./components/VocabScene'), 'VocabScene'),
};
