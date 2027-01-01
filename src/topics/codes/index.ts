import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { CODES, readCode } from './logic/codes';
import type { CodeQuery } from './logic/codes';

/** Secret messages, both ways. */
export const codes: TopicModule<CodeQuery> = {
  id: 'codes',
  name: 'Codes and ciphers',
  live: true,
  examples: ['SOS in morse code', 'caesar cipher 3 meet me at noon', 'hello in binary', '... --- ...', 'phonetic alphabet', 'decode caesar cipher 3 khoor', 'secret in pig latin', 'hello in braille'].map((input) => ({ input })),
  recognise(input) {
    const problem = readCode(input);
    return problem && { problem, badge: CODES[problem.code].name };
  },
  Scene: lazyScene(() => import('./components/CodeScene'), 'CodeScene'),
};
