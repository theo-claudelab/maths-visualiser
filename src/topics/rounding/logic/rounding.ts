import { Fraction } from '@/core/math/fraction';
import { evaluate } from '@/core/math/linear';
import { ParseError, parseExpression } from '@/core/math/parser';
import type { CheckResult, Line, Step } from '@/core/steps/types';

export class RoundingError extends Error {
  name = 'RoundingError';
}

/** Rounding to `dp` decimal places; negative dp means tens (-1), hundreds (-2)… */
export interface RoundingSolution {
  kind: 'round' | 'estimate' | 'bounds';
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  /** The answer as typed by a student, for checking (exact string matters: 3.10 vs 3.1). */
  expected: string[];
  /** For the digit picture: the number, where to cut it, the result. */
  strip?: { digits: string; point: number; cut: number; decider: number; up: boolean; result: string; step: number };
  /** For the number line: the two candidates, the number, and the halfway point (or the bounds). */
  line?: { lo: number; hi: number; x: number; mid: number; loLabel: string; hiLabel: string; xLabel: string; step: number; bounds?: boolean };
}

// ─── Exact decimals ─────────────────────────────────────────────────────────

/** A decimal string as digits and the position of the point: "45.06" → { digits: "4506", point: 2, neg: false }. */
function split(s: string) {
  const neg = s.startsWith('-');
  const [i, f = ''] = s.replace('-', '').split('.');
  const int = i.replace(/^0+(?=\d)/, '');
  return { digits: int + f, point: int.length, neg };
}

/** Round x to dp decimal places (half rounds away from zero), exactly. */
export function roundTo(x: Fraction, dp: number): Fraction {
  const scale = Fraction.of(10).pow(dp);
  const scaled = x.abs().mul(scale);
  const floor = scaled.floor();
  const frac = scaled.sub(Fraction.of(floor));
  const up = frac.gte(Fraction.of(1, 2));
  const r = Fraction.of(floor + (up ? 1n : 0n)).div(scale);
  return x.isNegative() ? r.neg() : r;
}

/** Write x with exactly dp decimal places (trailing zeros kept: they're significant). */
export function fixed(x: Fraction, dp: number): string {
  if (dp <= 0) return roundTo(x, 0).toDecimalString();
  const s = x.toDecimalString();
  const [i, f = ''] = s.split('.');
  return `${i}.${f.padEnd(dp, '0')}`;
}

/** The place value of the first significant digit: 456 → 2, 0.0045 → −3. */
function leadingPower(x: Fraction): number {
  if (x.isZero()) return 0;
  let p = 0;
  let a = x.abs();
  while (a.gte(10)) {
    a = a.div(10);
    p++;
  }
  while (a.lt(1)) {
    a = a.mul(10);
    p--;
  }
  return p;
}

/** Significant figures as decimal places: 456.7 to 2 s.f. is −1 dp (nearest ten). */
export const sfToDp = (x: Fraction, sf: number) => sf - 1 - leadingPower(x);

const PLACE: Record<string, number> = { thousandth: 3, hundredth: 2, tenth: 1, 'whole number': 0, integer: 0, unit: 0, ten: -1, hundred: -2, thousand: -3, 'ten thousand': -4, 'hundred thousand': -5, million: -6 };
const placeName = (dp: number) => (dp > 0 ? `${dp} decimal place${dp === 1 ? '' : 's'}` : (Object.entries(PLACE).find(([, v]) => v === dp)?.[0] ?? `10^${-dp}`).replace(/^(\w)/, 'the nearest $1'));

// ─── Reading ────────────────────────────────────────────────────────────────

const NUM = String.raw`-?\d+(?:\.\d+)?`;

export type RoundingRequest =
  | { kind: 'round'; x: string; dp: number; sf?: number; label: string }
  | { kind: 'estimate'; expr: string }
  | { kind: 'bounds'; x: string; dp: number; sf?: number; label: string; truncated: boolean };

export function readRounding(input: string): RoundingRequest | null {
  const t = input.trim().replace(/[−–]/g, '-').replace(/(\d),(?=\d{3}\b)/g, '$1');
  const lower = t.toLowerCase();

  // Estimation: "estimate 4.87 × 21.3 ÷ 0.48"
  const est = /^\s*(?:estimate|roughly|approximately|work out an estimate (?:for|of))\s*:?\s*(.+)$/i.exec(t);
  if (est && /\d/.test(est[1]) && /[+\-×x*÷/]/.test(est[1])) return { kind: 'estimate', expr: est[1] };

  // How accurate: "2 dp", "3 significant figures", "nearest 100", "nearest whole number"
  let dp: number | null = null;
  let sf: number | undefined;
  let label = '';
  const dpM = /(\d+)\s*(?:d\.?\s*p\.?|decimal places?)\b/i.exec(lower);
  const sfM = /(\d+)\s*(?:s\.?\s*f\.?|sig(?:nificant)?\.?\s*(?:figs?|figures?|digits?))\b/i.exec(lower);
  const nearest = /nearest\s+(?:(10|100|1000|10000|100000|1000000)|(whole number|integer|unit|ten thousand|hundred thousand|ten|hundred|thousand|million|tenth|hundredth|thousandth|penny|cent|pound|dollar|cm|mm|metre|meter|m|kg|g))\b/i.exec(lower);
  if (dpM) {
    dp = Number(dpM[1]);
    label = `${dp} decimal place${dp === 1 ? '' : 's'}`;
  } else if (sfM) {
    sf = Number(sfM[1]);
    label = `${sf} significant figure${sf === 1 ? '' : 's'}`;
  } else if (nearest) {
    if (nearest[1]) dp = -Math.round(Math.log10(Number(nearest[1])));
    else {
      const w = nearest[2];
      dp = ['penny', 'cent'].includes(w) ? 2 : ['pound', 'dollar', 'cm', 'mm', 'm', 'metre', 'meter', 'kg', 'g'].includes(w) ? 0 : PLACE[w];
    }
    label = `the nearest ${nearest[1] ?? nearest[2]}`;
  }
  if (dp === null && sf === undefined) return null;
  if (sf !== undefined && sf < 1) throw new RoundingError('Use at least 1 significant figure.');
  const numbers = [...t.matchAll(new RegExp(NUM, 'g'))].map((m) => m[0]);
  // The number being rounded is the first one that isn't the accuracy itself
  const accuracy = dpM?.[1] ?? sfM?.[1] ?? nearest?.[1];
  const x = numbers.find((n, i) => !(n === accuracy && i === numbers.lastIndexOf(accuracy!)) || numbers.length === 1);
  if (!x) throw new RoundingError('Which number should I round? Try "round 3.14159 to 2 dp".');

  if (/\bbounds?\b|error interval|upper|lower|least|greatest|truncat/i.test(lower)) {
    return { kind: 'bounds', x, dp: dp ?? 0, sf, label, truncated: /truncat/i.test(lower) };
  }
  return { kind: 'round', x, dp: dp ?? 0, sf, label };
}

export function solveRounding(input: string): RoundingSolution {
  const req = readRounding(input);
  if (!req) throw new RoundingError('Try "round 3.14159 to 2 dp" or "45678 to 3 significant figures".');
  if (req.kind === 'estimate') return estimate(req.expr);
  if (req.kind === 'bounds') return bounds(req.x, req.dp, req.sf, req.label, req.truncated);
  return round(req.x, req.dp, req.sf, req.label);
}

// ─── Rounding ───────────────────────────────────────────────────────────────

function round(xs: string, dpIn: number, sf: number | undefined, label: string): RoundingSolution {
  const x = Fraction.parse(xs);
  const dp = sf !== undefined ? sfToDp(x, sf) : dpIn;
  const r = roundTo(x, dp);
  const shown = fixed(r, dp);
  const { digits, point, neg } = split(xs);
  // The last digit we keep, and the one after it that decides
  const lead = digits.search(/[1-9]/);
  const cut = point + dp; // digits kept: 0..cut-1
  const deciderIndex = cut;
  const decider = digits[deciderIndex] ?? '0';
  const up = Number(decider) >= 5;
  const q = `${xs} \\text{ to ${label.replace('the ', '')}}`;
  const start: Line = [{ id: 'n', tex: xs }];
  const steps: Step[] = [];
  const keptDigit = digits[cut - 1] ?? '0';
  if (sf !== undefined) {
    steps.push({
      title: `Count ${sf} significant figure${sf === 1 ? '' : 's'}`,
      latex: xs,
      explanation: `Significant figures start at the first digit that isn't zero${lead > 0 ? ` (the zeros before it don't count)` : ''}. Count ${sf} from there: the last one kept is the **${keptDigit}**.`,
      hint: 'Start counting at the first non-zero digit.',
    });
  } else {
    steps.push({
      title: `Find where to cut: ${placeName(dp)}`,
      latex: xs,
      explanation: dp > 0 ? `Count ${dp} digit${dp === 1 ? '' : 's'} after the decimal point. The last one kept is the **${keptDigit}**.` : `Look at the ${placeName(dp).replace('the nearest ', '')}s column: the **${keptDigit}**.`,
      hint: 'Which digit is the last one you keep?',
    });
  }
  const stripStep = 0;
  steps.push({
    title: `Look at the next digit: ${decider}`,
    latex: `\\text{next digit} = ${decider} \\;\\Rightarrow\\; \\text{round ${up ? 'up' : 'down'}}`,
    explanation: Number(decider) >= 5 ? `It's $${decider}$, which is $5$ or more, so round **up**: the ${keptDigit} becomes ${Number(keptDigit) + 1 === 10 ? '0 (carrying 1)' : Number(keptDigit) + 1}.` : `It's $${decider}$, which is less than $5$, so round **down**: the ${keptDigit} stays as it is.`,
    hint: '5 or more, round up. 4 or less, keep it.',
    tone: 'key',
  });
  const lo = x.abs().mul(Fraction.of(10).pow(dp)).floor();
  const loF = Fraction.of(lo).div(Fraction.of(10).pow(dp));
  const hiF = loF.add(Fraction.of(10).pow(-dp));
  const sign = neg ? -1 : 1;
  const zeros = dp < 0 ? ` Fill the gaps with zeros up to the decimal point, so it keeps its size.` : '';
  steps.push({
    title: 'Write the rounded number',
    frames: [[{ id: 'n', tex: shown, tone: 'new' }]],
    latex: shown,
    explanation: `${xs} is between ${fixed(loF, dp)} and ${fixed(hiF, dp)}, and closer to ${shown.replace('-', '')}.${zeros}${dp > 0 && shown.endsWith('0') ? ' Keep the zero on the end: it shows how accurate the answer is.' : ''}`,
    hint: 'Which of the two is it closer to?',
  });
  const answer = `${xs} \\approx ${shown} \\; (${label.replace('the ', '')})`;
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  return {
    kind: 'round',
    question: q,
    start,
    steps,
    answer,
    expected: [shown],
    strip: { digits, point, cut, decider: deciderIndex, up, result: shown, step: stripStep },
    line: {
      lo: sign * loF.toNumber(),
      hi: sign * hiF.toNumber(),
      x: x.toNumber(),
      mid: sign * loF.add(hiF).div(2).toNumber(),
      loLabel: fixed(neg ? loF.neg() : loF, dp),
      hiLabel: fixed(neg ? hiF.neg() : hiF, dp),
      xLabel: xs,
      step: 2,
    },
  };
}

// ─── Estimating ─────────────────────────────────────────────────────────────

function estimate(expr: string): RoundingSolution {
  const nums = [...expr.matchAll(/\d+(?:\.\d+)?/g)].map((m) => m[0]);
  if (!nums.length) throw new RoundingError('Give a calculation to estimate, like 4.87 × 21.3 ÷ 0.48.');
  const rounded = new Map(nums.map((n) => [n, fixed(roundTo(Fraction.parse(n), sfToDp(Fraction.parse(n), 1)), Math.max(0, sfToDp(Fraction.parse(n), 1)))]));
  const swap = (s: string, f: (n: string) => string) => s.replace(/\d+(?:\.\d+)?/g, (n) => f(n));
  const tex = (s: string) => s.replace(/[×x*]/g, ' \\times ').replace(/÷/g, ' \\div ').replace(/\s+/g, ' ').trim();
  const roughExpr = swap(expr, (n) => rounded.get(n)!);
  let est: Fraction;
  let exact: Fraction;
  try {
    const plain = (s: string) => s.replace(/[×x]/g, '*').replace(/÷/g, '/');
    est = evaluate(parseExpression(plain(roughExpr)), {});
    exact = evaluate(parseExpression(plain(expr)), {});
  } catch (e) {
    if (e instanceof ParseError) throw new RoundingError("I couldn't read that calculation.");
    throw e;
  }
  const q = tex(expr);
  const start: Line = [{ id: 'n', tex: q }];
  const show = (f: Fraction) => (f.isTerminating() ? f.toDecimalString() : `${+f.toNumber().toFixed(3)}`);
  const steps: Step[] = [
    {
      title: 'Round every number to 1 significant figure',
      frames: [[{ id: 'n', tex: tex(roughExpr), tone: 'new' }]],
      latex: nums.map((n) => `${n} \\to ${rounded.get(n)}`).join(',\\; '),
      explanation: `Keep just the first non-zero digit of each number: ${nums.map((n) => `$${n} \\approx ${rounded.get(n)}$`).join(', ')}. Now it's easy to do in your head.`,
      hint: 'Round each number to 1 significant figure.',
      tone: 'key',
    },
    {
      title: 'Work it out',
      frames: [[{ id: 'n', tex: `${tex(roughExpr)} = ${show(est)}`, tone: 'merge' }]],
      latex: `${tex(roughExpr)} = ${show(est)}`,
      explanation: /[÷/]\s*0\./.test(expr) ? 'Dividing by a number less than 1 makes the answer bigger: $\\div 0.5$ is the same as $\\times 2$.' : 'Use the rounded numbers: it should be quick to do without a calculator.',
    },
  ];
  const answer = `${q} \\approx ${show(est)}`;
  steps.push({ title: 'Answer', latex: answer, explanation: `(The exact answer is about ${+exact.toNumber().toPrecision(4)}, so the estimate is close.)`, tone: 'result' });
  return { kind: 'estimate', question: q, start, steps, answer, expected: [show(est)] };
}

// ─── Error intervals ────────────────────────────────────────────────────────

function bounds(xs: string, dpIn: number, sf: number | undefined, label: string, truncated: boolean): RoundingSolution {
  const x = Fraction.parse(xs);
  const dp = sf !== undefined ? sfToDp(x, sf) : dpIn;
  const unit = Fraction.of(10).pow(-dp);
  const half = unit.div(2);
  const lo = truncated ? x : x.sub(half);
  const hi = truncated ? x.add(unit) : x.add(half);
  const show = (f: Fraction) => f.toDecimalString();
  const q = `${xs} \\text{ (${truncated ? 'truncated' : 'rounded'} to ${label.replace('the ', '')})}`;
  const start: Line = [{ id: 'n', tex: q }];
  const steps: Step[] = [
    {
      title: truncated ? `It was cut off at ${placeName(dp)}` : `It was rounded to ${placeName(dp)}: steps of ${show(unit)}`,
      latex: truncated ? `\\text{step} = ${show(unit)}` : `\\text{half of } ${show(unit)} = ${show(half)}`,
      explanation: truncated
        ? 'Truncating just chops off the rest, so the real value is anything from the number itself up to (not including) the next step.'
        : `Anything within half a step either side would round to $${xs}$: that's $${show(half)}$ below and above.`,
      hint: truncated ? 'What was chopped off?' : 'What is half of the place value you rounded to?',
      tone: 'key',
    },
    {
      title: 'Lower and upper bounds',
      frames: [[{ id: 'n', tex: `${show(lo)} \\le x < ${show(hi)}`, tone: 'new' }]],
      latex: `\\text{lower} = ${show(lo)}, \\quad \\text{upper} = ${show(hi)}`,
      explanation: truncated
        ? `Lower bound $${show(lo)}$, upper bound $${show(hi)}$.`
        : `$${xs} - ${show(half)} = ${show(lo)}$ and $${xs} + ${show(half)} = ${show(hi)}$. The upper bound isn't included: $${show(hi)}$ itself would round up to the next value.`,
      hint: 'Subtract and add half a step.',
    },
  ];
  const answer = `${show(lo)} \\le x < ${show(hi)}`;
  steps.push({ title: 'Answer', latex: answer, explanation: 'Use $\\le$ for the lower bound and $<$ for the upper bound.', tone: 'result' });
  return {
    kind: 'bounds',
    question: q,
    start,
    steps,
    answer,
    expected: [show(lo), show(hi)],
    line: { lo: lo.toNumber(), hi: hi.toNumber(), x: x.toNumber(), mid: x.toNumber(), loLabel: show(lo), hiLabel: show(hi), xLabel: xs, step: 1, bounds: true },
  };
}

// ─── Checking ───────────────────────────────────────────────────────────────

export function checkRounding(input: string, sol: RoundingSolution): CheckResult {
  const nums = [...input.replace(/[−–]/g, '-').matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => m[0]);
  if (!nums.length) return { status: 'invalid', message: 'Type a number.' };
  if (sol.kind === 'bounds') {
    if (nums.length < 2) return { status: 'partial', message: 'Give both bounds, like 7.35 ≤ x < 7.45.' };
    const [a, b] = nums.slice(0, 2).map((n) => Fraction.parse(n));
    const [lo, hi] = sol.expected.map((n) => Fraction.parse(n));
    if (a.eq(lo) && b.eq(hi)) return { status: 'correct', message: 'Correct!' };
    if (a.eq(lo) || b.eq(hi)) return { status: 'partial', message: `${a.eq(lo) ? 'The lower' : 'The upper'} bound is right. Check the other one.` };
    return { status: 'incorrect', message: 'Not quite. Add and subtract half of the place value.' };
  }
  const got = nums[0];
  const want = sol.expected[0];
  if (got === want) return { status: 'correct', message: 'Correct!' };
  if (Fraction.parse(got).eq(Fraction.parse(want))) return { status: 'partial', message: `Right value, but write it as ${want}: the zeros show the accuracy.` };
  return { status: 'incorrect', message: 'Not quite. Look at the digit after the last one you keep.' };
}
