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

export const english = facts('english', 'English', ['what is a metaphor', 'dramatic irony', 'what is an adverb', 'who wrote Macbeth', 'what is pathos', 'oxford comma']);
export const usHistory = facts('us-history', 'History', ['when did the civil war begin', 'what year was the boston tea party', 'when was brown v board', 'when did world war 1 end', 'who discovered penicillin', 'when was julius caesar assassinated']);
export const geography = facts('geography', 'Geography', ['capital of Texas', 'capital of Brazil', 'what is erosion', 'plate tectonics', 'longest river in the world', 'what is latitude']);
export const biology = facts('biology', 'Biology', ['what is osmosis', 'mitochondria', 'what is natural selection', 'photosynthesis']);
export const physicsTerms = facts('physics-terms', 'Physics terms', ["newton's third law", 'doppler effect', 'what is entropy', 'nuclear fusion']);
export const chemistryTerms = facts('chemistry-terms', 'Chemistry terms', ['covalent bond', 'what is a catalyst', 'noble gases', "le chatelier's principle"]);
export const computerScience = facts('computer-science', 'Computer science', ['what is an algorithm', 'binary search', 'what is recursion', 'sql injection']);
export const economics = facts('economics', 'Economics', ['opportunity cost', 'what is inflation', 'comparative advantage', 'fiscal policy']);
export const government = facts('government', 'Government', ['separation of powers', 'first amendment', 'electoral college', 'what is federalism']);
export const psychology = facts('psychology', 'Psychology', ['classical conditioning', 'bystander effect', 'dunning kruger effect', "maslow's hierarchy of needs"]);
export const arts = facts('arts', 'Art and music', ['who painted the starry night', 'what is cubism', 'who composed swan lake', 'complementary colors']);
