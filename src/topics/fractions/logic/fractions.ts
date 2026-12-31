import { Fraction, gcd, lcm } from '@/core/math/fraction';
import type { CheckResult, Line, Step } from '@/core/steps/types';

export class FractionsError extends Error {
  name = 'FractionsError';
}

export type FracOp = '+' | '-' | '*' | '/';
export type FractionsKind = 'add' | 'subtract' | 'multiply' | 'divide' | 'simplify' | 'toMixed' | 'toImproper' | 'toDecimal' | 'toPercent' | 'of';

/** One bar in a bar model: num shaded parts out of den per whole. */
export interface Bar {
  label: string;
  num: bigint;
  den: bigint;
  colour: 0 | 1 | 2;
}

export interface FractionsSolution {
  kind: FractionsKind;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  value: Fraction;
  /** Bar-model snapshots: from step `step` on, show these bars. */
  bars: { step: number; rows: Bar[] }[];
  /** For multiplying: an area model (a/b across, c/d down), from step `step`. */
  area?: { a: Fraction; b: Fraction; step: number };
  /** For "3/5 of 40": the amount split into equal parts. */
  amount?: { total: Fraction; den: bigint; num: bigint; step: number };
  /** The answer should be a fraction (not a decimal) in its simplest form. */
  wantFraction: boolean;
}

// ─── Writing fractions ──────────────────────────────────────────────────────

/** \frac{3}{4}, or a whole number. */
export const ftex = (f: Fraction) => (f.d === 1n ? `${f.n}` : `${f.isNegative() ? '-' : ''}\\frac{${f.abs().n}}{${f.d}}`);

/** 2\frac{3}{4} for improper fractions, otherwise as ftex. */
export function mixedTex(f: Fraction): string {
  const a = f.abs();
  if (a.d === 1n || a.n < a.d) return ftex(f);
  const whole = a.n / a.d;
  return `${f.isNegative() ? '-' : ''}${whole}\\tfrac{${a.n % a.d}}{${a.d}}`;
}
const isImproper = (f: Fraction) => f.d !== 1n && f.abs().n > f.d;
/** The fraction as written, unsimplified: 6/8 stays 6/8. */
const raw = (n: bigint, d: bigint) => (d === 1n ? `${n}` : `\\frac{${n}}{${d}}`);

// ─── Reading ────────────────────────────────────────────────────────────────

const VULGAR: Record<string, string> = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅐': '1/7', '⅑': '1/9', '⅒': '1/10' };

/** A number as typed: keeps the numerator and denominator as written, so 6/8 can be simplified. */
export interface Term {
  /** Whole-number part of a mixed number (0 if none). */
  whole: bigint;
  num: bigint;
  den: bigint;
  /** How it was written. */
  form: 'mixed' | 'fraction' | 'whole' | 'decimal';
  value: Fraction;
}

const TERM = /^\s*(-?)\s*(?:(\d+)\s+(\d+)\s*\/\s*(\d+)|(\d+)\s*\/\s*(\d+)|(\d+\.\d+)|(\d+))/;

export interface FractionsRequest {
  terms: Term[];
  ops: FracOp[];
  intent: 'calc' | 'simplify' | 'toMixed' | 'toImproper' | 'toDecimal' | 'toPercent' | 'of';
}

export function readFractions(input: string): FractionsRequest | null {
  let t = input
    .trim()
    .replace(/[−–]/g, '-')
    .replace(/(\d)\s*([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅐⅑⅒])/g, '$1 $2')
    .replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅐⅑⅒]/g, (c) => VULGAR[c])
    .replace(/⁄/g, '/')
    .replace(/(\d+)\s+and\s+(\d+\s*\/\s*\d+)/gi, '$1 $2');
  if (!/\d\s*\/\s*\d/.test(t)) return null;
  const lower = t.toLowerCase();
  if (/[a-z]\s*[=<>]|[=<>]|%/.test(lower)) return null;
  // Variables mean algebra: "x/2 + 1"
  if (/(^|[^a-z])[a-wyz]([^a-z]|$)/i.test(t.replace(/\b(simplify|simplest|form|lowest|terms|write|as|a|an|mixed|number|improper|fraction|decimal|percentage|convert|to|into|of|plus|minus|times|multiplied|by|divided|add|subtract|take|away|from|work|out|what|is|the|and|calculate|find|give|answer|your|in|its)\b/gi, '')))
    return null;

  const intent: FractionsRequest['intent'] = /\bmixed\b/.test(lower)
    ? 'toMixed'
    : /\bimproper|top[- ]heavy\b/.test(lower)
      ? 'toImproper'
      : /\bdecimal\b/.test(lower)
        ? 'toDecimal'
        : /\bpercent(age)?\b/.test(lower)
          ? 'toPercent'
          : /\bsimplif|simplest|lowest terms\b/.test(lower)
            ? 'simplify'
            : /\d\s+of\s+(£|\$)?\d/.test(lower)
              ? 'of'
              : 'calc';
  t = t
    .replace(/\b(simplify|simplest form|in its simplest form|in simplest form|lowest terms|write|convert|express|work out|calculate|what is|find|give|the answer|as an? (?:mixed number|improper fraction|top[- ]heavy fraction|decimal|percentage)|to an? (?:mixed number|improper fraction|decimal|percentage)|into an? (?:mixed number|improper fraction|decimal|percentage)|mixed number|improper fraction|decimal|percentage)\b/gi, ' ')
    .replace(/\s+(?:multiplied\s+by|times)\s+/gi, ' × ')
    .replace(/\s+(?:divided\s+by)\s+/gi, ' ÷ ')
    .replace(/\s+(?:plus|add)\s+/gi, ' + ')
    .replace(/\s+(?:minus|take\s+away|subtract)\s+/gi, ' - ')
    .replace(/\s+of\s+(£|\$)?/gi, ' × ')
    .replace(/[£$?:]/g, ' ')
    .trim();

  const terms: Term[] = [];
  const ops: FracOp[] = [];
  for (let i = 0; i < 6; i++) {
    const m = TERM.exec(t);
    if (!m) return null;
    const neg = m[1] ? -1n : 1n;
    let term: Term;
    if (m[2] !== undefined) {
      const [w, n, d] = [BigInt(m[2]), BigInt(m[3]), BigInt(m[4])];
      if (d === 0n) throw new FractionsError('A fraction cannot have 0 on the bottom.');
      term = { whole: w * neg, num: n, den: d, form: 'mixed', value: Fraction.of(w * d + n, d).mul(neg) };
    } else if (m[5] !== undefined) {
      const [n, d] = [BigInt(m[5]), BigInt(m[6])];
      if (d === 0n) throw new FractionsError('A fraction cannot have 0 on the bottom.');
      term = { whole: 0n, num: n * neg, den: d, form: 'fraction', value: Fraction.of(n * neg, d) };
    } else if (m[7] !== undefined) {
      const f = Fraction.parse(m[7]).mul(neg);
      term = { whole: 0n, num: f.n, den: f.d, form: 'decimal', value: f };
    } else {
      const n = BigInt(m[8]) * neg;
      term = { whole: 0n, num: n, den: 1n, form: 'whole', value: Fraction.of(n) };
    }
    terms.push(term);
    t = t.slice(m[0].length).trim();
    if (!t) break;
    const o = /^(\+|-|×|x|\*|·|÷)/i.exec(t);
    if (!o) return null;
    ops.push(o[1] === '+' ? '+' : o[1] === '-' ? '-' : o[1] === '÷' ? '/' : '*');
    t = t.slice(o[0].length);
  }
  if (t.trim() || ops.length !== terms.length - 1) return null;
  if (!terms.some((x) => x.form === 'fraction' || x.form === 'mixed')) return null;
  return { terms, ops, intent: ops.length ? (intent === 'of' ? 'of' : 'calc') : intent === 'calc' || intent === 'of' ? 'simplify' : intent };
}

export function solveFractions(input: string): FractionsSolution {
  const req = readFractions(input);
  if (!req) throw new FractionsError('Try something like 2/3 + 1/4, or 2 3/4 × 1/5.');
  const [a, b] = req.terms;
  switch (req.intent) {
    case 'simplify':
      return simplifyOne(a);
    case 'toMixed':
      return toMixed(a);
    case 'toImproper':
      return toImproper(a);
    case 'toDecimal':
    case 'toPercent':
      return toDecimal(a, req.intent === 'toPercent');
    case 'of':
      if (req.terms.length === 2 && (b.form === 'whole' || b.form === 'decimal')) return fractionOf(a, b);
      return calc(req.terms, req.ops);
    default:
      return calc(req.terms, req.ops);
  }
}

// ─── Calculating ────────────────────────────────────────────────────────────

const OP_TEX: Record<FracOp, string> = { '+': '+', '-': '-', '*': '\\times', '/': '\\div' };
const KIND: Record<FracOp, FractionsKind> = { '+': 'add', '-': 'subtract', '*': 'multiply', '/': 'divide' };
const termTex = (t: Term) => (t.form === 'mixed' ? `${t.whole}\\tfrac{${t.num}}{${t.den}}` : t.form === 'whole' ? `${t.num}` : t.form === 'decimal' ? t.value.toDecimalString() : raw(t.num, t.den));
const bar = (label: string, f: Fraction, colour: Bar['colour'], den?: bigint): Bar => {
  const d = den ?? f.d;
  return { label, num: f.mul(d).n / f.mul(d).d, den: d, colour };
};

function calc(terms: Term[], ops: FracOp[]): FractionsSolution {
  const adding = ops.every((o) => o === '+' || o === '-');
  if (!adding && !ops.every((o) => o === '*' || o === '/')) throw new FractionsError('Mixing + or − with × or ÷ in one go isn\'t supported yet. Do one calculation at a time.');
  const sign = (i: number): FracOp => (i ? ops[i - 1] : adding ? '+' : '*');
  const question = terms.map((t, i) => `${i ? `${OP_TEX[ops[i - 1]]} ` : ''}${termTex(t)}`).join(' ');
  const tokens = (texs: string[], tones: (Line[number]['tone'] | undefined)[] = []): Line =>
    texs.flatMap((tex, i) => [...(i ? [{ id: `op${i}`, tex: OP_TEX[ops[i - 1]] }] : []), { id: `t${i}`, tex, tone: tones[i] }]);
  const start = tokens(terms.map(termTex));
  const steps: Step[] = [];
  const bars: FractionsSolution['bars'] = [];
  const colours: Bar['colour'][] = [0, 1, 0, 1, 0, 1];
  const nonNegative = terms.every((t) => !t.value.isNegative());
  if (adding && nonNegative && terms.length <= 3) bars.push({ step: -1, rows: terms.map((t, i) => bar(termTex(t), t.value, colours[i])) });
  let xs = terms.map((t) => t.value);
  const mixed = terms.some((t) => t.form === 'mixed');
  const kind: FractionsKind = ops.length === 1 ? KIND[ops[0]] : adding ? (ops.every((o) => o === '-') ? 'subtract' : 'add') : ops.every((o) => o === '/') ? 'divide' : 'multiply';

  // Mixed numbers, whole numbers and decimals become fractions first
  if (terms.some((t) => t.form !== 'fraction')) {
    const conv = (t: Term) =>
      t.form === 'mixed' ? `${termTex(t)} = \\frac{${t.whole} \\times ${t.den} + ${t.num}}{${t.den}} = ${raw(t.value.n, t.value.d)}` : t.form === 'whole' ? `${t.num} = \\frac{${t.num}}{1}` : t.form === 'decimal' ? `${termTex(t)} = ${raw(t.value.n, t.value.d)}` : '';
    const lines = terms.map(conv).filter(Boolean);
    steps.push({
      title: mixed ? 'Change mixed numbers to improper fractions' : 'Write every number as a fraction',
      frames: [tokens(xs.map((x) => raw(x.n, x.d)), terms.map((t) => (t.form === 'fraction' ? undefined : 'new')))],
      latex: lines.join(', \\quad '),
      explanation: mixed ? `Multiply the whole number by the bottom and add the top: ${lines.map((l) => `$${l}$`).join(', ')}.` : `${lines.map((l) => `$${l}$`).join(', ')}.`,
      hint: 'Make every number a single fraction first.',
    });
  }

  if (adding) {
    const d = xs.reduce((acc, x) => lcm(acc, x.d), 1n);
    const ks = xs.map((x) => d / x.d);
    if (xs.some((x) => x.d !== d)) {
      const eq = (f: Fraction, k: bigint) => (k === 1n ? raw(f.n, f.d) : `\\frac{${f.n} \\times ${k}}{${f.d} \\times ${k}}`);
      const line = tokens(
        xs.map((x, i) => raw(x.n * ks[i], d)),
        ks.map((k) => (k === 1n ? undefined : 'new')),
      );
      steps.push({
        title: `Make the bottoms the same: $${d}$`,
        frames: [tokens(xs.map((x, i) => eq(x, ks[i])), xs.map(() => 'focus')), line],
        latex: line.map((l) => l.tex).join(' '),
        explanation: `You can only add or subtract fractions when the denominators match. $${d}$ is the least common multiple of ${xs.map((x) => `$${x.d}$`).join(', ')}. Whatever you do to the bottom, do to the top, so the value doesn't change.`,
        hint: `What is the smallest number all the bottoms go into?`,
        tone: 'key',
      });
      if (nonNegative && terms.length <= 3) bars.push({ step: steps.length - 1, rows: xs.map((x, i) => bar(raw(x.n * ks[i], d), x, colours[i], d)) });
    }
    const tops = xs.map((x, i) => x.n * ks[i]);
    const topSum = tops.reduce((acc, t, i) => (i === 0 ? t : sign(i) === '+' ? acc + t : acc - t), 0n);
    const result = xs.reduce((acc, x, i) => (i === 0 ? x : sign(i) === '+' ? acc.add(x) : acc.sub(x)), Fraction.ZERO);
    const sumTex = tops.map((t, i) => `${i ? `${sign(i)} ` : ''}${i && t < 0n ? `(${t})` : t}`).join(' ');
    steps.push({
      title: ops.every((o) => o === '+') ? 'Add the tops' : ops.every((o) => o === '-') ? 'Subtract the tops' : 'Add and subtract the tops',
      frames: [[{ id: 't0', tex: `\\frac{${sumTex}}{${d}}`, tone: 'focus' }], [{ id: 't0', tex: raw(topSum, d), tone: 'merge' }]],
      latex: raw(topSum, d),
      explanation: `Work out the numerators: $${sumTex} = ${topSum}$. The denominator stays $${d}$: you're counting ${d}ths.`,
      hint: 'Keep the bottom the same.',
    });
    if (topSum >= 0n && nonNegative && terms.length <= 3) bars.push({ step: steps.length - 1, rows: [...(bars.at(-1)?.rows ?? []), bar(raw(topSum, d), result, 2, d)] });
    return finish(steps, start, question, kind, result, topSum, d, mixed, bars);
  }

  if (ops.includes('/')) {
    xs.forEach((x, i) => {
      if (i && sign(i) === '/' && x.isZero()) throw new FractionsError("You can't divide by 0.");
    });
    const flipped = xs.map((x, i) => (i && sign(i) === '/' ? x.inv() : x));
    const line: Line = flipped.flatMap((x, i) => [...(i ? [{ id: `op${i}`, tex: '\\times', tone: sign(i) === '/' ? ('flip' as const) : undefined }] : []), { id: `t${i}`, tex: raw(x.n, x.d), tone: i && sign(i) === '/' ? ('flip' as const) : undefined }]);
    steps.push({
      title: 'Keep, change, flip',
      frames: [line],
      latex: line.map((l) => l.tex).join(' '),
      explanation: `Keep the first fraction, change $\\div$ to $\\times$, and flip the fraction after it upside down: dividing by $\\frac{a}{b}$ is the same as multiplying by $\\frac{b}{a}$.`,
      hint: 'Dividing by a fraction is multiplying by its reciprocal.',
      tone: 'key',
    });
    xs = flipped;
  }
  const top = xs.reduce((acc, x) => acc * x.n, 1n);
  const bottom = xs.reduce((acc, x) => acc * x.d, 1n);
  const result = Fraction.of(top, bottom);
  steps.push({
    title: 'Multiply the tops, multiply the bottoms',
    frames: [[{ id: 't0', tex: `\\frac{${xs.map((x) => (x.n < 0n ? `(${x.n})` : `${x.n}`)).join(' \\times ')}}{${xs.map((x) => x.d).join(' \\times ')}}`, tone: 'focus' }], [{ id: 't0', tex: raw(top, bottom), tone: 'merge' }]],
    latex: raw(top, bottom),
    explanation: `Tops: $${xs.map((x) => x.n).join(' \\times ')} = ${top}$. Bottoms: $${xs.map((x) => x.d).join(' \\times ')} = ${bottom}$.`,
    hint: 'Top times top, bottom times bottom.',
    tone: ops.includes('/') ? undefined : 'key',
  });
  const [x, y] = xs;
  const area = xs.length === 2 && !ops.includes('/') && !x.isNegative() && !y.isNegative() && x.lte(1) && y.lte(1) ? { a: x, b: y, step: steps.length - 1 } : undefined;
  return { ...finish(steps, start, question, kind, result, top, bottom, mixed, bars), area };
}

/** Simplify the working's fraction n/d (as it came out, before cancelling), then write improper answers as mixed numbers. */
function finish(steps: Step[], start: Line, question: string, kind: FractionsKind, result: Fraction, n: bigint, d: bigint, mixed: boolean, bars: FractionsSolution['bars']): FractionsSolution {
  const g = gcd(n < 0n ? -n : n, d);
  if (g > 1n && d !== 1n) {
    const line: Line = [{ id: 'a', tex: ftex(result), tone: 'merge' }];
    steps.push({
      title: `Simplify: divide top and bottom by $${g}$`,
      frames: [[{ id: 'a', tex: `\\frac{${n} \\div ${g}}{${d} \\div ${g}}`, tone: 'focus' }], line],
      latex: ftex(result),
      explanation: `$${g}$ is the greatest common factor of $${n < 0n ? -n : n}$ and $${d}$, so dividing by it gives the simplest form.`,
      hint: 'Is there a number that divides into the top and the bottom?',
    });
  }
  let answer = ftex(result);
  if (isImproper(result)) {
    const line: Line = [{ id: 'a', tex: mixedTex(result), tone: 'new' }];
    const whole = result.abs().n / result.d;
    steps.push({
      title: 'Write it as a mixed number',
      frames: [line],
      latex: `${ftex(result)} = ${mixedTex(result)}`,
      explanation: `$${result.abs().n} \\div ${result.d} = ${whole}$ remainder $${result.abs().n % result.d}$: that's $${whole}$ wholes and $${raw(result.abs().n % result.d, result.d)}$ left over.`,
      hint: 'How many whole ones fit? What is left?',
    });
    answer = mixed ? mixedTex(result) : `${ftex(result)} = ${mixedTex(result)}`;
  }
  steps.push({ title: 'Answer', latex: `${question} = ${answer}`, tone: 'result' });
  return { kind, question, start, steps, answer, value: result, bars, wantFraction: true };
}

// ─── One fraction ───────────────────────────────────────────────────────────

function simplifyOne(t: Term): FractionsSolution {
  const f = t.value;
  const q = termTex(t);
  const start: Line = [{ id: 'a', tex: q }];
  const steps: Step[] = [];
  const g = gcd(t.num < 0n ? -t.num : t.num, t.den);
  if (t.form === 'fraction' && g > 1n) {
    steps.push({
      title: `Find the greatest common factor: $${g}$`,
      frames: [[{ id: 'a', tex: q, tone: 'focus' }]],
      latex: q,
      explanation: `$${g}$ is the biggest number that divides into both $${t.num}$ and $${t.den}$.`,
      hint: `What is the biggest number that goes into $${t.num}$ and $${t.den}$?`,
      tone: 'key',
    });
    steps.push({
      title: `Divide top and bottom by $${g}$`,
      frames: [[{ id: 'a', tex: `\\frac{${t.num} \\div ${g}}{${t.den} \\div ${g}}`, tone: 'focus' }], [{ id: 'a', tex: ftex(f), tone: 'merge' }]],
      latex: ftex(f),
      explanation: 'Dividing the top and bottom by the same number keeps the value the same, just in smaller pieces.',
      hint: 'Divide both by the same number.',
    });
  } else {
    steps.push({ title: 'It is already as simple as it gets', latex: q, explanation: `$${t.num}$ and $${t.den}$ have no common factor except $1$.`, tone: 'key' });
  }
  steps.push({ title: 'Answer', latex: `${q} = ${ftex(f)}`, tone: 'result' });
  return {
    kind: 'simplify',
    question: q,
    start,
    steps,
    answer: ftex(f),
    value: f,
    bars: [
      { step: -1, rows: [bar(q, f, 0, t.den)] },
      { step: steps.length - 2, rows: [bar(q, f, 0, t.den), bar(ftex(f), f, 2)] },
    ],
    wantFraction: true,
  };
}

function toMixed(t: Term): FractionsSolution {
  const f = t.value;
  const q = termTex(t);
  if (!isImproper(f)) throw new FractionsError('That is not top-heavy, so it is not a mixed number. Try something like 17/5.');
  const whole = f.n / f.d;
  const rem = f.n % f.d;
  const start: Line = [{ id: 'a', tex: q }];
  const steps: Step[] = [
    {
      title: `How many times does $${f.d}$ go into $${f.n}$?`,
      frames: [[{ id: 'a', tex: `${f.n} \\div ${f.d} = ${whole} \\text{ r } ${rem}`, tone: 'new' }]],
      latex: `${f.n} \\div ${f.d} = ${whole} \\text{ r } ${rem}`,
      explanation: `$${f.d} \\times ${whole} = ${f.d * whole}$, with $${rem}$ left over.`,
      hint: 'Divide the top by the bottom.',
      tone: 'key',
    },
    {
      title: 'Whole number, then the remainder over the bottom',
      frames: [[{ id: 'a', tex: mixedTex(f), tone: 'merge' }]],
      latex: mixedTex(f),
      explanation: `$${whole}$ wholes, and $${rem}$ ${f.d}ths left over.`,
    },
  ];
  steps.push({ title: 'Answer', latex: `${q} = ${mixedTex(f)}`, tone: 'result' });
  return { kind: 'toMixed', question: q, start, steps, answer: mixedTex(f), value: f, bars: [{ step: -1, rows: [bar(q, f, 0)] }], wantFraction: true };
}

function toImproper(t: Term): FractionsSolution {
  if (t.form !== 'mixed') throw new FractionsError('Give a mixed number, like 2 3/4.');
  const f = t.value;
  const q = termTex(t);
  const start: Line = [{ id: 'a', tex: q }];
  const steps: Step[] = [
    {
      title: 'Multiply the whole number by the bottom, then add the top',
      frames: [[{ id: 'a', tex: `\\frac{${t.whole} \\times ${t.den} + ${t.num}}{${t.den}}`, tone: 'focus' }], [{ id: 'a', tex: raw(f.n, f.d), tone: 'merge' }]],
      latex: raw(f.n, f.d),
      explanation: `Each whole is $${t.den}$ ${t.den}ths, so $${t.whole}$ wholes is $${t.whole * t.den}$ ${t.den}ths. Add the $${t.num}$ extra: $${f.n}$ ${t.den}ths.`,
      hint: `How many ${t.den}ths are in ${t.whole} wholes?`,
      tone: 'key',
    },
  ];
  steps.push({ title: 'Answer', latex: `${q} = ${raw(f.n, f.d)}`, tone: 'result' });
  return { kind: 'toImproper', question: q, start, steps, answer: raw(f.n, f.d), value: f, bars: [{ step: -1, rows: [bar(q, f, 0)] }], wantFraction: true };
}

function toDecimal(t: Term, percent: boolean): FractionsSolution {
  const f = t.value;
  const q = termTex(t);
  const start: Line = [{ id: 'a', tex: q }];
  const steps: Step[] = [];
  const exact = f.isTerminating();
  const dec = exact ? f.toDecimalString() : `${+f.toNumber().toFixed(3)}`;
  // A denominator that goes into 10, 100 or 1000 makes it easy
  const power = [10n, 100n, 1000n, 10000n].find((p) => p % f.d === 0n);
  if (power) {
    const k = power / f.d;
    steps.push({
      title: `Make the bottom $${power}$`,
      frames: [[{ id: 'a', tex: `\\frac{${f.n} \\times ${k}}{${f.d} \\times ${k}} = \\frac{${f.n * k}}{${power}}`, tone: 'new' }]],
      latex: `\\frac{${f.n * k}}{${power}}`,
      explanation: `$${f.d}$ goes into $${power}$, so multiply the top and bottom by $${k}$. Then it reads straight off as a decimal.`,
      hint: 'Can you make the bottom 10, 100 or 1000?',
      tone: 'key',
    });
  } else {
    steps.push({
      title: `Divide $${f.n} \\div ${f.d}$`,
      frames: [[{ id: 'a', tex: `${f.n} \\div ${f.d} ${exact ? '=' : '\\approx'} ${dec}`, tone: 'new' }]],
      latex: `${f.n} \\div ${f.d} ${exact ? '=' : '\\approx'} ${dec}`,
      explanation: exact ? 'A fraction is a division: top ÷ bottom.' : 'A fraction is a division: top ÷ bottom. This one recurs (repeats forever), so round it to 3 decimal places.',
      hint: 'A fraction means top divided by bottom.',
      tone: 'key',
    });
  }
  let answer = dec;
  let value = f;
  if (percent) {
    const pct = f.mul(100);
    const p = pct.isTerminating() ? pct.toDecimalString() : `${+pct.toNumber().toFixed(1)}`;
    steps.push({ title: 'Multiply by 100 for a percentage', frames: [[{ id: 'a', tex: `${dec} \\times 100 = ${p}\\%`, tone: 'new' }]], latex: `${p}\\%`, explanation: 'Per cent means out of 100.' });
    answer = `${p}\\%`;
    value = pct;
  }
  steps.push({ title: 'Answer', latex: `${q} ${exact ? '=' : '\\approx'} ${answer}`, tone: 'result' });
  return { kind: percent ? 'toPercent' : 'toDecimal', question: q, start, steps, answer, value, bars: [{ step: -1, rows: [bar(q, f, 0)] }], wantFraction: false };
}

/** 3/5 of 40: divide by the bottom, multiply by the top. */
function fractionOf(a: Term, b: Term): FractionsSolution {
  const f = a.value;
  const amount = b.value;
  const q = `${termTex(a)} \\text{ of } ${termTex(b)}`;
  const start: Line = [{ id: 'a', tex: q }];
  const one = amount.div(f.d);
  const result = one.mul(f.n);
  const show = (x: Fraction) => (x.isTerminating() ? x.toDecimalString() : ftex(x));
  const steps: Step[] = [
    {
      title: `Divide by the bottom: $${show(amount)} \\div ${f.d}$`,
      frames: [[{ id: 'a', tex: `${show(amount)} \\div ${f.d} = ${show(one)}`, tone: 'new' }]],
      latex: `${show(amount)} \\div ${f.d} = ${show(one)}`,
      explanation: `Split $${show(amount)}$ into $${f.d}$ equal parts: each part, $${raw(1n, f.d)}$, is $${show(one)}$.`,
      hint: `What is $${raw(1n, f.d)}$ of it?`,
      tone: 'key',
    },
    {
      title: `Times by the top: $${show(one)} \\times ${f.n}$`,
      frames: [[{ id: 'a', tex: `${show(one)} \\times ${f.n} = ${show(result)}`, tone: 'merge' }]],
      latex: `${show(one)} \\times ${f.n} = ${show(result)}`,
      explanation: `We want $${f.n}$ of those parts.`,
      hint: `How many parts do you need?`,
    },
  ];
  steps.push({ title: 'Answer', latex: `${q} = ${show(result)}`, tone: 'result' });
  return { kind: 'of', question: q, start, steps, answer: show(result), value: result, bars: [], amount: { total: amount, den: f.d, num: f.n, step: 0 }, wantFraction: false };
}

// ─── Checking ───────────────────────────────────────────────────────────────

export function checkFractions(input: string, sol: FractionsSolution): CheckResult {
  const text = input.trim().replace(/^[a-z]+\s*=\s*/i, '').replace(/%$/, '');
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  let terms: Term[] | null = null;
  try {
    terms = readFractions(`${text} + 0/1`)?.terms.slice(0, 1) ?? null;
  } catch {
    terms = null;
  }
  const t = terms?.[0];
  if (!t) return { status: 'invalid', message: 'Write a fraction like 3/4, a mixed number like 2 1/3, or a number.' };
  const target = sol.value;
  const close = !target.isTerminating() && Math.abs(t.value.toNumber() - target.toNumber()) < 0.0006;
  if (!t.value.eq(target) && !close) {
    if (t.value.eq(target.neg())) return { status: 'incorrect', message: 'Check the sign.' };
    return { status: 'incorrect', message: 'Not quite. Check each step.' };
  }
  if (!sol.wantFraction) return { status: 'correct', message: 'Correct!' };
  if (t.form === 'decimal' || t.form === 'whole') return t.value.d === 1n ? { status: 'correct', message: 'Correct!' } : { status: 'partial', message: 'Right value. Now write it as a fraction.' };
  if (gcd(t.num < 0n ? -t.num : t.num, t.den) > 1n) return { status: 'partial', message: 'Right value, but it can be simplified.' };
  return { status: 'correct', message: t.form === 'mixed' || !isImproper(target) ? 'Correct!' : 'Correct! You could also write it as a mixed number.' };
}
