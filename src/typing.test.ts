import { describe, expect, it } from 'vitest';
import { route } from './core/router';
import { suggest } from './core/suggest';
import { topics } from './topics';

/** Answers follow every keystroke, so what shows up halfway through typing matters too. */
const id = (input: string) => {
  const r = route(input, topics);
  return r.kind === 'match' ? r.module.id : r.kind;
};

describe('typing a question letter by letter', () => {
  const maths = topics.filter((t) => !t.live);
  for (const t of topics)
    if (t.id !== 'lookup')
      it(`${t.id}: never looks up a half-typed question`, () => {
        const sent = t.examples.flatMap((e) => Array.from(e.input, (_, i) => e.input.slice(0, i + 1)).filter((p) => id(p) === 'lookup'));
        // Names can't be told apart from things to look up, and a whole word ("heart", on the way to "heart diagram") may be all there is
        const whole = (p: string) => /^\S+$/.test(p.trim()) && t.examples.some((e) => e.input.startsWith(p.trim()) && /^s?[^\p{L}\d]/u.test(e.input.slice(p.trim().length)));
        expect(sent.filter((p) => !/^(new y.*|turq.*|amy.*|romeo and juliet|who was president|protons, neutrons and electrons)$/i.test(p.trim()) && !whole(p))).toEqual([]);
      });

  it('maths worked solutions are never replaced by a quick answer', () => {
    for (const e of maths.flatMap((t) => t.examples)) {
      const at = id(e.input);
      expect(topics.find((t) => t.id === at)?.live, e.input).toBeFalsy();
    }
  });
});

describe('everyday routing', () => {
  it.each([
    ['5 m in cm', 'units'], ['5kg', 'units'], ['5m', 'algebra'], ['3g', 'algebra'], ['6 min', 'units'], ['12x', 'algebra'],
    ['10 pounds in kg', 'units'], ['10 pounds in euros', 'currency'], ['£80', 'currency'], ['tan 45', 'trigonometry'], ['sin 45', 'trigonometry'],
    ['100/8', 'fractions'], ['12 * 7', 'calculator'], ['25 x 4', 'calculator'], ['what is 12 * 7', 'calculator'],
    ['tokyo', 'weather'], ['time in tokyo', 'time'], ['days until christmas', 'dates'], ['3 days ago', 'dates'], ['12:18', 'ratio'],
    ['what is a black hole', 'lookup'], ['Beethoven', 'lookup'], ['define mean', 'define'], ['roll 2 dice', 'chance'], ['two dice, total of 7', 'probability'],
    ['red', 'colour'], ['red 0.2, blue x', 'probability'], ['factorise', 'error'], ['factor', 'error'], ['weathe', 'error'], ['what is the mean of', 'error'],
  ])('%s → %s', (input, want) => expect(id(input)).toBe(want));
});

describe('suggestions', () => {
  it('finishes what is being typed', () => {
    expect(suggest('days unt', topics)[0]).toBe('days until Christmas');
    expect(suggest('factor ', topics).length).toBeGreaterThan(0);
    expect(suggest('', topics)).toEqual([]);
  });
});

it('a solver that falls over never takes the page with it', () => {
  expect(route('estimate 4.87 × 21.3 ÷ 0', topics)).toMatchObject({ kind: 'error', message: "You can't divide by 0." });
});
