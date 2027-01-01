import { expect, it } from 'vitest';
import { dayOf } from '@/core/log';
import { teams } from '@/topics/sports/logic/sports';
import { tilesFor } from './now';

const at = (h: number, day = 10) => new Date(2027, 2, day, h); // the 10th is a Wednesday
const T = dayOf(at(0));
const none = { habits: [], homework: [], lessons: [], terms: [], decks: [], plans: [] };
const lots = { ...none, habits: [{ id: 'h', name: 'Read', days: [0, 1, 2, 3, 4, 5, 6], times: null, made: 0, done: [] }], homework: [{ id: 'w', text: 'Essay', due: T + 1, made: 0, done: null }], lessons: [{ id: 'l', name: 'Math', start: 540, end: 600, days: [1, 2, 3, 4, 5] }] };
const team = teams.filter((t) => t.name.includes('Lakers'));
it('goes by the time of day', () => {
  expect(tilesFor(at(7), lots, team, true)).toEqual(["what's next", 'what should I wear']);
  expect(tilesFor(at(12), lots, team, true)).toEqual(['my homework', 'Los Angeles Lakers game']);
  expect(tilesFor(at(19), lots, team, true)).toEqual(['Los Angeles Lakers game', 'my homework']);
  expect(tilesFor(at(19), lots, [], true)).toEqual(['my homework', 'my habits']);
  expect(tilesFor(at(19, 14), none, [], true)).toEqual(['my week']);
});
it('has nothing to say in the evening to someone new', () => {
  expect(tilesFor(at(19), none, [], false)).toEqual([]);
  expect(tilesFor(at(8), none, [], false)).toEqual(['what should I wear']);
});
