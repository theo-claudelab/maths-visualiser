import { expect, it } from 'vitest';
import { TOP, arrange, counted, ranked } from './uses';
import type { Use } from './uses';

const DAY = 86_400_000;
const groups = [{ name: 'A', topics: ['a', 'b', 'c'] }, { name: 'B', topics: ['d', 'e'], opens: ['d'] }, { name: 'C', topics: ['f', 'g'] }].map((g) => ({ ...g, topics: g.topics.map((id) => ({ id })) }));
const ids = (g: ReturnType<typeof arrange>) => g.map((x) => [x.name, ...x.topics.map((t) => t.id)]);

it('puts what is used most first, and lately counts for more', () => {
  let u: Use[] = [];
  for (let i = 0; i < 4; i++) u = counted(u, 'a', 0);
  for (let i = 0; i < 3; i++) u = counted(u, 'g', 40 * DAY);
  expect(ranked(u, 40 * DAY)).toEqual(['g', 'a']);
  expect(ranked(u, 0)[0]).toBe('a');
  expect(ranked(u, 400 * DAY)).toEqual([]);
});
it('leaves the order alone until there is something to go by', () => expect(arrange(groups, ['g', 'a'])).toBe(groups));
it('moves the most used to the front and loses nothing', () => {
  const out = arrange(groups, ['g', 'd', 'e', 'gone']);
  expect(ids(out)).toEqual([[TOP, 'g', 'd', 'e'], ['C', 'f'], ['A', 'a', 'b', 'c']]);
  expect(out[0].opens).toEqual(['d']);
});
