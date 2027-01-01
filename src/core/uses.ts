import { historyOff } from './history';
import { storedList } from './stored';

/** How much each topic gets used. `n` fades with time, so what you're into now counts for more than what you were. */
export interface Use { id: string; n: number; /** When `n` was last worked out. */ at: number }
export const uses = storedList<Use>('topic-use', []);
const HALF = 14 * 86_400_000;
export const worth = (u: Use, now: number) => u.n * 0.5 ** (Math.max(0, now - u.at) / HALF);
export const counted = (all: Use[], id: string, now: number): Use[] => {
  const was = all.find((u) => u.id === id);
  return [...all.filter((u) => u !== was), { id, n: (was ? worth(was, now) : 0) + 1, at: now }];
};
export const countUse = (id: string) => void (historyOff() || uses.set(counted(uses.get(), id, Date.now())));
/** Topics from most used to least, leaving out any that have as good as faded away. */
export const ranked = (all: Use[], now: number): string[] => all.map((u) => ({ id: u.id, w: worth(u, now) })).filter((u) => u.w > 0.2).sort((a, b) => b.w - a.w).map((u) => u.id);

interface Group<T> { name: string; topics: T[]; opens?: string[] }
export const TOP = 'Most used';
const MOST = 8;
/**
 * The topic bar's order: what you use most, then the rest, with the kinds you use most nearest the front. Nothing's
 * left out, it's only further along. Left as it is until there's a little to go by.
 */
export function arrange<T extends { id: string }>(groups: Group<T>[], order: string[]): Group<T>[] {
  const all = new Map(groups.flatMap((g) => g.topics).map((t) => [t.id, t]));
  const used = order.filter((id) => all.has(id));
  if (used.length < 3) return groups;
  const top = used.slice(0, MOST);
  const place = (id: string) => (used.includes(id) ? used.indexOf(id) : used.length);
  const first = (g: Group<T>) => Math.min(...g.topics.map((t) => place(t.id)));
  const rest = [...groups]
    .sort((a, b) => first(a) - first(b))
    .map((g) => ({ ...g, topics: g.topics.filter((t) => !top.includes(t.id)).sort((a, b) => place(a.id) - place(b.id)) }))
    .filter((g) => g.topics.length);
  return [{ name: TOP, topics: top.map((id) => all.get(id)!), opens: groups.flatMap((g) => g.opens ?? []) }, ...rest];
}
