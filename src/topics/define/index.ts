import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readDefine } from './logic/define';

const DefineScene = lazyScene(() => import('./components/DefineScene'), 'DefineScene');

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
