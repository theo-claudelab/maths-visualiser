import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readShortcut } from './logic/shortcuts';
import type { ShortcutQuery } from './logic/shortcuts';

/** Words you've taught it. Asked before everything else, since you chose them. */
export const shortcutsTopic: TopicModule<ShortcutQuery> = {
  id: 'shortcuts',
  name: 'Shortcuts',
  live: true,
  examples: [{ input: 'shortcuts' }, { input: 'shortcut gym = 45 minute timer + news' }, { input: 'shortcut school = weather + my plans' }],
  recognise(input) {
    const problem = readShortcut(input);
    return problem && { problem, badge: problem.kind === 'run' ? 'Your shortcut' : 'Shortcuts' };
  },
  Scene: lazyScene(() => import('./components/ShortcutsScene'), 'ShortcutsScene'),
};
