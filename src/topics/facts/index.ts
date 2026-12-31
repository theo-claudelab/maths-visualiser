import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { similarFact, solveFact } from './logic/facts';
import type { FactProblem, FactSubject } from './logic/facts';

const FactScene = lazyScene(() => import('./components/FactScene'), 'FactScene');

/** Subjects that are about knowing things: a term, a date or a capital, and the answer. */
const facts = (id: FactSubject, name: string, examples: string[]): TopicModule<FactProblem> => ({
  id,
  name,
  examples: examples.map((input) => ({ input })),
  recognise(input) {
    const problem = solveFact(input, id);
    return problem && { problem };
  },
  live: true,
  Scene: FactScene,
  similar: (problem, _input, rand) => similarFact(problem, rand),
});

export const english = facts('english', 'English', ['what is a metaphor', 'dramatic irony', 'what is an adverb', 'what is pathos']);
export const usHistory = facts('us-history', 'History', ['when did the civil war begin', 'what year was the boston tea party', 'when was brown v board', 'when did world war 1 end']);
export const geography = facts('geography', 'Geography', ['capital of Texas', 'capital of Brazil', 'what is erosion', 'what is latitude']);
export const biology = facts('biology', 'Biology', ['what is osmosis', 'mitochondria', 'what is natural selection', 'photosynthesis']);
