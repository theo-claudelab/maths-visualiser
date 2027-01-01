/**
 * A board is a pile of small items, each with when it was last changed. Putting two copies together keeps the newer
 * of each, so it doesn't matter who saved first or whether a phone was offline: everyone ends up with the same board.
 */
interface Base { id: string; at: number; /** Taken off the board. Kept for a while, so another copy doesn't bring it back. */ gone?: boolean }
export type Item = Base &
  (
    | { kind: 'board'; name: string }
    | { kind: 'list'; title: string; made: number }
    | { kind: 'task'; in: string; text: string; done: boolean; who?: string; made: number }
    | { kind: 'count'; title: string; date: string; made: number }
    | { kind: 'scores'; title: string; made: number }
    | { kind: 'player'; in: string; name: string; score: number; made: number }
    | { kind: 'poll'; title: string; options: string[]; made: number }
    | { kind: 'vote'; in: string; pick: number; name: string }
    | { kind: 'note'; text: string; made: number }
  );
export type Board = Record<string, Item>;
export const CARDS = ['list', 'count', 'scores', 'poll', 'note'] as const;
export type Card = Extract<Item, { kind: (typeof CARDS)[number] }>;
const KEEP = 30 * 86_400_000;
export const MOST_ITEMS = 500;

/** The newer of the two; on a tie, the same one whichever way round they are. */
const newer = (a: Item, b: Item) => (a.at !== b.at ? (a.at > b.at ? a : b) : JSON.stringify(a) >= JSON.stringify(b) ? a : b);
export function mergeBoards(a: Board, b: Board): Board {
  const out: Board = { ...a };
  for (const [id, x] of Object.entries(b)) out[id] = out[id] ? newer(out[id], x) : x;
  return out;
}
export const sameBoard = (a: Board, b: Board) => {
  const [x, y] = [Object.keys(a), Object.keys(b)];
  return x.length === y.length && x.every((id) => b[id] && a[id].at === b[id].at && JSON.stringify(a[id]) === JSON.stringify(b[id]));
};
/** What's worth saving: without things taken off long ago, or what was in them. */
export function trim(b: Board, now: number): Board {
  const inside = (x: Item) => ('in' in x ? b[x.in] : undefined);
  return Object.fromEntries(Object.entries(b).filter(([, x]) => !(x.gone && now - x.at > KEEP) && !('in' in x && (!inside(x) || inside(x)!.gone))));
}
/** A change is always newer than what it changes, even if this device's clock is slow. */
export const stamp = (b: Board, id: string, now = Date.now()) => Math.max(now, (b[id]?.at ?? 0) + 1);

const str = (x: unknown, most: number): x is string => typeof x === 'string' && x.length <= most;
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
/** Anyone with the link can write to a board, so what comes back is checked before it's used. */
export function readBoard(x: unknown, now = Date.now()): Board {
  const out: Board = {};
  if (!x || typeof x !== 'object') return out;
  for (const [id, v] of Object.entries(x).slice(0, MOST_ITEMS * 2)) {
    const i = v as Item;
    // A time far in the future could never be changed again
    if (!i || i.id !== id || !str(id, 80) || !num(i.at) || i.at > now + 86_400_000) continue;
    const ok =
      i.kind === 'board' ? str(i.name, 40)
      : i.kind === 'vote' ? str(i.in, 80) && num(i.pick) && str(i.name, 20)
      : !num(i.made) ? false
      : i.kind === 'list' || i.kind === 'scores' ? str(i.title, 80)
      : i.kind === 'task' ? str(i.in, 80) && str(i.text, 200) && typeof i.done === 'boolean' && (i.who === undefined || str(i.who, 20))
      : i.kind === 'count' ? str(i.title, 80) && str(i.date, 10) && /^\d{4}-\d\d-\d\d$/.test(i.date)
      : i.kind === 'player' ? str(i.in, 80) && str(i.name, 20) && num(i.score)
      : i.kind === 'poll' ? str(i.title, 120) && Array.isArray(i.options) && i.options.length <= 8 && i.options.every((o) => str(o, 80))
      : i.kind === 'note' ? str(i.text, 1000)
      : false;
    if (ok) out[id] = i;
  }
  return out;
}
export const cardsOf = (b: Board): Card[] => Object.values(b).filter((x): x is Card => !x.gone && (CARDS as readonly string[]).includes(x.kind)).sort((x, y) => x.made - y.made || (x.id < y.id ? -1 : 1));
type Inner = Extract<Item, { in: string }>;
export const inside = <K extends Inner['kind']>(b: Board, id: string, kind: K) =>
  Object.values(b)
    .filter((x): x is Inner => !x.gone && x.kind === kind && 'in' in x && x.in === id)
    .sort((x, y) => ('made' in x && 'made' in y ? x.made - y.made : 0) || (x.id < y.id ? -1 : 1)) as Extract<Inner, { kind: K }>[];
/** Votes for each option. Everyone has one, whichever they picked last. */
export const tally = (b: Board, poll: Extract<Item, { kind: 'poll' }>) => poll.options.map((_, i) => inside(b, poll.id, 'vote').filter((v) => v.pick === i));
