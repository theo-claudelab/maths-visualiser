import { describe, expect, it } from 'vitest';
import { open } from '@/topics/practice/logic/bank';
import { readPractice } from '@/topics/practice/logic/practice';
import { active, addMistake, habits, putRight, seedsFor } from './mistakes';
import { slipIn } from './slips';

describe('telling what went wrong', () => {
  it.each([
    ['3x - 5 = 10', 'linear', '-5', 'sign'],
    ['-2x < 6', 'linear', 'x < -3', 'direction'],
    ['x² + 5x + 6 = 0', 'quadratics', 'x = 2 or x = 3', 'sign'],
    ['20% of 85', 'percentages', '170', 'places'],
    ['20% of 85', 'percentages', '18', 'one'],
    ['y = 2x + 1', 'lines', 'm = 1, b = 2', null],
  ])('%s: %s, answered %s', (q, topic, answer, slip) => {
    const question = open(q, topic);
    expect(question, q).not.toBeNull();
    expect(question!.check(answer).status).not.toBe('correct');
    if (slip) expect(slipIn(answer, question!.check)).toBe(slip);
  });
  it('says nothing about an answer that is just wrong', () => expect(slipIn('123', open('3x - 5 = 10', 'linear')!.check)).toBeNull());
});

it('keeps count until they are put right', () => {
  const now = new Date(2027, 0, 1);
  let all = addMistake([], { q: 'a', topic: 'linear', slip: 'sign', wrote: '1' }, now);
  all = addMistake(all, { q: 'b', topic: 'algebra', slip: 'sign', wrote: '2' }, now);
  expect(habits(all)).toMatchObject([{ slip: 'sign', times: 2, topics: ['algebra', 'linear'] }]);
  expect(seedsFor(all, 'sign')).toEqual(['b', 'a']);
  all = putRight(putRight(all, 'a'), 'a');
  expect(active(all).map((m) => m.q)).toEqual(['b']);
});
it('can be practiced', () => {
  expect(readPractice('practice my mistakes')).toEqual({ topic: 'mistakes' });
  expect(readPractice('practice plus and minus signs')).toEqual({ topic: 'slip-sign' });
});
