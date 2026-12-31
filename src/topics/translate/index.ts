import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readTranslate } from './logic/translate';
import type { Translation } from './logic/translate';

const TranslateScene = lazyScene(() => import('./components/TranslateScene'), 'TranslateScene');

/** Words and sentences in other languages. */
export const translate: TopicModule<Translation> = {
  id: 'translate',
  name: 'Translate',
  live: true,
  examples: [{ input: 'translate good morning to French' }, { input: 'thank you in Japanese' }, { input: 'Spanish to English: ¿dónde está la playa?' }, { input: 'translate' }],
  recognise(input) {
    if (/^\s*conjugat/i.test(input)) return null; // that's for the verbs
    const problem = readTranslate(input);
    return problem && { problem };
  },
  Scene: TranslateScene,
};
