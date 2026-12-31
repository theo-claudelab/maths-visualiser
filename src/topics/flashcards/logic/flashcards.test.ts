import { describe, expect, it } from 'vitest';
import { dayOf } from '@/core/log';
import { begin, checkTyped, dueIn, mark, readCards, readFlashcards, withCards } from './flashcards';

const now = new Date(2026, 1, 3);
const deck = (n: number) => withCards(undefined, 'x', 'Test', Array.from({ length: n }, (_, i) => ({ front: `f${i}`, back: `b${i}` })));

describe('reading a pasted list', () => {
  it.each([
    ['tabs', 'perro\tdog\ngato\tcat'],
    ['dashes', 'perro - dog\ngato – cat'],
    ['equals', 'perro=dog\ngato = cat'],
    ['colons', '1. perro: dog\n2. gato: cat'],
    ['commas', 'perro, dog\ngato, cat'],
  ])('%s', (_, text) => expect(readCards(text)).toEqual({ cards: [{ front: 'perro', back: 'dog' }, { front: 'gato', back: 'cat' }], skipped: [] }));
  it('keeps hyphens and commas inside a card', () => {
    expect(readCards('mother-in-law - suegra\nred, white - rojo, blanco').cards).toEqual([{ front: 'mother-in-law', back: 'suegra' }, { front: 'red, white', back: 'rojo, blanco' }]);
    expect(readCards('perro - dog\njust a heading\ngato - cat').skipped).toEqual(['just a heading']);
  });
});
describe('going through a deck', () => {
  it('brings a missed card back until it is right', () => {
    let d = deck(6);
    let go = begin(d, now, false, () => 0.5);
    const first = go.queue[0];
    ({ deck: d, go } = mark(d, go, false, now));
    expect(go.queue[3]).toBe(first);
    let turns = 0;
    while (go.queue.length && turns++ < 50) ({ deck: d, go } = mark(d, go, true, now));
    expect(turns).toBe(6);
    expect(go).toMatchObject({ done: 6, missed: [first] });
    expect(d.cards[first]).toMatchObject({ box: 1, due: dayOf(now) + 1 });
  });
  it('waits longer for ones you know', () => {
    let d = deck(1);
    const waits: number[] = [];
    let day = now;
    for (let i = 0; i < 5; i++) {
      d = mark(d, begin(d, day, true), true, day).deck;
      waits.push(d.cards[0].due - dayOf(day));
      expect(dueIn(d, day)).toHaveLength(0);
      day = new Date(d.cards[0].due * 86_400_000 + 43_200_000);
      expect(dueIn(d, day)).toHaveLength(1);
    }
    expect(waits).toEqual([1, 3, 7, 16, 35]);
  });
  it('keeps what you know when the list is edited', () => {
    const d = mark(deck(2), begin(deck(2), now, true, () => 0.1), true, now).deck;
    const e = withCards(d, d.id, 'New', [{ front: 'f0', back: 'changed' }, { front: 'new', back: 'card' }]);
    expect(e.cards[0]).toMatchObject({ back: 'changed', box: d.cards[0].box });
    expect(e.cards[1].box).toBe(0);
  });
});
it('marks typed answers kindly', () => {
  expect(checkTyped('Dog', 'the dog')).toBe('right');
  expect(checkTyped('hound', 'dog / hound')).toBe('right');
  expect(checkTyped('nino', 'niño')).toBe('accents');
  expect(checkTyped('mitochondira', 'mitochondria')).toBe('spelling');
  expect(checkTyped('1775', '1776')).toBe('wrong');
  expect(checkTyped('cat', 'dog')).toBe('wrong');
});
it('reads the question', () => {
  expect(readFlashcards('flashcards')).toEqual({ name: null });
  expect(readFlashcards('my flash cards')).toEqual({ name: null });
  expect(readFlashcards('flashcards Spanish food')).toEqual({ name: 'Spanish food' });
  expect(readFlashcards('flashcards for Unit 3')).toEqual({ name: 'Unit 3' });
  expect(readFlashcards('flash flood')).toBeNull();
});
