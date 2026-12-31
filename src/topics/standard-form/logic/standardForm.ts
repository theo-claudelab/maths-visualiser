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
/** "45,000" style grouping for long ordinary numbers. */
export function ordinary(f: Fraction): string {
  const s = dec(f);
  const [int, frac] = s.replace('-', '').split('.');
  const grouped = int.length > 4 ? int.replace(/\B(?=(\d{3})+(?!\d))/g, '{,}') : int;
  return `${s.startsWith('-') ? '-' : ''}${grouped}${frac ? `.${frac}` : ''}`;
}
export const sfTex = (x: SF) => `${dec(x.m)} \\times 10^{${x.e}}`;

// ─── Reading ────────────────────────────────────────────────────────────────

const NUM = String.raw`-?\d+(?:\.\d+)?`;
const TIMES = String.raw`(?:×|x|\*|·|⋅|∙|✕|✖)`;
const TERM = new RegExp(
  String.raw`^\(?\s*(?:(${NUM})\s*${TIMES}\s*)?10\s*(?:\^|\*\*)\s*\(?\s*([+-]?\d+)\s*\)?\s*\)?|^\(?\s*(${NUM})e([+-]?\d+)\s*\)?|^\(?\s*(${NUM})\s*\)?`,
  'i',
);

export interface SFRequest {
  terms: { x: SF; sf: boolean }[];
  ops: Op[];
  /** "as an ordinary number" / "in standard form" */
  want: 'sf' | 'ordinary' | null;
}

// Number words: "forty-five thousand", "seven billion", "three point two million"
const SMALL: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALES: Record<string, number> = { thousand: 3, million: 6, billion: 9, trillion: 12 };
const PARTS: Record<string, number> = { tenth: 1, hundredth: 2, thousandth: 3, millionth: 6, billionth: 9 };
const WORD = `(?:${[...Object.keys(SMALL), ...Object.keys(TENS), 'hundred', ...Object.keys(SCALES)].join('|')})`;
const RUN = new RegExp(String.raw`\b(?:an?\s+(?=${Object.keys(SCALES).join('|')}|hundred))?${WORD}(?:(?:\s+and\s+|[\s-]+)${WORD})*(?:\s+point(?:\s+(?:${Object.keys(SMALL).slice(0, 10).join('|')}))+(?:\s+(?:${Object.keys(SCALES).join('|')}))?)?\b`, 'gi');

/** "forty-five thousand" → "45000". */
function wordsToNumber(run: string): string {
  const [whole, decimals] = run.toLowerCase().split(/\s+point\s+/);
  let total = 0n;
  let current = 0n;
  for (const w of whole.split(/[\s-]+/).filter((x) => x && x !== 'and')) {
    if (w === 'a' || w === 'an') current = current || 1n;
    else if (w in SMALL) current += BigInt(SMALL[w]);
    else if (w in TENS) current += BigInt(TENS[w]);
    else if (w === 'hundred') current = (current || 1n) * 100n;
    else if (w in SCALES) {
      total += (current || 1n) * 10n ** BigInt(SCALES[w]);
      current = 0n;
    }
  }
  const digits = (decimals ?? '').split(/\s+/).filter(Boolean).map((d) => SMALL[d]);
  return `${total + current}${digits.length ? `.${digits.join('')}` : ''}`;
}

/** Turn words into maths: number words, "3.2 million", "10 to the power of 4", "times", "subtract a from b"… */
export function wordsToMaths(input: string): string {
  // Digits with a scale word first ("3.2 million"), so the word isn't read as a number on its own
  let t = input.replace(/(\d+(?:\.\d+)?)\s*(thousand|million|billion|trillion)\b/gi, (_, n, w) => Fraction.parse(n).mul(TEN.pow(SCALES[w.toLowerCase()])).toDecimalString());
  t = t.replace(RUN, (run: string, at: number, all: string) => {
    // A lone "million" straight after a number belongs to it ("three point two million")
    if (/^(thousand|million|billion|trillion)$/i.test(run) && /\d\s*$/.test(all.slice(0, at))) return run;
    // "three point two million": the decimal words come before the scale
    const m = /^(.*?\bpoint(?:\s+\w+)+?)\s+(thousand|million|billion|trillion)$/i.exec(run);
    return m ? `${wordsToNumber(m[1])} ${m[2]}` : wordsToNumber(run);
  });
  // 3.2 million → 3200000, 5 millionths → 0.000005
  t = t.replace(/(\d+(?:\.\d+)?)\s*(thousand|million|billion|trillion)\b/gi, (_, n, w) => Fraction.parse(n).mul(TEN.pow(SCALES[w.toLowerCase()])).toDecimalString());
  t = t.replace(/(\d+(?:\.\d+)?)\s*(tenths?|hundredths?|thousandths?|millionths?|billionths?)\b/gi, (_, n, w) => Fraction.parse(n).div(TEN.pow(PARTS[w.toLowerCase().replace(/s$/, '')])).toDecimalString());
  // Powers in words
  t = t
    .replace(/\b(?:raised\s+)?to\s+the\s+power\s+(?:of\s+)?(?:(minus|negative|-)\s*)?(\d+)/gi, (_, neg, n) => `^${neg ? '-' : ''}${n}`)
    .replace(/\bto\s+the\s+(?:(minus|negative|-)\s*)?(\d+)(?:st|nd|rd|th)(?:\s+power)?/gi, (_, neg, n) => `^${neg ? '-' : ''}${n}`)
    .replace(/\b10\s+squared\b/gi, '10^2')
    .replace(/\b10\s+cubed\b/gi, '10^3');
  // Calculations in words
  const ops: [RegExp, string][] = [
    [/\bsubtract\s+(.+?)\s+from\s+(.+)$/i, '$2 - $1'],
    [/\btake\s+(.+?)\s+(?:away\s+)?from\s+(.+)$/i, '$2 - $1'],
    [/\bmultiply\s+(.+?)\s+(?:by|and)\s+(.+)$/i, '$1 × $2'],
    [/\bdivide\s+(.+?)\s+by\s+(.+)$/i, '$1 ÷ $2'],
    [/\b(?:the\s+)?product\s+of\s+(.+?)\s+and\s+(.+)$/i, '$1 × $2'],
    [/\b(?:the\s+)?sum\s+of\s+(.+?)\s+and\s+(.+)$/i, '$1 + $2'],
    [/\badd\s+(.+?)\s+(?:and|to)\s+(.+)$/i, '$1 + $2'],
    [/\b(?:the\s+)?difference\s+between\s+(.+?)\s+and\s+(.+)$/i, '$1 - $2'],
  ];
  for (const [re, to] of ops) t = t.replace(re, to);
  return t
    .replace(/\s+(?:multiplied\s+by|times)\s+/gi, ' × ')
    .replace(/\s+(?:divided\s+by|over)\s+/gi, ' ÷ ')
    .replace(/\s+(?:plus|add)\s+/gi, ' + ')
    .replace(/\s+(?:minus|take\s+away|subtract)\s+/gi, ' - ');
}

export function readStandardForm(input: string): SFRequest | null {
  const raw = input
    .trim()
    .replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹⁺]+/g, (sup) => '^' + [...sup].map((c) => (c === '⁺' ? '' : SUPERSCRIPT_DIGITS[c])).join(''))
    .replace(/[−–]/g, '-');
  const lower = raw.toLowerCase();
  const mentions = /standard\s*form|scientific\s+notation|index\s+form/.test(lower);
  // Big and small number words ("7 billion", "five millionths") are a standard form question on their own
  const scaleWord = /\b(thousand|million|billion|trillion)s?\b|\b(thousandths?|millionths?|billionths?)\b/.test(lower);
  const want = /ordinary|standard notation|decimal|normal number|as a number|in full|write (it )?out/.test(lower) ? 'ordinary' : (mentions || scaleWord) && !/from standard form/.test(lower) ? 'sf' : null;
  let text = wordsToMaths(raw)
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/(\d)\s(?=\d{3}\b)/g, '$1')
    // Strip the words, keeping the maths
    .replace(/\b(write|convert|express|give|work out|calculate|find|change|put|simplify|evaluate|what is|the answer|your answer|answer|please)\b/gi, ' ')
    .replace(/\b(in|into|as|to|from)\s+(standard\s*form|scientific\s+notation|standard\s+notation|index form|an?\s+ordinary\s+number|ordinary\s+numbers?|a\s+decimal|decimals?|a\s+normal\s+number|a\s+number|full)\b/gi, ' ')
    .replace(/\b(standard\s*form|scientific notation|index form)\b/gi, ' ')
    .replace(/[:?=]/g, ' ')
    .trim();
  const terms: { x: SF; sf: boolean }[] = [];
  const ops: Op[] = [];
  for (let i = 0; i < 8; i++) {
    text = text.trim();
    const m = TERM.exec(text);
    if (!m || !m[0].trim()) return null;
    if (m[2] !== undefined) terms.push({ x: { m: Fraction.parse(m[1] ?? '1'), e: Number(m[2]) }, sf: true });
    else if (m[4] !== undefined) terms.push({ x: { m: Fraction.parse(m[3]), e: Number(m[4]) }, sf: true });
    else terms.push({ x: { m: Fraction.parse(m[5]), e: 0 }, sf: false });
    text = text.slice(m[0].length).trim();
    if (!text) break;
    const o = new RegExp(String.raw`^(\+|-|${TIMES}|÷|\/)`, 'i').exec(text);
    if (!o) return null;
    ops.push(o[1] === '+' ? '+' : o[1] === '-' ? '-' : o[1] === '÷' || o[1] === '/' ? '/' : '*');
    text = text.slice(o[0].length);
  }
  if (text.trim() || ops.length !== terms.length - 1) return null;
  // Only claim it if standard form is involved: "2 + 3" or "45000" alone belong elsewhere
  if (!mentions && !scaleWord && !terms.some((t) => t.sf)) return null;
  return { terms, ops, want };
}

export function solveStandardForm(input: string): SFSolution {
  const req = readStandardForm(input);
  if (!req) throw new StandardFormError('Write it like 3.2 × 10^4, or "45000 in scientific notation".');
  const [a] = req.terms;
  if (req.ops.length) return operate(req.terms.map((t) => t.x), req.ops, req.want !== 'ordinary');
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
  if (v.isZero()) throw new StandardFormError('0 has no scientific notation.');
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
    explanation: `Put the decimal point just after the first digit that isn't zero: $${mantissa}$. Scientific notation always starts with a number from $1$ up to (but not including) $10$.`,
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
      explanation: `Write $${dec(x.m)}$ in scientific notation first: $${dec(x.m)} = ${dec(n.m)} \\times 10^{${shift}}$.`,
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

function operate(xs: SF[], ops: Op[], wantSF: boolean): SFSolution {
  const multiplying = ops.every((o) => o === '*' || o === '/');
  if (!multiplying && !ops.every((o) => o === '+' || o === '-')) {
    throw new StandardFormError('Mixing + or − with × or ÷ in one go isn\'t supported yet. Do one calculation at a time.');
  }
  const q = xs.map((x, i) => `${i ? `${OP_TEX[ops[i - 1]]} ` : ''}(${sfTex(x)})`).join(' ');
  const start: Line = xs.flatMap((x, i) => [...(i ? [{ id: `op${i}`, tex: OP_TEX[ops[i - 1]] }] : []), { id: `t${i}`, tex: `\\left(${sfTex(x)}\\right)` }]);
  const steps: Step[] = [];
  const kind: SFKind = ops.length === 1 ? OP_KIND[ops[0]] : multiplying ? (ops.includes('/') && !ops.includes('*') ? 'divide' : 'multiply') : ops.includes('-') && !ops.includes('+') ? 'subtract' : 'add';
  const sign = (i: number) => (i ? ops[i - 1] : multiplying ? '*' : '+');

  if (multiplying) {
    xs.forEach((x, i) => {
      if (i && ops[i - 1] === '/' && x.m.isZero()) throw new StandardFormError("You can't divide by 0.");
    });
    const m = xs.reduce((acc, x, i) => (i === 0 ? x.m : sign(i) === '*' ? acc.mul(x.m) : acc.div(x.m)), Fraction.ZERO);
    const e = xs.reduce((acc, x, i) => (i === 0 ? x.e : sign(i) === '*' ? acc + x.e : acc - x.e), 0);
    const rounded = !m.isTerminating();
    const nums = xs.map((x, i) => `${i ? `${OP_TEX[sign(i)]} ` : ''}${dec(x.m)}`).join(' ');
    const pows = xs.map((x, i) => `${i ? `${OP_TEX[sign(i)]} ` : ''}10^{${x.e}}`).join(' ');
    const regroup = `\\left(${nums}\\right) \\times \\left(${pows}\\right)`;
    steps.push({
      title: ops.includes('*') ? 'Group the numbers and the powers of 10' : 'Split into the numbers and the powers of 10',
      frames: [[{ id: 't0', tex: regroup, tone: 'focus' }]],
      latex: regroup,
      explanation: ops.includes('*') ? 'Multiplying can be done in any order, so put the numbers together and the powers of 10 together.' : 'Divide the numbers, and divide the powers of 10, separately.',
      hint: 'Deal with the numbers and the powers of 10 separately.',
    });
    const powerSum = xs.map((x, i) => (i === 0 ? `${x.e}` : `${sign(i) === '*' ? '+' : '-'} ${paren(x.e)}`)).join(' ');
    const worked = `${dec(m)} \\times 10^{${e}}`;
    steps.push({
      title: ops.every((o) => o === '*') ? 'Multiply the numbers, add the powers' : ops.every((o) => o === '/') ? 'Divide the numbers, subtract the powers' : 'Work out the numbers, then the powers',
      frames: [[{ id: 't0', tex: worked, tone: 'merge' }]],
      latex: worked,
      explanation: `$${nums} ${rounded ? '\\approx' : '='} ${dec(m)}$ and $${pows} = 10^{${powerSum}} = 10^{${e}}$. Multiplying powers of 10 **adds** them; dividing **subtracts** them.`,
      hint: 'Multiply or divide the numbers. Add the powers for ×, subtract them for ÷.',
      tone: 'key',
    });
    const res: SF = { m, e };
    if (!wantSF) return toOrdinary(res, steps, start, q, kind);
    return fixUp(res, steps, start, q, kind, rounded);
  }

  // + and −: write every number with the biggest power of 10, then add or subtract the numbers
  const top = Math.max(...xs.map((x) => x.e));
  const matched = xs.map((x) => ({ m: x.m.div(TEN.pow(top - x.e)), e: top }));
  if (xs.some((x) => x.e !== top)) {
    const moved = xs.filter((x) => x.e !== top);
    const line: Line = matched.flatMap((x, i) => [...(i ? [{ id: `op${i}`, tex: OP_TEX[ops[i - 1]] }] : []), { id: `t${i}`, tex: `\\left(${sfTex(x)}\\right)`, tone: xs[i].e !== top ? ('new' as const) : undefined }]);
    steps.push({
      title: `Write ${xs.length > 2 ? 'them all' : 'both'} with $10^{${top}}$`,
      frames: [line],
      latex: line.map((t) => t.tex).join(' '),
      explanation: `You can only add or subtract the numbers when the powers match. ${moved.map((x) => `$${sfTex(x)} = ${sfTex({ m: x.m.div(TEN.pow(top - x.e)), e: top })}$`).join(', ')}: when the power goes up, the number gets smaller to make up for it.`,
      hint: 'Make the powers of 10 the same first (or write them all out in full).',
      tone: 'key',
    });
  }
  const m = matched.reduce((acc, x, i) => (i === 0 ? x.m : sign(i) === '+' ? acc.add(x.m) : acc.sub(x.m)), Fraction.ZERO);
  const res: SF = { m, e: top };
  const sum = matched.map((x, i) => `${i ? `${sign(i)} ` : ''}${dec(x.m)}`).join(' ');
  const worked = `${dec(m)} \\times 10^{${top}}`;
  steps.push({
    title: ops.every((o) => o === '+') ? 'Add the numbers' : ops.every((o) => o === '-') ? 'Subtract the numbers' : 'Add and subtract the numbers',
    frames: [[{ id: 't0', tex: worked, tone: 'merge' }]],
    latex: worked,
    explanation: `$${sum} = ${dec(m)}$. The power of 10 stays the same, like adding $3$ thousand and $5$ thousand.`,
    hint: 'Work out the numbers in front; keep the power.',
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
  steps.push({ title: 'Write it in standard notation', frames: [[{ id: 't0', tex: ordinary(v), tone: 'new' }]], latex: ordinary(v), explanation: `Move the point ${Math.abs(x.e)} places ${x.e >= 0 ? 'right' : 'left'}.` });
  steps.push({ title: 'Answer', latex: `${q} = ${ordinary(v)}`, tone: 'result' });
  return { kind, question: q, start, steps, answer: ordinary(v), value: v, wantSF: false, rounded: !v.isTerminating() };
}

// ─── Checking ───────────────────────────────────────────────────────────────

/** Accepts 4.5 × 10^4, 4.5x10^4, 4.5e4, or an ordinary number like 45000 / 45,000. */
export function checkStandardForm(input: string, sol: SFSolution): CheckResult {
  const req = readStandardForm(/\d/.test(input) && !/10\s*\^|e[+-]?\d|10[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/i.test(input) ? `${input} scientific notation` : input);
  if (!req || req.ops.length || req.terms.length !== 1) return { status: 'invalid', message: 'Write a number like 4.5 × 10^4 or 45000.' };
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
    return { status: 'partial', message: t.sf ? 'Right value, but the first number must be between 1 and 10.' : 'Right value. Now write it in scientific notation.' };
  }
  return { status: 'correct', message: 'Correct!' };
}
