import { LOCALE } from '@/core/region';
import { lazyScene } from '@/core/lazyScene';
import { TopicInputError } from '@/core/topic';
import type { TopicModule } from '@/core/topic';
import { MAX, readRoman } from './logic/roman';
import type { Roman } from './logic/roman';

const RomanScene = lazyScene(() => import('./components/RomanScene'), 'RomanScene');

/** Roman numerals, both ways. */
export const roman: TopicModule<Roman> = {
  id: 'roman',
  name: 'Roman numerals',
  live: true,
  examples: [{ input: '2027 in roman numerals' }, { input: 'MCMLXVI' }, { input: 'roman numerals XIV' }],
  recognise(input) {
    const problem = readRoman(input);
    if (problem === 'range') throw new TopicInputError(`Roman numerals go from 1 to ${MAX.toLocaleString(LOCALE)}.`);
    return problem && { problem };
  },
  Scene: RomanScene,
};
