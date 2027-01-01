import { log } from '@/core/log';
import { newSyncCode } from '@/core/sync/code';
import { decks, withCards } from '@/topics/flashcards/logic/flashcards';
import type { Deck } from '@/topics/flashcards/logic/flashcards';
import { streaks } from '@/topics/progress/logic/progress';
import { dayOf } from '@/core/log';
import type { Board, Item } from './board';
import { addToBoard, readMe, startBoard } from './live';
import { keepBoard } from './store';

export type SharedDeck = Extract<Item, { kind: 'deck' }>;
export type Member = Extract<Item, { kind: 'member' }>;
/** A board holds 300 KB between everyone, so very long sets have to stay at home. */
export const MOST_CARDS = 300;
const MOST_TEXT = 60_000;
export const tooLong = (d: Deck) => d.cards.length > MOST_CARDS || d.cards.some((c) => c.front.length > 500 || c.back.length > 500) || d.cards.reduce((n, c) => n + c.front.length + c.back.length, 0) > MOST_TEXT;
const pairs = (d: Deck): [string, string][] => d.cards.map((c) => [c.front, c.back]);
export const sameCards = (d: Deck, s: SharedDeck) => JSON.stringify(pairs(d)) === JSON.stringify(s.cards);

/** How you're getting on with a set, for the others to see. */
export const myStudy = (d: Deck, card: string, me = readMe(), now = new Date()) => {
  const s = streaks(log.get(), now);
  return { id: `member:${card}:${me.id}`, kind: 'member' as const, in: card, by: me.id, name: me.name || 'Someone', streak: s.now, day: s.today ? dayOf(now) : dayOf(now) - 1, known: d.cards.filter((c) => c.box >= 3).length, of: d.cards.length };
};
/** A streak that hasn't been kept up since is over, whatever it said at the time. */
export const streakNow = (m: Member, today: number) => (m.day >= today - 1 ? m.streak : 0);

/** Puts a set on a board of its own. Returns what the board's called, or nothing if it didn't go through. */
export async function shareDeck(d: Deck): Promise<string | null> {
  const code = newSyncCode();
  const now = Date.now();
  const card = crypto.randomUUID();
  const items = [
    { id: 'board', kind: 'board', name: d.name.slice(0, 30) },
    { id: card, kind: 'deck', title: d.name.slice(0, 80), cards: pairs(d), made: now },
    myStudy(d, card),
    { id: crypto.randomUUID(), kind: 'list', title: 'To do before the test', made: now + 1 },
  ].map((i) => ({ ...i, at: now }));
  if (!(await startBoard(code, Object.fromEntries(items.map((i) => [i.id, i])) as unknown as Board))) return null;
  decks.set(decks.get().map((k) => (k.id === d.id ? { ...k, shared: { code, card } } : k)));
  return keepBoard(code, d.name);
}
/** Gets a shared set onto this device, or brings the one that's here up to date, keeping how well each card's known. */
export function takeDeck(code: string, s: SharedDeck): Deck {
  const all = decks.get();
  const was = all.find((d) => d.shared?.card === s.id);
  let name = was?.name ?? s.title;
  for (let n = 2; !was && all.some((d) => d.name.toLowerCase() === name.toLowerCase()); n++) name = `${s.title} ${n}`;
  const d = { ...withCards(was, was?.id ?? crypto.randomUUID(), name, s.cards.map(([front, back]) => ({ front, back }))), shared: { code, card: s.id } };
  decks.set([d, ...all.filter((k) => k.id !== d.id)]);
  return d;
}
/** Tells the others after a go through the cards, without having to open the board. */
export function tellOthers(d: Deck) {
  if (!d.shared) return;
  const { code, card } = d.shared;
  void addToBoard(code, (b) => (b[card]?.kind === 'deck' && !b[card].gone ? [myStudy(d, card)] : []));
}
