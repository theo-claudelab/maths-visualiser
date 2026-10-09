import { Fraction } from '@/core/math/fraction';
import type { CheckResult, Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';

export type PercentKind = 'increase' | 'decrease' | 'percentOf' | 'asPercent' | 'change' | 'reverse' | 'compound' | 'simple';

export interface Bar {
  label: string;
  value: number;
  /** Show this bar from this step index onwards (−1 = from the start). */
  from: number;
  tone?: 'base' | 'new' | 'result';
}

export interface PercentSolution {
  kind: PercentKind;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  /** Exact answer value (a percentage for change/asPercent). */
  value: Fraction;
  unit: 'money' | 'percent' | 'plain';
  money: string;
  bars: Bar[];
}

export class PercentError extends Error {
  name = 'PercentError';
}

const NUM = String.raw`([£$€]?)\s*(\d[\d,]*(?:\.\d+)?)`;
const PCT = String.raw`(\d+(?:\.\d+)?)\s*(?:%|percent|per cent)`;
const num = (s: string) => Fraction.parse(s.replace(/,/g, ''));

/** Recognise a percentages question, or return null. */
export function readPercent(input: string): { kind: PercentKind; a: Fraction; b: Fraction; years?: number; money: string; dep?: boolean } | null {
  const t = input.trim().toLowerCase().replace(/\s+/g, ' ');
  const money = (/[£$€]/.exec(input) ?? [''])[0];
  let m: RegExpExecArray | null;

  // Compound / simple interest, depreciation: "£2000 at 3% for 5 years"
  if ((m = new RegExp(`${NUM}.*?${PCT}.*?(\\d+) years?`).exec(t)) && /year|annum|compound|interest|depreciat|grow|per year/.test(t)) {
    const dep = /depreciat|decreas|loses|falls|reduc/.test(t);
    const simple = /simple/.test(t);
    return { kind: simple ? 'simple' : 'compound', a: num(m[2]), b: num(m[3]), years: Number(m[4]), money, dep };
  }
  // Reverse: "after a 20% increase it costs £60"
  if ((m = new RegExp(`after (?:an? )?${PCT} (increase|rise|decrease|reduction|discount|sale|decline)\\D*?${NUM}`).exec(t)) || (m = new RegExp(`(?:original|before).*?${PCT} (increase|rise|decrease|reduction|discount|sale|decline)\\D*?${NUM}`).exec(t))) {
    const up = /increase|rise/.test(m[2]);
    return { kind: 'reverse', a: num(m[4]), b: up ? num(m[1]) : num(m[1]).neg(), money };
  }
  // Increase / decrease: "increase 80 by 15%", "80 decreased by 12%"
  if ((m = new RegExp(`(increase|decrease|reduce)d? ${NUM} by ${PCT}`).exec(t))) {
    return { kind: m[1] === 'increase' ? 'increase' : 'decrease', a: num(m[3]), b: num(m[4]), money };
  }
  if ((m = new RegExp(`${NUM} (?:is )?(increased|decreased|reduced) by ${PCT}`).exec(t))) {
    return { kind: m[3] === 'increased' ? 'increase' : 'decrease', a: num(m[2]), b: num(m[4]), money };
  }
  // Percentage change: "percentage change from 40 to 50"
  if ((m = new RegExp(`percentage (?:change|increase|decrease|profit|loss)?.*?from ${NUM} to ${NUM}`).exec(t)) || (m = new RegExp(`${NUM} to ${NUM}.*percentage (?:change|increase|decrease)`).exec(t))) {
    return { kind: 'change', a: num(m[2]), b: num(m[4]), money };
  }
  // "30 as a percentage of 120"
  if ((m = new RegExp(`${NUM} as a percentage of ${NUM}`).exec(t))) return { kind: 'asPercent', a: num(m[2]), b: num(m[4]), money };
  // "15% of 80"
  if ((m = new RegExp(`${PCT} of ${NUM}`).exec(t))) return { kind: 'percentOf', a: num(m[3]), b: num(m[1]), money };
  return null;
}

const dec = (f: Fraction, dp = 2) => (f.isTerminating() && (f.toDecimalString().split('.')[1]?.length ?? 0) <= dp ? f.toDecimalString() : f.toNumber().toFixed(dp));
const fmtMoney = (f: Fraction, money: string) => (money ? `${money === '$' ? '\\$' : money}${f.toNumber().toFixed(2)}` : dec(f, 2));
const fmtExact = (f: Fraction) => (f.isTerminating() ? f.toDecimalString() : `${f.toNumber().toFixed(3)}\\ldots`);
const tok = (id: string, tex: string, tone?: Line[number]['tone']) => ({ id, tex, tone });

export function solvePercent(input: string): PercentSolution {
  const req = readPercent(input);
  if (!req) throw new PercentError('Try something like "increase 80 by 15%" or "percentage change from 40 to 50".');
  const { kind, a, b, money } = req;
  const steps: Step[] = [];
  const bars: Bar[] = [];
  const M = (f: Fraction) => fmtMoney(f, money);
  const push = (frames: Line[], s: Omit<Step, 'frames' | 'latex'>) => steps.push({ ...s, frames, latex: lineLatex(frames[frames.length - 1]) });

  if (kind === 'increase' || kind === 'decrease') {
    const up = kind === 'increase';
    const total = up ? Fraction.of(100).add(b) : Fraction.of(100).sub(b);
    if (total.isNegative()) throw new PercentError("You can't decrease by more than 100%.");
    const mult = total.div(100);
    const result = a.mul(mult);
    const start: Line = [tok('a', M(a)), tok('op', up ? '+' : '-'), tok('p', `${dec(b)}\\%`)];
    push([[tok('h', '100\\%'), tok('op', up ? '+' : '-', 'new'), tok('p', `${dec(b)}\\%`)], [tok('h', `${dec(total)}\\%`, 'merge')], [tok('h', `${dec(total)}\\%`), tok('eq', '='), tok('m', fmtExact(mult), 'new')]], {
      title: 'Find the multiplier',
      explanation: `The original amount is $100\\%$. After ${up ? 'increasing' : 'decreasing'} by $${dec(b)}\\%$ you have $${dec(total)}\\%$ of it. As a decimal, divide by $100$: $${fmtExact(mult)}$.`,
      hint: `The original is 100%. What percentage do you have afterwards?`,
      tone: 'key',
    });
    push([[tok('a', M(a)), tok('x', '\\times'), tok('m', fmtExact(mult)), tok('eq', '='), tok('r', M(result), 'merge')]], {
      title: 'Multiply by the multiplier',
      explanation: `Or the long way: $${dec(b)}\\%$ of $${M(a)}$ is $${M(a.mul(b).div(100))}$, then ${up ? 'add' : 'subtract'} it.`,
      hint: 'Multiply the original amount by the multiplier.',
    });
    bars.push({ label: 'Original (100%)', value: a.toNumber(), from: -1, tone: 'base' }, { label: `New (${dec(total)}%)`, value: result.toNumber(), from: 1, tone: 'result' });
    const answer = M(result);
    steps.push({ title: 'Answer', latex: answer, tone: 'result' });
    return { kind, question: `\\text{${up ? 'Increase' : 'Decrease'} } ${M(a)} \\text{ by } ${dec(b)}\\%`, start, steps, answer, value: result, unit: money ? 'money' : 'plain', money, bars };
  }

  if (kind === 'percentOf') {
    const result = a.mul(b).div(100);
    const start: Line = [tok('p', `${dec(b)}\\%`), tok('of', '\\text{ of }'), tok('a', M(a))];
    push([[tok('p', `\\frac{${dec(b)}}{100}`, 'new'), tok('of', '\\times', 'new'), tok('a', M(a))]], {
      title: '"Of" means multiply',
      explanation: `$${dec(b)}\\%$ means $${dec(b)}$ out of $100$, so multiply by $\\frac{${dec(b)}}{100} = ${fmtExact(b.div(100))}$.`,
      hint: 'Turn the percentage into a decimal or fraction and multiply.',
    });
    push([[tok('p', fmtExact(b.div(100))), tok('of', '\\times'), tok('a', M(a)), tok('eq', '='), tok('r', M(result), 'merge')]], { title: 'Work it out', hint: 'Multiply.' });
    bars.push({ label: 'Whole (100%)', value: a.toNumber(), from: -1, tone: 'base' }, { label: `${dec(b)}%`, value: result.toNumber(), from: 1, tone: 'result' });
    const answer = M(result);
    steps.push({ title: 'Answer', latex: answer, tone: 'result' });
    return { kind, question: `${dec(b)}\\% \\text{ of } ${M(a)}`, start, steps, answer, value: result, unit: money ? 'money' : 'plain', money, bars };
  }

  if (kind === 'asPercent' || kind === 'change') {
    const [orig, part] = kind === 'change' ? [a, b.sub(a)] : [b, a];
    if (orig.isZero()) throw new PercentError("The original amount can't be zero.");
    const pct = part.div(orig).mul(100);
    const start: Line = kind === 'change' ? [tok('a', M(a)), tok('to', '\\to'), tok('b', M(b))] : [tok('a', M(a)), tok('of', '\\text{ out of }'), tok('b', M(b))];
    if (kind === 'change') {
      push([[tok('b', M(b)), tok('m', '-'), tok('a', M(a)), tok('eq', '='), tok('d', M(part), 'merge')]], {
        title: 'Find the change',
        explanation: part.isNegative() ? 'It went down, so this is a decrease.' : 'It went up, so this is an increase.',
        hint: 'New minus original.',
      });
    }
    push([[tok('frac', `\\frac{${M(part)}}{${M(orig)}}`, 'new'), tok('eq', '='), tok('d', fmtExact(part.div(orig)))]], {
      title: kind === 'change' ? 'Divide by the original' : 'Write it as a fraction',
      explanation: kind === 'change' ? 'Always divide by the **original** amount, not the new one.' : `$${M(a)}$ out of $${M(b)}$.`,
      hint: kind === 'change' ? 'Change ÷ original.' : 'Part ÷ whole.',
      tone: kind === 'change' ? 'key' : undefined,
    });
    push([[tok('d', fmtExact(part.div(orig))), tok('x', '\\times 100'), tok('eq', '='), tok('r', `${dec(pct, 1)}\\%`, 'merge')]], {
      title: 'Multiply by 100',
      explanation: pct.isTerminating() && dec(pct, 2) === pct.toDecimalString() ? 'This turns the decimal into a percentage.' : 'Rounded to 1 decimal place.',
      hint: 'Turn the decimal into a percentage.',
    });
    bars.push({ label: kind === 'change' ? 'Original' : 'Whole', value: orig.toNumber(), from: -1, tone: 'base' }, { label: kind === 'change' ? 'New' : 'Part', value: (kind === 'change' ? b : a).toNumber(), from: -1, tone: 'new' });
    const answer = kind === 'change' ? `${dec(pct.abs(), 1)}\\% \\text{ ${pct.isNegative() ? 'decrease' : 'increase'}}` : `${dec(pct, 1)}\\%`;
    steps.push({ title: 'Answer', latex: answer, tone: 'result' });
    return { kind, question: kind === 'change' ? `\\text{Percentage change: } ${M(a)} \\to ${M(b)}` : `${M(a)} \\text{ as a percentage of } ${M(b)}`, start, steps, answer, value: pct, unit: 'percent', money, bars };
  }

  if (kind === 'reverse') {
    const total = Fraction.of(100).add(b);
    const mult = total.div(100);
    const original = a.div(mult);
    const up = b.sign() > 0;
    const start: Line = [tok('o', '\\text{original}'), tok('x', '\\times'), tok('m', '?'), tok('eq', '='), tok('a', M(a))];
    push([[tok('o', '\\text{original}'), tok('x', '\\times'), tok('m', fmtExact(mult), 'new'), tok('eq', '='), tok('a', M(a))]], {
      title: `${M(a)} is ${dec(total)}% of the original`,
      explanation: `The original is $100\\%$. After a $${dec(b.abs())}\\%$ ${up ? 'increase' : 'decrease'} it's $${dec(total)}\\%$, so the multiplier is $${fmtExact(mult)}$.`,
      hint: 'What percentage of the original is the new amount?',
      tone: 'key',
    });
    push([[tok('o', '\\text{original}'), tok('eq', '='), tok('a', M(a)), tok('x', '\\div', 'new'), tok('m', fmtExact(mult), 'new')], [tok('o', '\\text{original}'), tok('eq', '='), tok('a', M(original), 'merge')]], {
      title: `Divide by ${fmtExact(mult)}`,
      explanation: 'Undo the multiplying by dividing.',
      hint: 'How do you undo multiplying by the multiplier?',
    });
    const wrong = a.mul(Fraction.of(100).sub(b)).div(100);
    steps.push({
      title: `Watch out: it's not ${M(wrong)}`,
      latex: `${M(a)} ${up ? '-' : '+'} ${dec(b.abs())}\\% \\neq \\text{original}`,
      explanation: `${up ? 'Taking' : 'Adding'} $${dec(b.abs())}\\%$ ${up ? 'off' : 'on to'} $${M(a)}$ gives $${M(wrong)}$, which is wrong: the percentage was of the **original**, not of $${M(a)}$.`,
      tone: 'warning',
    });
    bars.push({ label: `Original (100%)`, value: original.toNumber(), from: 1, tone: 'result' }, { label: `After (${dec(total)}%)`, value: a.toNumber(), from: -1, tone: 'base' });
    const answer = M(original);
    steps.push({ title: 'Answer', latex: answer, tone: 'result', explanation: `Check: $${M(original)} \\times ${fmtExact(mult)} = ${M(a)}$.` });
    return { kind, question: `\\text{After a } ${dec(b.abs())}\\% \\text{ ${up ? 'increase' : 'decrease'}: } ${M(a)}`, start, steps, answer, value: original, unit: money ? 'money' : 'plain', money, bars };
  }

  // Interest and depreciation
  const years = req.years!;
  if (years < 1 || years > 50) throw new PercentError('Use between 1 and 50 years.');
  const dep = !!req.dep;
  if (kind === 'simple') {
    const perYear = a.mul(b).div(100);
    const interest = perYear.mul(years);
    const total = dep ? a.sub(interest) : a.add(interest);
    const start: Line = [tok('a', M(a)), tok('at', `\\text{ at } ${dec(b)}\\%`), tok('y', `\\text{ for } ${years} \\text{ years}`)];
    push([[tok('p', `${dec(b)}\\% \\times ${M(a)}`), tok('eq', '='), tok('r', M(perYear), 'merge')]], { title: 'Interest for one year', explanation: 'Simple interest is the same every year.', hint: `Find ${dec(b)}% of ${M(a)}.` });
    push([[tok('r', M(perYear)), tok('x', `\\times ${years}`), tok('eq', '='), tok('i', M(interest), 'merge')]], { title: `Interest for ${years} years`, hint: 'Multiply by the number of years.' });
    push([[tok('a', M(a)), tok('op', dep ? '-' : '+'), tok('i', M(interest)), tok('eq', '='), tok('t', M(total), 'merge')]], { title: dep ? 'Take it off the original' : 'Add it to the original', hint: 'Combine with the original amount.' });
    for (let y = 0; y <= years; y++) bars.push({ label: `Year ${y}`, value: (dep ? a.sub(perYear.mul(y)) : a.add(perYear.mul(y))).toNumber(), from: y === 0 ? -1 : 2, tone: y === years ? 'result' : 'base' });
    const answer = M(total);
    steps.push({ title: 'Answer', latex: answer, tone: 'result' });
    return { kind, question: `${M(a)} \\text{ at } ${dec(b)}\\% \\text{ simple interest for } ${years} \\text{ years}`, start, steps, answer, value: total, unit: money ? 'money' : 'plain', money, bars };
  }

  const mult = Fraction.of(100).add(dep ? b.neg() : b).div(100);
  if (mult.isNegative()) throw new PercentError("It can't lose more than 100% each year.");
  const total = a.mul(mult.pow(years));
  const start: Line = [tok('a', M(a)), tok('at', `\\text{ ${dep ? 'loses' : 'grows'} } ${dec(b)}\\%`), tok('y', `\\text{ for } ${years} \\text{ years}`)];
  push([[tok('h', `100\\% ${dep ? '-' : '+'} ${dec(b)}\\%`), tok('eq', '='), tok('m', fmtExact(mult), 'merge')]], {
    title: 'Find the multiplier',
    explanation: `Each year the amount is $${dec(mult.mul(100))}\\%$ of the year before.`,
    hint: 'What is 100% plus (or minus) the rate, as a decimal?',
    tone: 'key',
  });
  push([[tok('a', M(a)), tok('x', '\\times'), tok('m', `${fmtExact(mult)}^{${years}}`, 'new')]], {
    title: `Multiply by it ${years} times`,
    explanation: `Year after year: ${[...Array(Math.min(years, 3))].map(() => `$\\times ${fmtExact(mult)}$`).join(', ')}${years > 3 ? ', …' : ''}. That's the same as $\\times ${fmtExact(mult)}^{${years}}$.`,
    hint: `Use a power for the number of years.`,
  });
  push([[tok('a', M(a)), tok('x', '\\times'), tok('m', `${fmtExact(mult)}^{${years}}`), tok('eq', '='), tok('t', M(total), 'merge')]], {
    title: 'Work it out',
    explanation: `Exactly $${total.toNumber().toFixed(4)}\\ldots$, which rounds to $${M(total)}$.`,
    hint: 'Use a calculator for the power.',
  });
  for (let y = 0; y <= years; y++) bars.push({ label: `Year ${y}`, value: a.mul(mult.pow(y)).toNumber(), from: y === 0 ? -1 : 1, tone: y === years ? 'result' : 'base' });
  const answer = M(total);
  steps.push({
    title: 'Answer',
    latex: answer,
    tone: 'result',
    explanation: dep ? `It has lost $${M(a.sub(total))}$ in value.` : `The interest earned is $${M(total.sub(a))}$. Compare with simple interest: $${M(a.mul(b).div(100).mul(years))}$.`,
  });
  return { kind, question: `${M(a)} \\text{ ${dep ? 'depreciating' : 'compound interest'} at } ${dec(b)}\\% \\text{ for } ${years} \\text{ years}`, start, steps, answer, value: total, unit: money ? 'money' : 'plain', money, bars };
}

export function checkPercent(input: string, sol: PercentSolution): CheckResult {
  const t = input.replace(/[£$€,\s%]/g, '').replace(/(increase|decrease|up|down)$/i, '');
  if (!t) return { status: 'invalid', message: 'Type a number.' };
  const v = Number(t);
  if (!Number.isFinite(v)) return { status: 'invalid', message: 'Type just the number.' };
  const exact = sol.value.toNumber();
  const target = sol.kind === 'change' ? Math.abs(exact) : exact;
  const tol = sol.unit === 'money' ? 0.006 : sol.unit === 'percent' ? (sol.value.isTerminating() ? 1e-9 : 0.051) : sol.value.isTerminating() ? 1e-9 : 0.006;
  if (Math.abs(v - target) <= tol) return { status: 'correct', message: 'Correct!' };
  if (Math.abs(v - target) < 1) return { status: 'partial', message: sol.unit === 'money' ? 'Close. Round to 2 decimal places (to the nearest penny).' : 'Close. Check your rounding.' };
  if (sol.kind === 'reverse') return { status: 'incorrect', message: 'Not quite. Divide by the multiplier rather than taking the percentage off.' };
  if (sol.kind === 'change') return { status: 'incorrect', message: 'Not quite. Divide the change by the **original** amount.' };
  return { status: 'incorrect', message: 'Not quite. Work out the multiplier first.' };
}
