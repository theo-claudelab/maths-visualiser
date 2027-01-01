import { describe, expect, it } from 'vitest';
import type { Game } from '@/topics/sports/logic/sports';
import { mergeBoards, readBoard } from './board';
import type { Board, Item } from './board';
import { freshRounds, leaderboard, picksId, unsettled, weekOf } from './picks';
import { balances, readCents, settle } from './split';
import { readBoardQuery } from './store';
import { streakNow } from './study';
import type { Member } from './study';

describe('splitting costs', () => {
  it('always adds up', () => {
    const b = balances(['a', 'b', 'c'], [{ amount: 1000, paid: 'a', for: ['a', 'b', 'c'] }, { amount: 1000, paid: 'a', for: ['a', 'b', 'c'] }]);
    expect([...b.values()].reduce((x, y) => x + y)).toBe(0);
    expect(b.get('a')).toBeGreaterThan(1332);
  });
  it('takes the fewest payments', () => {
    // The biggest first would take four here; paired off right, it's three
    const pays = settle(new Map([['a', 7], ['b', 5], ['c', -4], ['d', -3], ['e', -5]]));
    expect(pays).toHaveLength(3);
    expect(settle(new Map([['a', 600], ['b', 500], ['c', 400], ['d', -500], ['e', -700], ['f', -300]]))).toHaveLength(4);
    expect(settle(new Map([['a', 0]]))).toEqual([]);
  });
  it('settles everyone, however many', () => {
    for (const n of [2, 5, 9, 14, 20]) {
      const owed = new Map(Array.from({ length: n }, (_, i) => [`p${i}`, ((i * 7919) % 601) - 300] as [string, number]));
      owed.set('p0', owed.get('p0')! - [...owed.values()].reduce((a, b) => a + b));
      const left = new Map(owed);
      const pays = settle(owed);
      for (const p of pays) left.set(p.from, left.get(p.from)! + p.amount), left.set(p.to, left.get(p.to)! - p.amount);
      expect([...left.values()].every((v) => v === 0)).toBe(true);
      expect(pays.length).toBeLessThan(n);
      expect(pays.every((p) => p.amount > 0)).toBe(true);
    }
  });
  it('reads money', () => {
    expect(['12.50', '$1,200', '£3', '.5', '12,50'].map(readCents)).toEqual([1250, 120000, 300, 50, 1250]);
    expect(['', 'x', '-4', '1.234', '0'].map(readCents)).toEqual([null, null, null, null, null]);
  });
});

const START = Date.UTC(2027, 0, 10, 18);
const side = (name: string, score: number | null) => ({ id: name, name, badge: null, score });
const game = (id: string, at: number, h: number | null = null, a: number | null = null): Game => ({ id, at, home: side(`H${id}`, h), away: side(`A${id}`, a), state: h === null ? 'soon' : 'done', status: '', venue: null, league: '', round: 1, season: '' });
const put = (b: Board, ...items: Omit<Item, 'at'>[]) => ({ ...b, ...Object.fromEntries(items.map((i) => [i.id, { at: 1, ...i } as Item])) });
const picks = (by: string, p: Record<string, ['h' | 'a' | 'd', number]>) => ({ id: picksId('c', weekOf(START), by), kind: 'picks', in: 'c', week: weekOf(START), by, name: by, picks: p }) as Omit<Item, 'at'>;
describe('predictions', () => {
  it('puts Monday night with the weekend before', () => {
    expect(weekOf(Date.UTC(2027, 0, 12, 1, 15))).toBe(weekOf(START));
    expect(weekOf(Date.UTC(2027, 0, 15, 1, 15))).toBe(weekOf(START) + 1);
  });
  it('only counts picks made before the start, and keeps results', () => {
    let b = put({}, ...freshRounds({}, 'c', [game('1', START), game('2', START)]));
    b = put(b, picks('Ann', { 1: ['h', START - 1000], 2: ['a', START - 1000] }), picks('Bo', { 1: ['h', START + 3_600_000], 2: ['h', START - 1] }));
    expect(unsettled(b, 'c', START + 4 * 3_600_000)).toEqual(['1', '2']);
    b = put(b, ...freshRounds(b, 'c', [game('1', START, 21, 14), game('2', START, 3, 10)]));
    expect(leaderboard(b, 'c')).toEqual([{ by: 'Ann', name: 'Ann', right: 2, of: 2 }, { by: 'Bo', name: 'Bo', right: 0, of: 1 }]);
    // Someone with an old copy of the schedule doesn't undo it, and there's nothing to write when nothing's new
    expect(freshRounds(b, 'c', [game('1', START)])).toEqual([]);
    expect(unsettled(b, 'c', START + 4 * 3_600_000)).toEqual([]);
    expect(readBoard(b)).toEqual(b);
  });
  it('keeps a moved game in the week it was picked in', () => {
    const b = put({}, ...freshRounds({}, 'c', [game('1', START)]));
    const moved = freshRounds(b, 'c', [game('1', START + 20 * 86_400_000)]);
    expect(moved.map((r) => r.week)).toEqual([weekOf(START)]);
  });
});
it('throws out things that aren’t right', () => {
  const bad = { a: { id: 'a', at: 1, made: 1, kind: 'cost', in: 'c', what: 'x', amount: -5, paid: 'p', for: [] }, b: { id: 'b', at: 1, made: 1, kind: 'deck', title: 'x', cards: [['a']] }, c: { id: 'c', at: 1, kind: 'picks', in: 'c', week: 1, by: 'x', name: 'x', picks: { 1: ['z', 1] } }, d: { id: 'd', at: 1, made: 1, kind: 'split', title: 'x', money: 'dollars' } };
  expect(readBoard(bad)).toEqual({});
});
it('lets a streak lapse', () => {
  const m = { streak: 5, day: 100 } as Member;
  expect([100, 101, 102].map((d) => streakNow(m, d))).toEqual([5, 5, 0]);
});
it('comes together the same either way round', () => {
  const a = put({}, picks('Ann', { 1: ['h', 1] }));
  const b = put({}, picks('Bo', { 1: ['a', 1] }));
  expect(mergeBoards(a, b)).toEqual(mergeBoards(b, a));
});
it('knows what’s being started', () => {
  const what = (q: string) => { const r = readBoardQuery(q, []); return r?.kind === 'new' ? [r.what, r.league] : r; };
  for (const q of ['split costs with friends', 'split the bills', 'who owes who', 'shared expenses', 'settle up']) expect(what(q), q).toEqual(['split', undefined]);
  expect(what('nfl picks')).toEqual(['league', 'nfl']);
  expect(what('basketball predictions')).toEqual(['league', 'nba']);
  expect(what("weekly pick 'em")).toEqual(['league', undefined]);
  for (const q of ['study with friends', 'share my flashcards', 'study group']) expect(what(q), q).toEqual(['study', undefined]);
  for (const q of ['picks', 'split', 'study', 'predictions', 'weather prediction']) expect(what(q), q).toBeNull();
});
