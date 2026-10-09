import { Fraction } from '@/core/math/fraction';
import { SUPERSCRIPT_DIGITS } from '@/core/math/parser';
import type { CheckResult, Line, Step } from '@/core/steps/types';

export class StandardFormError extends Error {
  name = 'StandardFormError';
}

/** A number written as m × 10^e (not necessarily with 1 ≤ m < 10). */
export interface SF {
  m: Fraction;
  e: number;
}

export type Op = '+' | '-' | '*' | '/';
export type SFKind = 'toSF' | 'fromSF' | 'normalise' | 'add' | 'subtract' | 'multiply' | 'divide';

/** The decimal point hopping along a row of digits, for the place-value picture. */
export interface Hop {
  digits: string;
  /** Where the point starts and ends: the number of digits before it. */
  from: number;
  to: number;
  /** Step from which it's shown. */
  step: number;
  /** The power of 10 that goes with it. */
  power: number;
}

export interface SFSolution {
  kind: SFKind;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  value: Fraction;
  /** The answer should be written in standard form (rather than as an ordinary number). */
  wantSF: boolean;
  /** Rounded (a division that doesn't end): checks allow 3 significant figures. */
  rounded: boolean;
  hop?: Hop;
}

const TEN = Fraction.of(10);
export const valueOf = (x: SF) => x.m.mul(TEN.pow(x.e));

/** m × 10^e with 1 ≤ |m| < 10. */
export function normalise(v: Fraction): SF {
  if (v.isZero()) return { m: Fraction.ZERO, e: 0 };
  let m = v;
  let e = 0;
  while (m.abs().gte(10)) {
    m = m.div(10);
    e++;
  }
  while (m.abs().lt(1)) {
    m = m.mul(10);
    e--;
  }
  return { m, e };
}

const isNormal = (x: SF) => x.m.isZero() || (x.m.abs().gte(1) && x.m.abs().lt(10));

/** A decimal for display: exact if it ends, otherwise to 3 significant figures. */
function dec(f: Fraction): string {
  if (f.isTerminating()) return f.toDecimalString();
  return `${+f.toNumber().toPrecision(3)}`;
}
/** "45 000" style grouping for long ordinary numbers. */
export function ordinary(f: Fraction): string {
  const s = dec(f);
  const [int, frac] = s.replace('-', '').split('.');
  const grouped = int.length > 4 ? int.replace(/\B(?=(\d{3})+(?!\d))/g, '\\,') : int;
  return `${s.startsWith('-') ? '-' : ''}${grouped}${frac ? `.${frac}` : ''}`;
}
export const sfTex = (x: SF) => `${dec(x.m)} \\times 10^{${x.e}}`;

// ─── Reading ────────────────────────────────────────────────────────────────

const NUM = String.raw`-?\d+(?:\.\d+)?`;
const TERM = new RegExp(String.raw`^\(?\s*(?:(${NUM})\s*(?:×|x|\*|·)\s*)?10\s*\^\s*\(?\s*([+-]?\d+)\s*\)?\s*\)?|^\(?\s*(${NUM})e([+-]?\d+)\s*\)?|^\(?\s*(${NUM})\s*\)?`, 'i');

export interface SFRequest {
  terms: { x: SF; sf: boolean }[];
  op: Op | null;
  /** "as an ordinary number" / "in standard form" */
  want: 'sf' | 'ordinary' | null;
}

export function readStandardForm(input: string): SFRequest | null {
  let text = input
    .trim()
    .replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (sup) => '^' + [...sup].map((c) => SUPERSCRIPT_DIGITS[c]).join(''))
    .replace(/[−–]/g, '-')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/(\d)\s(?=\d{3}\b)/g, '$1');
  const lower = text.toLowerCase();
  const mentions = /standard\s*form|scientific notation/.test(lower);
  const want = /ordinary|decimal|normal number|as a number|in full|write (it )?out/.test(lower) ? 'ordinary' : mentions && !/from standard form/.test(lower) ? 'sf' : null;
  // Strip the words, keeping the maths
  text = text
    .replace(/\b(write|convert|express|give|work out|calculate|find|change|put|simplify|evaluate|the answer|your answer|answer)\b/gi, ' ')
    .replace(/\b(in|into|as|to|from)\s+(standard\s*form|scientific notation|an?\s+ordinary\s+number|ordinary\s+numbers?|a\s+decimal|decimals?|a\s+normal\s+number|a\s+number|full)\b/gi, ' ')
    .replace(/\b(standard\s*form|scientific notation)\b/gi, ' ')
    .replace(/[:?]/g, ' ')
    .trim();
  const terms: { x: SF; sf: boolean }[] = [];
  let op: Op | null = null;
  let rest = text;
  for (let i = 0; i < 2; i++) {
    rest = rest.trim();
    const m = TERM.exec(rest);
    if (!m) return null;
    if (m[2] !== undefined) terms.push({ x: { m: Fraction.parse(m[1] ?? '1'), e: Number(m[2]) }, sf: true });
    else if (m[4] !== undefined) terms.push({ x: { m: Fraction.parse(m[3]), e: Number(m[4]) }, sf: true });
    else terms.push({ x: { m: Fraction.parse(m[5]), e: 0 }, sf: false });
    rest = rest.slice(m[0].length).trim();
    if (!rest) break;
    if (i === 1) return null;
    const o = /^(\+|-|×|x|\*|·|÷|\/)/i.exec(rest);
    if (!o) return null;
    op = o[1] === '+' ? '+' : o[1] === '-' ? '-' : o[1] === '÷' || o[1] === '/' ? '/' : '*';
    rest = rest.slice(o[0].length);
  }
  if (op && terms.length < 2) return null;
  // Only claim it if standard form is involved: "2 + 3" or "45000" alone belong elsewhere
  if (!mentions && !terms.some((t) => t.sf)) return null;
  return { terms, op, want };
}

export function solveStandardForm(input: string): SFSolution {
  const req = readStandardForm(input);
  if (!req) throw new StandardFormError('Write it like 3.2 × 10^4, or "45000 in standard form".');
  const [a, b] = req.terms;
  if (req.op && b) return operate(a.x, b.x, req.op, req.want !== 'ordinary');
  if (!a.sf) return toSF(a.x.m);
  if (!isNormal(a.x) && req.want !== 'ordinary') return fixUp(a.x);
  return fromSF(a.x);
}

// ─── Converting ─────────────────────────────────────────────────────────────

/** Digits of a number with the point position, for the hopping-point picture. */
function digitsOf(v: Fraction): { digits: string; point: number; first: number } {
  const s = dec(v.abs());
  const [int, frac = ''] = s.split('.');
  const digits = int === '0' ? `0${frac}` : `${int}${frac}`;
  const point = int === '0' ? 1 : int.length;
  const first = digits.search(/[1-9]/);
  return { digits, point, first: first + 1 };
}

function toSF(v: Fraction): SFSolution {
  if (v.isZero()) throw new StandardFormError('0 has no standard form.');
  const sf = normalise(v);
  const { digits, point, first } = digitsOf(v);
  const q = ordinary(v);
  const start: Line = [{ id: 'n', tex: q }];
  const places = Math.abs(sf.e);
  const steps: Step[] = [];
  const hopStep = steps.length;
  const mantissa = dec(sf.m);
  steps.push({
    title: 'Make a number between 1 and 10',
    frames: [[{ id: 'n', tex: q }], [{ id: 'n', tex: mantissa, tone: 'new' }]],
    latex: mantissa,
    explanation: `Put the decimal point just after the first digit that isn't zero: $${mantissa}$. Standard form always starts with a number from $1$ up to (but not including) $10$.`,
    hint: 'Where does the point go so there is one non-zero digit in front of it?',
  });
  steps.push({
    title: places ? `The point moved ${places} place${places === 1 ? '' : 's'} ${sf.e > 0 ? 'left' : 'right'}` : 'The point stays put',
    frames: [[{ id: 'n', tex: mantissa }, { id: 'p', tex: `\\times 10^{${sf.e}}`, tone: 'new' }]],
    latex: sfTex(sf),
    explanation: places
      ? sf.e > 0
        ? `Moving the point ${places} place${places === 1 ? '' : 's'} left made the number $10^{${places}}$ times smaller, so multiply by $10^{${places}}$ to make up for it. **Big numbers have a positive power.**`
        : `Moving the point ${places} place${places === 1 ? '' : 's'} right made the number $10^{${places}}$ times bigger, so multiply by $10^{${sf.e}}$ to make up for it. **Small numbers (less than 1) have a negative power.**`
      : 'It is already between 1 and 10, so the power is $10^0 = 1$.',
    hint: 'Count the hops. Big number → positive power, small number → negative power.',
    tone: 'key',
  });
  steps.push({ title: 'Answer', latex: `${q} = ${sfTex(sf)}`, tone: 'result' });
  return { kind: 'toSF', question: q, start, steps, answer: sfTex(sf), value: v, wantSF: true, rounded: !v.isTerminating(), hop: { digits, from: point, to: first, step: hopStep, power: sf.e } };
}

function fromSF(x: SF): SFSolution {
  const v = valueOf(x);
  const q = sfTex(x);
  const start: Line = [{ id: 'n', tex: q }];
  const steps: Step[] = [];
  const m = digitsOf(x.m.abs());
  const full = digitsOf(v);
  const places = Math.abs(x.e);
  const hopStep = steps.length;
  steps.push({
    title: places ? `Move the point ${places} place${places === 1 ? '' : 's'} ${x.e > 0 ? 'right' : 'left'}` : '$10^0$ is 1',
    frames: [[{ id: 'n', tex: q, tone: 'focus' }], [{ id: 'n', tex: ordinary(v), tone: 'new' }]],
    latex: ordinary(v),
    explanation: places
      ? x.e > 0
        ? `$\\times 10^{${x.e}}$ makes it bigger: the point hops ${places} place${places === 1 ? '' : 's'} to the right. Fill any gaps with zeros.`
        : `$\\times 10^{${x.e}}$ makes it smaller (it's dividing by $10^{${places}}$): the point hops ${places} place${places === 1 ? '' : 's'} to the left. Fill the gaps with zeros.`
      : 'Multiplying by $10^0 = 1$ changes nothing.',
    hint: 'Positive power → point moves right. Negative power → left.',
    tone: 'key',
  });
  steps.push({ title: 'Answer', latex: `${q} = ${ordinary(v)}`, tone: 'result' });
  // Line the mantissa's digits up with the full number's, so the point hops along one row
  const offset = full.point - (m.point + x.e);
  return {
    kind: 'fromSF',
    question: q,
    start,
    steps,
    answer: ordinary(v),
    value: v,
    wantSF: false,
    rounded: false,
    hop: { digits: full.digits, from: m.point + offset, to: full.point, step: hopStep, power: x.e },
  };
}

/** 45 × 10³ → 4.5 × 10⁴: the first number must be between 1 and 10. */
function fixUp(x: SF, intro: Step[] = [], start?: Line, question?: string, kind: SFKind = 'normalise', rounded = false): SFSolution {
  const v = valueOf(x);
  const n = normalise(x.m);
  const out: SF = { m: n.m, e: n.e + x.e };
  const steps: Step[] = [...intro];
  const q = question ?? sfTex(x);
  if (!isNormal(x)) {
    const shift = n.e;
    steps.push({
      title: `$${dec(x.m)}$ isn't between 1 and 10`,
      frames: [[{ id: 'm', tex: `${dec(n.m)} \\times 10^{${shift}}`, tone: 'new' }, { id: 'p', tex: `\\times 10^{${x.e}}` }]],
      latex: `${dec(n.m)} \\times 10^{${shift}} \\times 10^{${x.e}}`,
      explanation: `Write $${dec(x.m)}$ in standard form first: $${dec(x.m)} = ${dec(n.m)} \\times 10^{${shift}}$.`,
      hint: 'Make the first number between 1 and 10.',
    });
    steps.push({
      title: 'Add the powers',
      frames: [[{ id: 'm', tex: dec(n.m) }, { id: 'p', tex: `\\times 10^{${out.e}}`, tone: 'merge' }]],
      latex: sfTex(out),
      explanation: `$10^{${shift}} \\times 10^{${x.e}} = 10^{${shift} + ${paren(x.e)}} = 10^{${out.e}}$. When you multiply powers of 10, add the powers.`,
      hint: 'Multiplying powers of 10: add the powers.',
      tone: 'key',
    });
  }
  const answer = `${rounded ? '\\approx' : '='} ${sfTex(out)}`;
  steps.push({ title: 'Answer', latex: `${q} ${answer}`, explanation: rounded ? 'To 3 significant figures.' : undefined, tone: 'result' });
  return { kind, question: q, start: start ?? [{ id: 'm', tex: dec(x.m) }, { id: 'p', tex: `\\times 10^{${x.e}}` }], steps, answer: sfTex(out), value: v, wantSF: true, rounded };
}
const paren = (n: number) => (n < 0 ? `(${n})` : `${n}`);

// ─── Calculating ────────────────────────────────────────────────────────────

const OP_TEX: Record<Op, string> = { '+': '+', '-': '-', '*': '\\times', '/': '\\div' };
const OP_KIND: Record<Op, SFKind> = { '+': 'add', '-': 'subtract', '*': 'multiply', '/': 'divide' };

function operate(a: SF, b: SF, op: Op, wantSF: boolean): SFSolution {
  const q = `(${sfTex(a)}) ${OP_TEX[op]} (${sfTex(b)})`;
  const start: Line = [
    { id: 'a', tex: `\\left(${sfTex(a)}\\right)` },
    { id: 'op', tex: OP_TEX[op] },
    { id: 'b', tex: `\\left(${sfTex(b)}\\right)` },
  ];
  const steps: Step[] = [];
  const kind = OP_KIND[op];
  if (op === '/' && b.m.isZero()) throw new StandardFormError("You can't divide by 0.");

  if (op === '*' || op === '/') {
    const m = op === '*' ? a.m.mul(b.m) : a.m.div(b.m);
    const e = op === '*' ? a.e + b.e : a.e - b.e;
    const rounded = !m.isTerminating();
    const regroup = `\\left(${dec(a.m)} ${OP_TEX[op]} ${dec(b.m)}\\right) \\times \\left(10^{${a.e}} ${OP_TEX[op]} 10^{${b.e}}\\right)`;
    steps.push({
      title: op === '*' ? 'Group the numbers and the powers of 10' : 'Split into the numbers and the powers of 10',
      frames: [[{ id: 'a', tex: regroup, tone: 'focus' }]],
      latex: regroup,
      explanation: op === '*' ? 'Multiplying can be done in any order, so put the two numbers together and the two powers of 10 together.' : 'Divide the numbers, and divide the powers of 10, separately.',
      hint: 'Deal with the numbers and the powers of 10 separately.',
    });
    const mTex = `${rounded ? '\\approx ' : ''}${dec(m)}`;
    const worked = `${dec(m)} \\times 10^{${e}}`;
    steps.push({
      title: op === '*' ? 'Multiply the numbers, add the powers' : 'Divide the numbers, subtract the powers',
      frames: [[{ id: 'a', tex: worked, tone: 'merge' }]],
      latex: worked,
      explanation: `$${dec(a.m)} ${OP_TEX[op]} ${dec(b.m)} ${mTex.startsWith('\\approx') ? '' : '='} ${mTex}$ and $10^{${a.e}} ${OP_TEX[op]} 10^{${b.e}} = 10^{${a.e} ${op === '*' ? '+' : '-'} ${paren(b.e)}} = 10^{${e}}$. ${op === '*' ? 'Multiplying powers of 10 adds them.' : 'Dividing powers of 10 subtracts them.'}`,
      hint: op === '*' ? 'Multiply the numbers, then add the powers.' : 'Divide the numbers, then subtract the powers.',
      tone: 'key',
    });
    const res: SF = { m, e };
    if (!wantSF) return toOrdinary(res, steps, start, q, kind);
    return fixUp(res, steps, start, q, kind, rounded);
  }

  // + and −: write both with the same power of 10, then add or subtract the numbers
  const big = a.e >= b.e ? a : b;
  const small = big === a ? b : a;
  const shifted: SF = { m: small.m.div(TEN.pow(big.e - small.e)), e: big.e };
  const [a2, b2] = big === a ? [a, shifted] : [shifted, b];
  if (a.e !== b.e) {
    const line = `\\left(${sfTex(a2)}\\right) ${OP_TEX[op]} \\left(${sfTex(b2)}\\right)`;
    steps.push({
      title: `Write both with $10^{${big.e}}$`,
      frames: [[{ id: 'a', tex: `\\left(${sfTex(a2)}\\right)`, tone: big === a ? undefined : 'new' }, { id: 'op', tex: OP_TEX[op] }, { id: 'b', tex: `\\left(${sfTex(b2)}\\right)`, tone: big === b ? undefined : 'new' }]],
      latex: line,
      explanation: `You can only add or subtract the numbers when the powers match. $${sfTex(small)} = ${sfTex(shifted)}$: the power went up by ${big.e - small.e}, so the number moves ${big.e - small.e} place${big.e - small.e === 1 ? '' : 's'} the other way.`,
      hint: 'Make the powers of 10 the same first (or write both out as ordinary numbers).',
      tone: 'key',
    });
  }
  const m = op === '+' ? a2.m.add(b2.m) : a2.m.sub(b2.m);
  const res: SF = { m, e: big.e };
  const worked = `${dec(m)} \\times 10^{${big.e}}`;
  steps.push({
    title: op === '+' ? 'Add the numbers' : 'Subtract the numbers',
    frames: [[{ id: 'a', tex: worked, tone: 'merge' }]],
    latex: worked,
    explanation: `$${dec(a2.m)} ${op} ${dec(b2.m)} = ${dec(m)}$. The power of 10 stays the same, like adding $3$ thousand and $5$ thousand.`,
    hint: `${op === '+' ? 'Add' : 'Subtract'} the numbers in front; keep the power.`,
  });
  if (m.isZero()) {
    steps.push({ title: 'Answer', latex: `${q} = 0`, tone: 'result' });
    return { kind, question: q, start, steps, answer: '0', value: Fraction.ZERO, wantSF: false, rounded: false };
  }
  if (!wantSF) return toOrdinary(res, steps, start, q, kind);
  return fixUp(res, steps, start, q, kind);
}

function toOrdinary(x: SF, steps: Step[], start: Line, q: string, kind: SFKind): SFSolution {
  const v = valueOf(x);
  steps.push({ title: 'Write it as an ordinary number', frames: [[{ id: 'a', tex: ordinary(v), tone: 'new' }]], latex: ordinary(v), explanation: `Move the point ${Math.abs(x.e)} places ${x.e >= 0 ? 'right' : 'left'}.` });
  steps.push({ title: 'Answer', latex: `${q} = ${ordinary(v)}`, tone: 'result' });
  return { kind, question: q, start, steps, answer: ordinary(v), value: v, wantSF: false, rounded: !v.isTerminating() };
}

// ─── Checking ───────────────────────────────────────────────────────────────

/** Accepts 4.5 × 10^4, 4.5x10^4, 4.5e4, or an ordinary number like 45000 / 45,000. */
export function checkStandardForm(input: string, sol: SFSolution): CheckResult {
  const req = readStandardForm(/\d/.test(input) && !/10\s*\^|e[+-]?\d|10[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/i.test(input) ? `${input} standard form` : input);
  if (!req || req.op || req.terms.length !== 1) return { status: 'invalid', message: 'Write a number like 4.5 × 10^4 or 45000.' };
  const t = req.terms[0];
  const v = valueOf(t.x);
  const good = sol.rounded ? Math.abs(v.toNumber() - sol.value.toNumber()) <= Math.abs(sol.value.toNumber()) * 0.005 : v.eq(sol.value);
  if (!good) {
    const off = v.toNumber() / sol.value.toNumber();
    const power = Math.round(Math.log10(Math.abs(off)));
    if (power !== 0 && Math.abs(off / 10 ** power - 1) < 0.01) return { status: 'incorrect', message: `The power of 10 is ${power > 0 ? 'too big' : 'too small'} by ${Math.abs(power)}. Count the places again.` };
    return { status: 'incorrect', message: 'Not quite. Check the number in front.' };
  }
  if (sol.wantSF && (!t.sf || !isNormal(t.x))) {
    return { status: 'partial', message: t.sf ? 'Right value, but the first number must be between 1 and 10.' : 'Right value. Now write it in standard form.' };
  }
  return { status: 'correct', message: 'Correct!' };
}
