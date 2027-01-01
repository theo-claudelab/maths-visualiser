import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readGrammar } from './logic/grammar';
import type { GrammarQuery } from './logic/grammar';

const BADGE = { pair: 'Which one?', verb: 'Verb', plural: 'Plural', syllables: 'Syllables', haiku: 'Haiku', reading: 'Reading level' };
/** The writing questions people actually get stuck on. */
export const grammar: TopicModule<GrammarQuery> = {
  id: 'grammar',
  name: 'Grammar and writing',
  live: true,
  examples: ['affect vs effect', 'their, there or they’re', 'past tense of swim', 'plural of octopus', 'syllables in refrigerator', 'haiku checker', 'reading level', 'who vs whom'].map((input) => ({ input })),
  recognise(input) {
    const problem = readGrammar(input);
    return problem && { problem, badge: BADGE[problem.kind] };
  },
  Scene: lazyScene(() => import('./components/GrammarScene'), 'GrammarScene'),
};
