import { dayOf } from '@/core/log';
import { storedList } from '@/core/stored';

export interface Card {
  front: string;
  back: string;
  /** How well it's known, 0 to 5: each step up means longer until it comes back. */
  box: number;
  /** The day it's next due. */
  due: number;
  /** How long the memory of it lasts, in days, and how hard it is, from 1 to 10. Missing until it's been gone over this way. */
  s?: number;
  d?: number;
  /** The day it was last gone over. */
  last?: number;
}
export interface Deck { id: string; name: string; cards: Card[]; /** The board it's shared on, and where on it. */ shared?: { code: string; card: string } }
export const decks = storedList<Deck>('flashcards', []);
/** How cards used to be spaced out. Ones saved back then pick up from here, and it still says which are known well. */
const WAIT = [0, 1, 3, 7, 16, 35];

/** 1 is forgot, 2 hard, 3 got it, 4 easy. */
export type Grade = 1 | 2 | 3 | 4;
/**
 * When you'd be about to forget a card: FSRS 4.5, which was fitted to millions of people's reviews. Each card has its
 * own memory, which lasts longer each time you get it right, and most of all when you'd nearly lost it.
 * https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm
 */
const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const LONGEST = 365;
const hard = (d: number) => Math.min(10, Math.max(1, d));
interface Memory { s: number; d: number; last: number }
const memoryOf = (c: Card): Memory | null =>
  c.s && c.d && c.last !== undefined ? { s: c.s, d: c.d, last: c.last } : c.box > 0 ? { s: WAIT[c.box], d: W[4], last: c.due - WAIT[c.box] } : null;
/** How likely you are to still know it, from 0 to 1. */
export function chance(c: Card, today: number): number {
  const m = memoryOf(c);
  return m ? (1 + ((19 / 81) * Math.max(0, today - m.last)) / m.s) ** -0.5 : 0;
}
function remember(c: Card, g: Grade, today: number): { s: number; d: number } {
  const m = memoryOf(c);
  if (!m) return { s: W[g - 1], d: hard(W[4] - (g - 3) * W[5]) };
  const r = chance(c, today);
  const s = g === 1
    ? Math.min(m.s, W[11] * m.d ** -W[12] * ((m.s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r)))
    : m.s * (1 + Math.exp(W[8]) * (11 - m.d) * m.s ** -W[9] * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1));
  return { s: Math.max(0.1, s), d: hard(W[7] * W[4] + (1 - W[7]) * (m.d - W[6] * (g - 3))) };
}
/** Days until it comes back for each grade. A better grade always waits longer. */
export function waits(c: Card, today: number): Record<Grade, number> {
  const of = (g: Grade) => Math.min(LONGEST, Math.max(1, Math.round(remember(c, g, today).s)));
  const two = Math.min(of(2), of(3));
  const three = Math.max(of(3), two + 1);
  return { 1: 1, 2: two, 3: three, 4: Math.max(of(4), three + 1) };
}

export interface FlashcardQuery { name: string | null; /** Whatever's due, from every set at once. */ review?: true }
export function readFlashcards(input: string): FlashcardQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if (/^(?:(?:my |start )?(?:daily |today's )?(?:flash ?-?cards? )?review|review(?: (?:all )?(?:my )?(?:flash ?-?)?cards?| everything)|(?:flash ?-?)?cards? due(?: today)?)$/i.test(s)) return { name: null, review: true };
  const m = /^(?:(?:make|create|new|open|show|study|start|review|practi[cs]e|see) )?(?:me )?(?:my |some |a )?(?:(?:set|deck) of )?(?:(?:own )?flash ?-?cards?(?: (?:deck|set)s?)?)(?:(?: (?:for|on|about|called))?:? (.+))?$/i.exec(s);
  return m && { name: m[1]?.trim() || null };
}
export const deckQuestion = (d: Pick<Deck, 'name'> | null) => (d ? `flashcards ${d.name}` : 'flashcards');
export const deckNamed = (name: string, all: Deck[]) => all.find((d) => d.name.toLowerCase() === name.toLowerCase());

const SPLITS = [/\t+/, /\s+[-–—]\s+/, /\s*[=|]\s*/, /\s*:\s+/, /\s*;\s*/, /\s*,\s*/];
/** Pasted lines, each a term and what it means. Uses whichever divider splits the most lines. */
export function readCards(text: string): { cards: { front: string; back: string }[]; skipped: string[] } {
  const lines = text.split(/\r?\n/).map((l) => l.trim().replace(/^(?:[•*]|\d{1,3}[.)])\s+/, '')).filter(Boolean);
  const cut = (l: string, by: RegExp) => {
    const m = by.exec(l);
    const [front, back] = m ? [l.slice(0, m.index).trim(), l.slice(m.index + m[0].length).trim()] : ['', ''];
    return front && back ? { front, back } : null;
  };
  let best = SPLITS[0];
  let most = 0;
  for (const by of SPLITS) {
    const n = lines.filter((l) => cut(l, by)).length;
    // The first ones are the clearer dividers, so a later one has to do better
    if (n > most) [best, most] = [by, n];
  }
  const cards: { front: string; back: string }[] = [];
  const skipped: string[] = [];
  for (const l of lines) {
    const c = cut(l, best);
    if (!c) skipped.push(l);
    else if (!cards.some((k) => k.front === c.front && k.back === c.back)) cards.push(c);
  }
  return { cards, skipped };
}
export const cardLines = (d: Pick<Deck, 'cards'>) => d.cards.map((c) => `${c.front}\t${c.back}`).join('\n').replace(/\t/g, ' - ');
/** The deck with these cards, keeping how well each one was known. */
export function withCards(was: Deck | undefined, id: string, name: string, cards: { front: string; back: string }[]): Deck {
  return { ...(was?.shared && { shared: was.shared }), id, name, cards: cards.map((c) => was?.cards.find((k) => k.front === c.front && k.back === c.back) ?? was?.cards.find((k) => k.front === c.front) ?? { ...c, box: 0, due: 0 }).map((c, i) => ({ ...c, back: cards[i].back })) };
}

export const dueIn = (d: Deck, now: Date) => d.cards.filter((c) => c.due <= dayOf(now));

/** One go through some cards. `queue` are places in the deck, the one on show first. */
export interface Go { queue: number[]; missed: number[]; done: number; total: number }
export function begin(d: Deck, now: Date, all: boolean, rand: () => number = Math.random): Go {
  const today = dayOf(now);
  const queue = d.cards.map((c, i) => ({ i, at: rand(), c })).filter(({ c }) => all || c.due <= today).sort((a, b) => a.at - b.at).map((k) => k.i);
  return { queue, missed: [], done: 0, total: queue.length };
}
/** After marking the card on show: a missed one comes round again soon, until it's right. */
export function mark(d: Deck, go: Go, grade: Grade, now: Date): { deck: Deck; go: Go } {
  const [i, ...rest] = go.queue;
  const again = go.missed.includes(i);
  const today = dayOf(now);
  const c = d.cards[i];
  const wait = waits(c, today)[grade];
  const next: Card =
    grade === 1 ? { ...c, ...(again ? {} : { ...remember(c, 1, today), last: today }), box: 0, due: today }
    // Getting it second time round today only counts as starting to know it
    : again ? { ...c, box: 1, due: today + 1 }
    : { ...c, ...remember(c, grade, today), last: today, box: WAIT.filter((w) => w <= wait).length - 1, due: today + wait };
  const deck = { ...d, cards: d.cards.map((k, j) => (j === i ? next : k)) };
  const queue = grade > 1 ? rest : [...rest.slice(0, 3), i, ...rest.slice(3)];
  return { deck, go: { ...go, queue, missed: grade > 1 || again ? go.missed : [...go.missed, i], done: go.done + (grade > 1 ? 1 : 0) } };
}

/** What's due across every set, the ones you're likeliest to have lost first, and then new ones. */
export function review(all: Deck[], now: Date, most = 20): { deck: Deck; from: string[]; left: number } {
  const today = dayOf(now);
  const due = all.flatMap((d) => d.cards.filter((c) => c.due <= today).map((c) => ({ c, from: d.id, at: memoryOf(c) ? chance(c, today) : 2 }))).sort((a, b) => a.at - b.at);
  const these = due.slice(0, most);
  return { deck: { id: 'review', name: 'Daily review', cards: these.map((x) => x.c) }, from: these.map((x) => x.from), left: due.length - these.length };
}
/** Puts a card back in the set it came from. */
export const putBack = (all: Deck[], from: string, c: Card) => all.map((d) => (d.id === from ? { ...d, cards: d.cards.map((k) => (k.front === c.front && k.back === c.back ? c : k)) } : d));
export const dueCount = (all: Deck[], now: Date) => all.reduce((n, d) => n + dueIn(d, now).length, 0);

const plain = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/^(?:the|a|an|to) /, '').replace(/[.,!?'"’“”]/g, '').replace(/\s+/g, ' ').trim();
const bare = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Whether two words are one slip apart: a letter wrong, missing, extra, or two swapped. */
function slip(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
export type Typed = 'right' | 'accents' | 'spelling' | 'wrong';
/** Marks a typed answer. Either side of a "/" or ";" will do, and capitals and "the" don't matter. */
export function checkTyped(answer: string, back: string): Typed {
  const got = plain(answer);
  if (!got) return 'wrong';
  const ways = [back, ...back.split(/\s*[/;]\s*|,\s+(?:or )?|\s+or\s+/)].map(plain).filter(Boolean);
  if (ways.includes(got)) return 'right';
  if (ways.some((w) => bare(w) === bare(got))) return 'accents';
  return ways.some((w) => w.length >= 5 && !/\d/.test(w) && slip(bare(w), bare(got))) ? 'spelling' : 'wrong';
}
