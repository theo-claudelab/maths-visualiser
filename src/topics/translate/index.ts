import type { TopicModule } from '@/core/topic';
import { TranslateScene } from './components/TranslateScene';
import { readTranslate } from './logic/translate';
import type { Translation } from './logic/translate';

/** Words and sentences in other languages. */
export const translate: TopicModule<Translation> = {
  id: 'translate',
  name: 'Translate',
  live: true,
  examples: [{ input: 'translate good morning to French' }, { input: 'thank you in Japanese' }, { input: 'Spanish to English: ¿dónde está la playa?' }, { input: 'translate' }],
  recognise(input) {
    const problem = readTranslate(input);
    return problem && { problem };
  },
  Scene: TranslateScene,
};
