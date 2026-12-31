import { dayOf } from '@/core/log';
import { storedList } from '@/core/stored';

export interface Card {
  front: string;
  back: string;
  /** How well it's known, 0 to 5: each step up means longer until it comes back. */
  box: number;
  /** The day it's next due. */
  due: number;
}
export interface Deck { id: string; name: string; cards: Card[] }
export const decks = storedList<Deck>('flashcards', []);
/** Days until a card comes back, by how well it's known. */
export const WAIT = [0, 1, 3, 7, 16, 35];

export interface FlashcardQuery { name: string | null }
export function readFlashcards(input: string): FlashcardQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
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
  return { id, name, cards: cards.map((c) => was?.cards.find((k) => k.front === c.front && k.back === c.back) ?? was?.cards.find((k) => k.front === c.front) ?? { ...c, box: 0, due: 0 }).map((c, i) => ({ ...c, back: cards[i].back })) };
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
export function mark(d: Deck, go: Go, knew: boolean, now: Date): { deck: Deck; go: Go } {
  const [i, ...rest] = go.queue;
  const again = go.missed.includes(i);
  const c = d.cards[i];
  // Getting it second time round today only counts as starting to know it
  const box = !knew ? 0 : again ? 1 : Math.min(WAIT.length - 1, c.box + 1);
  const deck = { ...d, cards: d.cards.map((k, j) => (j === i ? { ...k, box, due: dayOf(now) + WAIT[box] } : k)) };
  const queue = knew ? rest : [...rest.slice(0, 3), i, ...rest.slice(3)];
  return { deck, go: { ...go, queue, missed: knew || again ? go.missed : [...go.missed, i], done: go.done + (knew ? 1 : 0) } };
}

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
