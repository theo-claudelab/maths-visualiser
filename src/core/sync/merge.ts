/** Putting two devices' changes together, going by what they both had last time. */
type Item = Record<string, any>;
export type Snapshot = Record<string, unknown>;

interface Listed {
  /** What makes two items the same one. */
  id: (x: Item) => string;
  /** The same item, changed on both sides. Otherwise this device's is kept. */
  both?: (mine: Item, theirs: Item, was: Item | undefined) => Item;
  /** Newest first, where that's how it's kept. */
  order?: (a: Item, b: Item) => number;
  most?: number;
}
const low = (s: unknown) => String(s).trim().toLowerCase();
const LISTS: Record<string, Listed> = {
  history: { id: (x) => low(x.q), both: (a, b) => (b.at > a.at ? b : a), order: (a, b) => b.at - a.at, most: 200 },
  pins: { id: (x) => low(x.q) },
  flashcards: { id: (x) => x.id, both: (a, b, was) => ({ ...b, ...a, name: a.name === was?.name ? b.name : a.name, cards: mergeList(a.cards, b.cards, was?.cards, { id: (c) => c.front, both: (c, d) => (d.due > c.due ? d : c) }) }) },
  citations: { id: (x) => x.id },
  'practice-session': { id: (x) => x.topic, both: (a, b) => (b.asked.length > a.asked.length ? b : a), most: 12 },
  'practice-best': { id: (x) => x.topic, both: (a, b) => (b.right / b.of > a.right / a.of ? b : a) },
  'practice-weak': { id: (x) => `${x.topic} ${x.q}`, most: 60 },
  // Answers counted on both sides since last time all count
  'practice-log': { id: (x) => `${x.day} ${x.topic}`, both: (a, b, was) => (was ? { ...a, right: Math.max(0, a.right + b.right - was.right), wrong: Math.max(0, a.wrong + b.wrong - was.wrong) } : { ...a, right: Math.max(a.right, b.right), wrong: Math.max(a.wrong, b.wrong) }), order: (a, b) => a.day - b.day },
  mistakes: { id: (x) => x.q, both: (a, b) => ((b.since ?? 0) > (a.since ?? 0) ? b : a), order: (a, b) => b.day - a.day, most: 120 },
  'practice-rounds': { id: (x) => JSON.stringify([x.day, x.topic, x.right, x.of]), order: (a, b) => b.day - a.day, most: 200 },
  'study-plans': { id: (x) => x.id, both: (a, b) => ({ ...a, ticked: { ...b.ticked, ...a.ticked } }) },
  eggs: { id: (x) => String(x) },
  notes: { id: (x) => x.id, both: (a, b) => (b.at > a.at ? b : a), order: (a, b) => b.at - a.at, most: 500 },
  sheets: { id: (x) => x.id, both: (a, b) => (b.at > a.at ? b : a), order: (a, b) => b.at - a.at, most: 60 },
  shortcuts: { id: (x) => low(x.word) },
  boards: { id: (x) => x.code },
  addons: { id: (x) => x.id },
  'features-off': { id: (x) => String(x) },
  classes: { id: (x) => x.id },
  // Days checked off on either device count, unless they were there last time and have been taken off since
  habits: { id: (x) => x.id, both: (a, b, was) => ({ ...a, done: mergeList(a.done.map((d: number) => ({ d })), b.done.map((d: number) => ({ d })), was?.done.map((d: number) => ({ d })), { id: (x) => String(x.d) }).map((x) => x.d).sort((x, y) => x - y) }) },
  spending: { id: (x) => x.id, order: (a, b) => b.day - a.day || b.at - a.at, most: 3000 },
  homework: { id: (x) => x.id, both: (a, b, was) => ({ ...a, done: a.done === was?.done ? b.done : a.done, due: a.due === was?.due ? b.due : a.due }) },
  'study-time': { id: (x) => String(x.day), both: (a, b, was) => ({ ...a, min: was ? Math.max(0, a.min + b.min - was.min) : Math.max(a.min, b.min) }), order: (a, b) => a.day - b.day, most: 120 },
  recipes: { id: (x) => x.id, most: 200 },
  'topic-use': { id: (x) => x.id, both: (a, b) => (b.n > a.n ? b : a) },
  teams: { id: (x) => String(x), most: 12 },
};
const better = (pick: (...n: number[]) => number) => (a: Item, b: Item) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, k in a && k in b ? pick(a[k], b[k]) : (a[k] ?? b[k])]));
const RECORDS: Record<string, (a: Item, b: Item) => Item> = { 'snake-best': better(Math.max), 'mines-best': better(Math.min) };
const SINGLES = ['tape', 'citation-style', 'citation-draft', 'flashcards-way', 'flashcards-swapped', 'crossword', 'crossword-stats', 'mines-level', 'noughts-against', 'numbers-today', 'numbers-streak', 'snake-look', 'game-2048', 'sudoku', 'wordle-today', 'wordle-stats', 'gpa', 'haiku', 'temp-f', 'board-me', 'class-days', 'spending-limit', 'wear-feel', 'recipes-us'];
/** Everything that's kept in step. How a device looks, its timers and what's in the box are its own business. */
export const KEYS = [...Object.keys(LISTS), ...Object.keys(RECORDS), ...SINGLES];

/** The same whatever order the keys are in. */
export const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const [x, y] = [a as Item, b as Item];
  const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])];
  return keys.every((k) => same(x[k], y[k]));
};

function mergeList(mine: Item[], theirs: Item[], was: Item[] | undefined, how: Listed): Item[] {
  const map = (l: Item[] | undefined) => new Map((l ?? []).map((x) => [how.id(x), x]));
  const [a, b, old] = [map(mine), map(theirs), map(was)];
  const out: Item[] = [];
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const [x, y, o] = [a.get(id), b.get(id), old.get(id)];
    // Missing from one side and there last time means it was deleted, unless the other side has worked on it since
    if (x && !y) (!o || !same(x, o)) && out.push(x);
    else if (y && !x) (!o || !same(y, o)) && out.push(y);
    else if (x && y) out.push(same(x, y) || (o && same(y, o)) ? x : o && same(x, o) ? y : (how.both?.(x, y, o) ?? x));
  }
  if (how.order) out.sort(how.order);
  return how.most ? out.slice(0, how.most) : out;
}

/** `was` is what both had after the last sync, or null the first time a device joins. */
export function merge(mine: Snapshot, theirs: Snapshot, was: Snapshot | null): Snapshot {
  const out: Snapshot = {};
  for (const key of new Set([...KEYS, ...Object.keys(theirs)])) {
    const [a, b, o] = [mine[key], theirs[key], was?.[key]];
    // A key this version doesn't know comes from a newer one: pass it on untouched
    const v = !KEYS.includes(key) ? b : a === undefined ? b : b === undefined || same(a, b) ? a : was && same(b, o) ? a : was && same(a, o) ? b : clash(key, a, b, o, !!was);
    if (v !== undefined) out[key] = v;
  }
  return out;
}
function clash(key: string, a: unknown, b: unknown, o: unknown, met: boolean): unknown {
  const list = LISTS[key];
  try {
    if (list && Array.isArray(a) && Array.isArray(b)) return mergeList(a, b, Array.isArray(o) ? o : undefined, list);
    if (RECORDS[key] && a && b) return RECORDS[key](a as Item, b as Item);
  } catch {
    /* something odd in an old save: fall through */
  }
  // The device in your hand wins, except when it's only just joined
  return met ? a : b;
}
