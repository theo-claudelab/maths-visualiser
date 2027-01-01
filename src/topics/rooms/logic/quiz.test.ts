import { describe, expect, it } from 'vitest';
import { findSource, makeQuiz, pointsFor, sources } from './quiz';
import { readRoom, readState } from './room';
import type { QuizStage } from './room';

const deck = { id: 'd1', name: 'Spanish food', cards: ['a', 'b', 'c', 'd', 'e'].map((x) => ({ front: `f${x}`, back: `b${x}`, box: 0, due: 0 })) };
/** The same numbers every time. */
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

describe('questions', () => {
  it.each(sources([deck]).map((s) => s.id))('%s has one right answer among four different ones', (id) => {
    for (const seed of [1, 7, 99]) {
      const all = makeQuiz(id, 15, [deck], seeded(seed));
      expect(all.length).toBe(id.startsWith('deck') ? 5 : 15);
      for (const q of all) {
        expect(new Set(q.options.map((o) => o.toLowerCase())).size).toBe(4);
        expect(q.right).toBeGreaterThanOrEqual(0);
        expect(q.q.length).toBeLessThanOrEqual(200);
        expect(Math.max(...q.options.map((o) => o.length))).toBeLessThanOrEqual(80);
      }
      expect(new Set(all.map((q) => q.q)).size).toBe(all.length);
    }
  });
  it('asks the cards it was given', () => { const [q] = makeQuiz('deck:d1', 1, [deck]); expect(q.options[q.right]).toBe(q.q.replace('f', 'b')); });
  it('leaves out sets that are too small', () => expect(sources([{ ...deck, cards: deck.cards.slice(0, 3) }]).some((s) => s.id === 'deck:d1')).toBe(false));
  it('works out sums right', () => {
    for (const q of makeQuiz('sums', 15, [], seeded(5))) {
      const sum = q.q.replace('−', '-').replace('×', '*').replace('÷', '/').replace('²', '**2').replace(/(\d+)% of (\d+)/, '$1*$2/100');
      expect(Number(q.options[q.right])).toBeCloseTo(Number(new Function(`return ${sum}`)()));
    }
  });
  it('finds what it is about', () => {
    expect(findSource('spanish food', [deck])).toBe('deck:d1');
    expect(findSource('biology', [])).toBe('biology');
    expect(findSource('math', [])).toBe('sums');
    expect(findSource('knitting', [])).toBeNull();
  });
});
it('pays more for being quick', () => {
  expect(pointsFor(true, 0)).toBe(1000);
  expect(pointsFor(true, 20_000)).toBe(500);
  expect(pointsFor(true, 99_000)).toBe(500);
  expect(pointsFor(false, 0)).toBe(0);
});
it('reads asking for one', () => {
  expect(readRoom('live quiz')).toEqual({ code: null, quiz: '' });
  expect(readRoom('host a quiz')).toEqual({ code: null, quiz: '' });
  expect(readRoom('live quiz on Spanish food')).toEqual({ code: null, quiz: 'Spanish food' });
  expect(readRoom('quiz')).toBeNull();
  expect(readRoom('quiz with friends')).toMatchObject({ code: null });
});
it('fits in what a room can send, with everyone there, and checks what comes back', () => {
  const ids = Array.from({ length: 8 }, (_, i) => `abcdef012${i}`);
  const all = <T,>(v: T) => Object.fromEntries(ids.map((i) => [i, v]));
  const stage: QuizStage & { v: number; by: string } = { v: 40, by: ids[0], kind: 'quiz', host: ids[0], title: 'x'.repeat(60), n: 15, of: 15, phase: 'show', q: 'q'.repeat(200), options: Array.from({ length: 4 }, () => 'o'.repeat(80)), right: 3, scores: all(15_000), names: all('n'.repeat(20)), picks: all([3, 1000] as [number, number]) };
  const body = JSON.stringify({ code: 'ABC234', id: crypto.randomUUID(), name: 'n'.repeat(20), state: { stage, play: { v: 40, at: 2, ms: 12_345 }, wave: { e: '🎉', n: 9 } } });
  expect(body.length).toBeLessThan(4096);
  expect(readState({ stage, play: { v: 40, at: 2 } })?.stage).toEqual(stage);
  expect(readState({ stage: { ...stage, options: ['a'] }, play: {} })).toBeNull();
  expect(readState({ stage: { ...stage, right: 9 }, play: {} })).toBeNull();
  expect(readState({ stage: { ...stage, scores: { a: 'lots' } }, play: {} })).toBeNull();
});
