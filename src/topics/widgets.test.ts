import { describe, expect, it } from 'vitest';
import { route } from '@/core/router';
import { topics } from '@/topics';
import { billQuestion, readBill, settle } from './bill/logic/bill';
import { PATTERNS, breathAt } from './breathe/logic/breathe';
import { calculate, calculatorQuestion, readCalculator } from './calculator/logic/calculate';
import { password, readChance } from './chance/logic/chance';
import { fromHsv, readColour, toHex, toHsv } from './colour/logic/colour';
import { CURRENCIES, moneyQuestion, readMoney } from './currency/logic/currency';
import { compile, intersections, keyPoints, pieces, readGraph, startView } from './grapher/logic/grapher';
import { loanQuestion, readLoan, repay } from './loan/logic/loan';
import { metronomeQuestion, readMetronome, tapTempo } from './metronome/logic/metronome';
import { readTimer, timerQuestion } from './timer/logic/timer';
import { LANGUAGES, readTranslate, translateQuestion } from './translate/logic/translate';
import { KINDS, readUnits, unitQuestion, unitsOf } from './units/logic/units';

/** Controls work by rewriting the question, so each question they write has to read back as the same thing. */
const lands = (q: string) => {
  const r = route(q, topics);
  return r.kind === 'match' ? r.module.id : r.kind;
};
describe('what the controls write reads back the same', () => {
  it('units: every pair', () => {
    for (const k of KINDS)
      for (const a of unitsOf(k))
        for (const b of unitsOf(k).filter((u) => u !== a)) {
          const q = unitQuestion('-2.5', a, b);
          expect(readUnits(q), q).toMatchObject({ value: -2.5, from: a, to: b });
          expect(lands(unitQuestion('3', a, b)), q).toBe('units');
        }
  });
  it('currencies: every pair', () => {
    const codes = Object.keys(CURRENCIES);
    for (const from of codes) for (const to of codes) if (from !== to) {
      expect(readMoney(moneyQuestion('12.5', from, to))).toEqual({ amount: 12.5, from, to });
      expect(lands(moneyQuestion('12.5', from, to))).toBe('currency');
    }
  });
  it('languages', () => {
    for (const [to] of LANGUAGES) for (const text of ['where is the 9 to 5 bus?', 'I am in love', '']) {
      const t = { text, from: text ? null : 'en', to };
      expect(readTranslate(translateQuestion(t)), translateQuestion(t)).toEqual(t);
      const known = { text, from: 'es', to };
      expect(readTranslate(translateQuestion(known))).toEqual(known);
    }
  });
  it('the rest', () => {
    for (const b of [{ amount: 42.5, tip: 12.5, people: 1, sign: '£' }, { amount: 0, tip: 0, people: 20, sign: '$' }]) expect(readBill(billQuestion(b))).toEqual(b);
    for (const l of [{ amount: 250000, rate: 4.5, years: 25, sign: '£', mortgage: true }, { amount: 9000, rate: 0, years: 1.5, sign: '€', mortgage: false }]) {
      expect(readLoan(loanQuestion(l))).toEqual(l);
      expect(lands(loanQuestion(l))).toBe('loan');
    }
    for (const b of [{ bpm: 30, beats: 2 }, { bpm: 240, beats: 6 }]) expect(readMetronome(metronomeQuestion(b))).toEqual(b);
    for (const seconds of [45, 60, 90, 3600, 5405]) for (const name of ['', 'pasta', 'Mum’s cake', 'batch 2']) expect(readTimer(timerQuestion(seconds, name))).toEqual({ kind: 'timer', seconds, name });
    for (const p of PATTERNS) expect(lands(p.ask)).toBe('breathe');
  });
  it('calculator keys, one at a time', () => {
    const reads = (q: string) => { try { const c = calculate(q); return !!c && !c.partial; } catch { return false; } };
    for (const typed of ['12 × 7 + 3', '√(16) ÷ 2', 'sin(30)', '2^10', '5!', '3.25', '7²', '1 ÷ 0']) {
      for (let i = 0; i <= typed.length; i++) {
        const text = typed.slice(0, i).trim();
        expect(['calculator', 'surds', 'fractions', 'trigonometry', 'quadratics', 'algebra', 'factors']).toContain(lands(calculatorQuestion(text, reads)));
      }
    }
    expect(readCalculator('= 12 +')).toMatchObject({ text: '12 +', sum: null });
    expect(readCalculator('= 1 / 0')?.error).toContain('divide by 0');
    expect(readCalculator('= 87')?.sum?.value).toBe(87);
    expect(readCalculator('calculator watch')).toBeNull();
  });
});

describe('grapher', () => {
  const at = (s: string, x: number) => compile(s)?.f(x, 'degrees');
  it.each<[string, number, number]>([
    ['x^2 - 4', 3, 5], ['-x^2', 3, -9], ['2x(x + 1)', 2, 12], ['(x+1)(x-2)', 4, 10], ['1/(2x)', 2, 0.25], ['1/2x', 4, 2], ['x³ − 3x', 2, 2], ['2sin x', 30, 1], ['sin 2x', 15, 0.5], ['sin(x) + 1', 90, 2],
    ['sin^2 x', 30, 0.25], ['|x - 5|', 2, 3], ['2|x|', -3, 6], ['x^(1/3)', -8, -2], ['e^x', 0, 1], ['√(x + 5)', 4, 3], ['sqrt x', 9, 3], ['3', 7, 3], ['x sin x', 90, 90], ['2^-x', 1, 0.5],
  ])('%s at %d', (s, x, y) => expect(at(s, x)).toBeCloseTo(y, 9));
  it.each(['x +', 'xy', 'hello', '', 'x))', 'a^2'])('"%s" is not a formula', (s) => expect(compile(s)).toBeNull());
  it('reads questions, and leaves lines and equations to their topics', () => {
    expect(readGraph('graph x^2, 2x + 3')?.curves.map((c) => c.text)).toEqual(['x^2', '2x + 3']);
    expect(readGraph('y = x^2')?.curves).toHaveLength(1);
    expect(['y = 2x + 1', 'sin x = 0.5', 'x^2 = 4', 'graph paper', 'sin 45', 'y > x^2'].map((s) => readGraph(s))).toEqual(Array(6).fill(null));
    expect(['y = 2x + 1', 'sin 45', 'x^2 + 5x + 6 = 0', 'graph sin x, cos x', 'graph y = 2x + 1'].map(lands)).toEqual(['lines', 'trigonometry', 'quadratics', 'grapher', 'grapher']);
  });
  const view = { x0: -10, x1: 10, y0: -10, y1: 10 };
  const f = (s: string) => (x: number) => compile(s)!.f(x, 'degrees');
  it('finds key points', () => {
    const p = keyPoints(f('x^3 - 3x'), view);
    expect(p.filter((q) => q.kind === 'root').map((q) => q.x)).toEqual([expect.closeTo(-1.73205, 4), 0, expect.closeTo(1.73205, 4)]);
    expect(p.find((q) => q.kind === 'max')).toMatchObject({ x: expect.closeTo(-1, 4), y: expect.closeTo(2, 4) });
    expect(p.find((q) => q.kind === 'min')).toMatchObject({ x: expect.closeTo(1, 4), y: expect.closeTo(-2, 4) });
    expect(intersections(f('x^2'), f('2x + 3'), view).map((q) => [q.x, q.y])).toEqual([[expect.closeTo(-1, 4), expect.closeTo(1, 4)], [expect.closeTo(3, 4), expect.closeTo(9, 4)]]);
  });
  it('is not fooled by jumps', () => {
    expect(keyPoints(f('1/x'), view)).toEqual([]);
    expect(pieces(f('1/x'), view)).toHaveLength(2);
    const tan = startView([compile('tan x')!], 'degrees');
    expect(pieces(f('tan x'), tan)).toHaveLength(5);
    expect(keyPoints(f('tan x'), tan).filter((q) => q.kind === 'root').map((q) => Math.round(q.x))).toEqual([-360, -180, 0, 180, 360]);
    expect(keyPoints(f('tan x'), tan).filter((q) => q.kind === 'max' || q.kind === 'min')).toEqual([]);
  });
});

describe('sums behind the sliders', () => {
  it('bills', () => {
    expect(settle({ amount: 90, tip: 0, people: 4, sign: '£' })).toEqual({ tip: 0, total: 90, each: 22.5 });
    expect(settle({ amount: 100, tip: 0, people: 3, sign: '£' }).each).toBe(33.34);
    expect(readBill('split £90 between 4')).toMatchObject({ amount: 90, tip: 0, people: 4 });
    expect(readBill('split £60 in the ratio 2:3')).toBeNull();
  });
  it('loans', () => {
    const r = repay({ amount: 250000, rate: 4.5, years: 25, sign: '£', mortgage: true });
    expect(r.monthly).toBeCloseTo(1389.58, 1);
    expect(r.balance).toHaveLength(26);
    expect(r.balance[25]).toBeCloseTo(0, 3);
    expect(repay({ amount: 1200, rate: 0, years: 1, sign: '£', mortgage: false })).toMatchObject({ monthly: 100, interest: 0 });
  });
  it('tempo, breath, passwords, colours', () => {
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(breathAt(PATTERNS[1], 4)).toMatchObject({ say: 'Hold', full: 1 });
    expect(breathAt(PATTERNS[1], 17)).toMatchObject({ say: 'Breathe in', rounds: 1 });
    expect(password(12, { digits: true, symbols: false })).toMatch(/^(?=.*\d)[a-zA-Z\d]{12}$/);
    expect(readChance('strong password 20 characters')).toEqual({ kind: 'password', length: 20 });
    for (const hex of ['#8b8cf8', '#000000', '#ffffff', '#12ab9f', '#ff0001']) expect(toHex(fromHsv(...toHsv(readColour(hex)!)))).toBe(hex);
  });
  it('words that open a tool', () => {
    expect(['calculator', 'translate', 'metronome', 'unit converter', 'currency converter', 'mortgage calculator', 'tip calculator', 'color picker', 'password generator', 'spin the wheel', 'breathing exercise', 'graphing calculator'].map(lands)).toEqual(['calculator', 'translate', 'metronome', 'units', 'currency', 'loan', 'bill', 'colour', 'chance', 'chance', 'breathe', 'grapher']);
  });
});
