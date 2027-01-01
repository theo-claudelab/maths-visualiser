import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readCountry } from './logic/countries';
import type { CountryQuery } from './logic/countries';

/** Every country: its flag, capital, people, money and languages, and quizzes on them. */
export const countries: TopicModule<CountryQuery> = {
  id: 'countries',
  name: 'Countries',
  live: true,
  examples: ['flag of Brazil', 'population of Japan', 'flag quiz', 'capitals quiz', 'countries in Africa', 'currency of Switzerland'].map((input) => ({ input })),
  recognise(input) {
    const problem = readCountry(input);
    return problem && { problem, badge: problem.kind === 'quiz' ? 'Quiz' : problem.kind === 'country' ? 'Country' : 'Countries' };
  },
  Scene: lazyScene(() => import('./components/CountriesScene'), 'CountriesScene'),
};
