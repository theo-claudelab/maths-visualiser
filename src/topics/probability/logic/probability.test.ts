import { describe, expect, it } from 'vitest';
import { Fraction } from '@/core/math/fraction';
import { checkProbability, readBag, readDice, readTable, recogniseProbability, solveBag, solveDice, solveTable } from './probability';

describe('probability tables', () => {
  it('reads tables', () => {
    expect(readTable('red 0.2, blue 0.35, green x, yellow 2x')?.outcomes).toHaveLength(4);
    expect(readTable('P(heads) = 0.5, P(tails) = ?')?.outcomes[1]).toEqual({ label: 'tails', raw: '?' });
    expect(readTable('2x + 3y = 13, x - y = 4')).toBeNull();
    expect(readTable('y > 1, x < 3')).toBeNull();
  });
  it('solves for x using "add up to 1"', () => {
    const s = solveTable('red 0.2, blue 0.35, green x, yellow 2x');
    expect(s.letterValue?.toString()).toBe('3/20');
    expect(s.answer).toBe('x = 0.15');
    expect(s.outcomes.map((o) => o.value.toString())).toEqual(['1/5', '7/20', '3/20', '3/10']);
    expect(s.steps[0].title).toBe('The probabilities add up to 1');
    expect(s.steps[0].frames![0].map((t) => t.tex).join(' ')).toContain('= 1');
  });
  it('fills a single ? and expected frequencies', () => {
    const s = solveTable('red 1/4, blue 1/3, green ?, 120 spins');
    expect(s.outcomes[2].value.toString()).toBe('5/12');
    expect(s.trials).toBe(120);
    expect(s.steps.some((st) => st.title === 'Expected frequency')).toBe(true);
  });
  it('accepts percentages', () => {
    expect(solveTable('win 30%, lose 50%, draw ?').outcomes[2].value.toString()).toBe('1/5');
  });
  it('warns when given probabilities do not add to 1', () => {
    expect(solveTable('red 0.5, blue 0.6').steps[0].tone).toBe('warning');
  });
});

describe('bags and tree diagrams', () => {
  it('reads bags', () => {
    expect(readBag('3 red and 5 blue counters, two picked without replacement')).toEqual({
      colours: [{ name: 'red', count: 3 }, { name: 'blue', count: 5 }],
      replace: false,
    });
    expect(readBag('a bag has 4 green 6 yellow, pick 2 with replacement')?.replace).toBe(true);
    expect(readBag('red 0.2, blue 0.3')).toBeNull();
  });
  it('without replacement', () => {
    const s = solveBag('3 red and 5 blue counters, two picked without replacement');
    expect(s.second[0].map(String)).toEqual(['2/7', '5/7']);
    const q = Object.fromEntries(s.questions.map((x) => [x.label, x.p.toString()]));
    expect(q['both red']).toBe('3/28');
    expect(q['both blue']).toBe('5/14');
    expect(q['the same colour']).toBe('13/28');
    expect(q['different colours']).toBe('15/28');
    expect(q['at least one red']).toBe('9/14');
    expect(s.outcomes.reduce((a, o) => a.add(o.p), Fraction.ZERO).toString()).toBe('1');
  });
  it('with replacement and three colours', () => {
    const s = solveBag('bag with 2 red 3 blue 5 green, pick 2 with replacement');
    expect(s.outcomes).toHaveLength(9);
    expect(s.questions[0].p.toString()).toBe('1/25');
  });
});

describe('dice', () => {
  it('reads events', () => {
    expect(readDice('two dice, total of 7')?.event).toBe('a total of 7');
    expect(readDice('roll two dice, sum more than 9')?.event).toBe('a total more than 9');
    expect(readDice('two dice, a double')?.event).toBe('a double');
    expect(readDice('3x + 2 = 5')).toBeNull();
  });
  it('counts outcomes', () => {
    expect(solveDice('two dice, total of 7').p.toString()).toBe('1/6');
    expect(solveDice('two dice, sum more than 9').count).toBe(6);
    expect(solveDice('two dice, a double').p.toString()).toBe('1/6');
    expect(solveDice('two dice, product is 12').count).toBe(4);
    expect(solveDice('two dice, prime total').count).toBe(15);
  });
});

describe('routing and checking', () => {
  it('picks the right kind', () => {
    expect(recogniseProbability('two dice, total of 7')?.kind).toBe('dice');
    expect(recogniseProbability('3 red 5 blue, pick two without replacement')?.kind).toBe('bag');
    expect(recogniseProbability('red 0.2, blue 0.35, green x, yellow 2x')?.kind).toBe('table');
    expect(recogniseProbability('3x - 5 < 10')).toBeNull();
  });
  it('checks probabilities', () => {
    const t = Fraction.of(3, 28);
    expect(checkProbability('3/28', t, 'P').status).toBe('correct');
    expect(checkProbability('6/56', t, 'P').status).toBe('correct');
    expect(checkProbability('0.107', t, 'P').status).toBe('partial');
    expect(checkProbability('1.2', t, 'P').message).toMatch(/between 0 and 1/);
  });
});
