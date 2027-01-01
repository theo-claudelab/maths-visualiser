import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readEssay } from './logic/essay';

/** Looks over a piece of writing: how hard it is to read, and what could be better. */
export const essay: TopicModule<{ goal: number | null }> = {
  id: 'essay',
  name: 'Essay helper',
  live: true,
  examples: [{ input: 'essay helper' }, { input: '500 word essay' }, { input: 'check my essay' }],
  recognise(input) {
    const problem = readEssay(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/EssayScene'), 'EssayScene'),
};
