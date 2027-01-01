import { expect, it } from 'vitest';
import { beats, check, pieces, readEssay, sentences } from './essay';

it('tells sentences apart', () => {
  expect(sentences('Dr. Smith left at 5 p.m. today. Why? He was late! “Go home.” ok').map((s) => s.text)).toEqual(['Dr. Smith left at 5 p.m. today.', 'Why?', 'He was late!', '“Go home.”', 'ok']);
  expect(sentences('A title\n\nIt costs 3.50 now.').map((s) => s.words)).toEqual([2, 4]);
  const t = '  One two. Three four.';
  expect(sentences(t).map((s) => t.slice(s.at, s.at + s.text.length))).toEqual(['One two.', 'Three four.']);
});
it('counts beats', () => {
  for (const [w, n] of Object.entries({ cat: 1, table: 2, water: 2, education: 4, walked: 1, wanted: 2, make: 1, beautiful: 3, idea: 3, science: 2 })) expect([w, beats(w)], w).toEqual([w, n]);
});
it('gives simple writing a lower level than hard writing', () => {
  const easy = check('The cat sat on the mat. The dog ran to the park. We had fun in the sun. It was a good day for us all. Then we went home to eat and sleep.').grade!;
  const hard = check('The implementation of comprehensive environmental regulation necessitates considerable international cooperation, particularly where multinational corporations systematically externalize the consequences of industrial production upon economically disadvantaged communities throughout many developing nations and neighboring territories.').grade!;
  expect(easy).toBeLessThan(4);
  expect(hard).toBeGreaterThan(16);
  expect(check('Too short.').grade).toBeNull();
});
it('finds long sentences, tired words and the same start', () => {
  const long = `${'word '.repeat(31).trim()}.`;
  const c = check(`The river is very wide. The river floods. The river moves a lot. Every river matters. ${long}`);
  expect(c.long).toHaveLength(1);
  expect(c.repeats).toContainEqual({ word: 'river', times: 4 });
  expect(c.weak.map((w) => w.word)).toEqual(['very', 'a lot']);
  expect(c.starts).toEqual([{ word: 'The', times: 3, at: 0 }]);
  expect(check('Everything justifies goodness').weak).toEqual([]);
});
it('puts the pieces back together', () => {
  const t = 'I think the plan is very good. I think it works. I think so.';
  const p = pieces(t, check(t).spots);
  expect(p.map((x) => x.text).join('')).toBe(t);
  expect(p.filter((x) => x.kind === 'weak').length).toBeGreaterThan(3);
});
it('knows when it’s asked for', () => {
  expect(readEssay('essay helper')).toEqual({ goal: null });
  expect(readEssay('500 word essay')).toEqual({ goal: 500 });
  expect(readEssay('check my essay')).toBeTruthy();
  expect(readEssay('reading level of my essay')).toBeTruthy();
  for (const no of ['reading level', 'essay due friday', 'essays', 'reading', '5000000 word essay']) expect(readEssay(no), no).toBeNull();
});
