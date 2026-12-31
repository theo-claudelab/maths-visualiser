import type { TopicModule } from '@/core/topic';
import { DefineScene } from './components/DefineScene';
import { readDefine } from './logic/define';

/** What words mean. */
export const define: TopicModule<string> = {
  id: 'define',
  name: 'Dictionary',
  live: true,
  examples: [{ input: 'define serendipity' }, { input: 'what does ephemeral mean' }, { input: 'synonyms for happy' }],
  recognise(input) {
    const problem = readDefine(input);
    return problem ? { problem } : null;
  },
  Scene: DefineScene,
};
