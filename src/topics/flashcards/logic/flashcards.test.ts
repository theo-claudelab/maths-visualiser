import { describe, expect, it } from 'vitest';
import { dayOf } from '@/core/log';
import { begin, chance, checkTyped, dueIn, mark, putBack, readCards, readFlashcards, review, waits, withCards } from './flashcards';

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
    ({ deck: d, go } = mark(d, go, 1, now));
    expect(go.queue[3]).toBe(first);
    let turns = 0;
    while (go.queue.length && turns++ < 50) ({ deck: d, go } = mark(d, go, 3, now));
    expect(turns).toBe(6);
    expect(go).toMatchObject({ done: 6, missed: [first] });
    expect(d.cards[first]).toMatchObject({ box: 1, due: dayOf(now) + 1 });
  });
  it('waits longer for ones you know', () => {
    let d = deck(1);
    const gaps: number[] = [];
    let day = now;
    for (let i = 0; i < 5; i++) {
      d = mark(d, begin(d, day, true), 3, day).deck;
      gaps.push(d.cards[0].due - dayOf(day));
      expect(dueIn(d, day)).toHaveLength(0);
      day = new Date(d.cards[0].due * 86_400_000 + 43_200_000);
      expect(dueIn(d, day)).toHaveLength(1);
    }
    // The first wait is the third weight, and each one after is a good bit longer
    expect(gaps[0]).toBe(4);
    for (let i = 1; i < 5; i++) expect(gaps[i] / gaps[i - 1]).toBeGreaterThan(2);
    expect(gaps[4]).toBeLessThanOrEqual(365);
  });
  it('keeps what you know when the list is edited', () => {
    const d = mark(deck(2), begin(deck(2), now, true, () => 0.1), 3, now).deck;
    const e = withCards(d, d.id, 'New', [{ front: 'f0', back: 'changed' }, { front: 'new', back: 'card' }]);
    expect(e.cards[0]).toMatchObject({ back: 'changed', box: d.cards[0].box });
    expect(e.cards[1].box).toBe(0);
  });
});
describe('remembering', () => {
  const today = dayOf(now);
  const card = { front: 'a', back: 'b', box: 0, due: 0 };
  it('waits longer for a better grade', () => {
    for (const c of [card, { ...card, box: 3, due: today }, { ...card, box: 2, due: today, s: 2, d: 9, last: today - 2 }]) {
      const w = waits(c, today);
      expect(w[1]).toBe(1);
      expect(w[2]).toBeLessThan(w[3]);
      expect(w[3]).toBeLessThan(w[4]);
    }
    expect(waits(card, today)).toEqual({ 1: 1, 2: 1, 3: 4, 4: 14 });
  });
  it('carries on from cards saved the old way', () => {
    const old = { ...card, box: 4, due: today };
    expect(chance(old, today)).toBeCloseTo(0.9, 2);
    expect(waits(old, today)[3]).toBeGreaterThan(16);
  });
  it('is less sure as time goes on', () => expect(chance({ ...card, s: 5, d: 5, last: today - 20 }, today)).toBeLessThan(chance({ ...card, s: 5, d: 5, last: today - 5 }, today)));
  it('forgets a card without going back to nothing', () => {
    const d = { id: 'x', name: 'x', cards: [{ ...card, box: 5, due: today, s: 40, d: 5, last: today - 40 }] };
    const after = mark(d, begin(d, now, false), 1, now).deck.cards[0];
    expect(after.s).toBeLessThan(40);
    expect(after.s).toBeGreaterThan(1);
  });
  it('reviews every set, likeliest forgotten first and new ones last', () => {
    const a = { id: 'a', name: 'A', cards: [{ ...card, front: 'new' }, { ...card, front: 'shaky', s: 2, d: 5, last: today - 30, box: 1, due: today - 28 }] };
    const b = { id: 'b', name: 'B', cards: [{ ...card, front: 'firm', s: 30, d: 5, last: today - 30, box: 4, due: today }, { ...card, front: 'later', s: 9, d: 5, last: today, box: 3, due: today + 9 }] };
    const r = review([a, b], now);
    expect(r.deck.cards.map((c) => c.front)).toEqual(['shaky', 'firm', 'new']);
    expect(r.from).toEqual(['a', 'b', 'a']);
    expect(review([a, b], now, 2).left).toBe(1);
    expect(putBack([a, b], 'b', { ...r.deck.cards[1], due: 9 })[1].cards[0].due).toBe(9);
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
  expect(readFlashcards('review my flashcards')).toEqual({ name: null, review: true });
  expect(readFlashcards('daily review')).toEqual({ name: null, review: true });
  expect(readFlashcards('flash flood')).toBeNull();
});
