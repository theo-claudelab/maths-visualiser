import { useOff } from '@/core/features';
import type { TopicModule } from '@/core/topic';
import { groups, showcase, topics } from '@/topics';

interface Active { topics: TopicModule[]; groups: typeof groups; showcase: TopicModule[] }
const made = new WeakMap<string[], Active>();
/** The topics that haven't been switched off. The same list each time for the same switches, as the router remembers by list. */
export function activeFor(off: string[]): Active {
  let a = made.get(off);
  if (!a) {
    // What to wear goes by the forecast, so it goes when that does
    const on = (t: TopicModule) => !off.includes(t.id) && !(t.id === 'wear' && off.includes('weather'));
    a = { topics: topics.filter(on), groups: groups.map((g) => ({ ...g, topics: g.topics.filter(on) })).filter((g) => g.topics.length), showcase: showcase.filter(on) };
    made.set(off, a);
  }
  return a;
}
export const useActive = () => activeFor(useOff());
