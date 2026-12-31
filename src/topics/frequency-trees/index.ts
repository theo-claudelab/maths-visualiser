import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { parseTreeQuestion } from './logic/parse';
import { emptyTree } from './logic/tree';
import type { TreeInput } from './logic/tree';

const TreeScene = lazyScene(() => import('./components/TreeScene'), 'TreeScene');

type Problem = { tree: TreeInput; mode: 'setup' | 'solve' };

export const frequencyTrees: TopicModule<Problem> = {
  id: 'frequency-trees',
  name: 'Frequency trees',
  examples: [
    { label: 'Blank frequency tree', input: 'frequency tree' },
    {
      label: '120 people… tea or coffee',
      input: '120 people were asked if they like tea or coffee. 70 of the people were male. 40 of the males like tea. 35 of the females like coffee.',
    },
    { label: '80 students… walk or bus', input: '80 students. 35 are boys. 12 of the boys walk. 20 of the girls take the bus. 37 students walk in total.' },
    {
      label: '90 students… walk, bus or car',
      input: '90 students travel to school by walk, bus or car. 40 are boys. 15 of the boys walk. 20 of the boys take the bus. 18 of the girls walk. 12 of the girls go by car. 40 students take the bus in total.',
    },
  ],
  recognise(input) {
    const mentionsTree = /\b(frequency\s*)?tree\b/i.test(input);
    const text = input.replace(/\b(frequency\s*)?tree\b:?/gi, '').trim();
    const words = text.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length;
    const parsed = words >= 4 ? parseTreeQuestion(text) : null;
    if (parsed && (mentionsTree || Object.keys(parsed.values).length >= 3)) return { problem: { tree: parsed, mode: 'solve' }, badge: 'Frequency tree' };
    if (mentionsTree) return { problem: { tree: emptyTree(), mode: 'setup' }, badge: 'Frequency tree' };
    return null;
  },
  Scene: TreeScene,
};
