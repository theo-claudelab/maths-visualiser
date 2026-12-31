import type { Node } from '@/core/math/ast';
import { variablesIn } from '@/core/math/ast';
import { Fraction } from '@/core/math/fraction';
import { NonLinearError } from '@/core/math/linear';
import { collectTerms, multiTerms, mtermsToNode } from '@/core/math/multi';
import type { MTerm } from '@/core/math/multi';
import { ParseError, parseExpression, parseStatement } from '@/core/math/parser';
import type { CheckResult, Line, Step } from '@/core/steps/types';

export class RearrangeError extends Error {
  name = 'RearrangeError';
}

/** One undo in the function machine: what was done to the subject, and how to undo it. */
export interface Op {
  forward: string;
  backward: string;
  /** The step that undoes it. */
  at?: number;
}

export interface RearrangeSolution {
  subject: string;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  /** The rearranged formula, for checking. */
  result: Node;
  /** Every letter, other than the subject, that the formula uses. */
  others: string[];
  pi: string | null;
  /** The function machine (single-occurrence formulas only), outermost operation last. */
  ops: Op[];
  method: 'undo' | 'collect';
  /** What the machine's output is (the other side of the formula). */
  outside: string;
}

// ─── Building and tidying expressions ───────────────────────────────────────

const num = (v: number | Fraction): Node => {
  const f = Fraction.from(v);
  return { type: 'num', value: f, raw: f.toDecimalString() };
};
const isNum = (n: Node, v?: number) => n.type === 'num' && (v === undefined || n.value.eq(v));
const add = (left: Node, right: Node): Node => (isNum(right, 0) ? left : isNum(left, 0) ? right : right.type === 'neg' ? { type: 'sub', left, right: right.arg } : { type: 'add', left, right });
const sub = (left: Node, right: Node): Node => (isNum(right, 0) ? left : right.type === 'neg' ? { type: 'add', left, right: right.arg } : { type: 'sub', left, right });
const neg = (arg: Node): Node => (arg.type === 'neg' ? arg.arg : isNum(arg) ? num((arg as { value: Fraction }).value.neg()) : { type: 'neg', arg });
const pow = (base: Node, exp: Node): Node => ({ type: 'pow', base: strip(base), exp });
const strip = (n: Node): Node => (n.type === 'group' ? strip(n.inner) : n);

/** Flatten a product into its factors. */
function factors(n: Node): Node[] {
  n = strip(n);
  if (n.type === 'mul') return [...factors(n.left), ...factors(n.right)];
  return [n];
}
/** Multiply, keeping numbers first, then π, then letters, then the rest; numbers combine. */
function mul(a: Node, b: Node, pi: string | null): Node {
  const fs = [...factors(a), ...factors(b)];
  let k = Fraction.ONE;
  const rest: Node[] = [];
  for (const f of fs) {
    if (f.type === 'num') k = k.mul(f.value);
    else if (f.type === 'neg') {
      k = k.neg();
      rest.push(...factors(f.arg));
    } else rest.push(f);
  }
  if (k.isZero()) return num(0);
  const rank = (f: Node) => (f.type === 'var' ? (f.name === pi ? 0 : 1) : f.type === 'pow' && strip(f.base).type === 'var' ? 1 : 2);
  rest.sort((x, y) => rank(x) - rank(y));
  const parts: Node[] = [...(k.abs().eq(1) && rest.length ? [] : [num(k.abs())]), ...rest];
  const product = parts.reduce((acc, f) => ({ type: 'mul', left: acc, right: f, implicit: true }) as Node);
  return k.isNegative() ? neg(product) : product;
}
function div(a: Node, b: Node, pi: string | null): Node {
  a = strip(a);
  b = strip(b);
  if (isNum(b, 1)) return a;
  if (isNum(b, -1)) return neg(a);
  // (a / b) / c = a / (bc), and a / (b / c) = ac / b
  if (a.type === 'div') return div(a.left, mul(a.right, b, pi), pi);
  if (b.type === 'div') return div(mul(a, b.right, pi), b.left, pi);
  if (b.type === 'neg') return neg(div(a, b.arg, pi));
  return { type: 'div', left: a, right: b };
}
/** Multiply when one side might be a fraction: (a / b) × c = ac / b. */
function mulAll(a: Node, b: Node, pi: string | null): Node {
  a = strip(a);
  b = strip(b);
  if (a.type === 'div') return div(mul(a.left, b, pi), a.right, pi);
  if (b.type === 'div') return div(mul(a, b.left, pi), b.right, pi);
  return mul(a, b, pi);
}

// ─── Writing expressions ────────────────────────────────────────────────────

const PREC: Record<Node['type'], number> = { add: 1, sub: 1, neg: 2, mul: 3, div: 4, pow: 5, num: 6, var: 6, group: 6 };
const rootOf = (exp: Node): number | null => {
  const e = strip(exp);
  if (e.type === 'div' && isNum(e.left, 1) && e.right.type === 'num') return Number(e.right.value.n);
  return null;
};

export function tex(n: Node, pi: string | null): string {
  // Brackets go wherever the inside binds more loosely than its surroundings (typed brackets included)
  const wrap = (c: Node, min: number) => (PREC[strip(c).type] < min ? `\\left(${tex(c, pi)}\\right)` : tex(c, pi));
  switch (n.type) {
    case 'num':
      return n.value.toLatex({ decimals: true });
    case 'var':
      return n.name === pi ? '\\pi' : n.name;
    case 'group':
      return tex(n.inner, pi);
    case 'neg':
      return `-${wrap(n.arg, 3)}`;
    case 'add':
      return `${tex(n.left, pi)} + ${wrap(n.right, 2)}`;
    case 'sub':
      return `${tex(n.left, pi)} - ${wrap(n.right, 2)}`;
    case 'mul': {
      const l = wrap(n.left, 3);
      const r = strip(n.right).type === 'neg' ? `\\left(${tex(n.right, pi)}\\right)` : wrap(n.right, 3);
      // Juxtapose unless two numbers would run together
      const needsTimes = /\d$/.test(l) && /^[\d.]/.test(r);
      return needsTimes ? `${l} \\times ${r}` : `${l}${r.startsWith('\\pi') || /^[a-zA-Z]/.test(r) ? (l.endsWith('\\pi') ? ' ' : '') : ''}${r}`;
    }
    case 'div':
      return `\\frac{${tex(n.left, pi)}}{${tex(n.right, pi)}}`;
    case 'pow': {
      const k = rootOf(n.exp);
      if (k === 2) return `\\sqrt{${tex(n.base, pi)}}`;
      if (k) return `\\sqrt[${k}]{${tex(n.base, pi)}}`;
      return `${wrap(n.base, 6)}^{${tex(n.exp, pi)}}`;
    }
  }
}

// ─── Reading ────────────────────────────────────────────────────────────────

/** The letter π stands for while parsing (the parser only knows single letters). */
const freeLetter = (s: string) => [...'QZKJWV'].find((c) => !s.includes(c)) ?? 'Q';

export interface RearrangeRequest {
  subject: string;
  left: Node;
  right: Node;
  pi: string | null;
  formula: string;
}

export function readRearrange(input: string): RearrangeRequest | null {
  const t = input.replace(/[−–]/g, '-').trim();
  const subjectM = /\bmake\s+([a-zA-Zπ])\s+(?:the\s+)?subject\b/i.exec(t) ?? /\bfor\s+([a-zA-Z])\s*[.?]*$/i.exec(/^\s*(?:rearrange|solve|change)\b/i.test(t) ? t : '') ?? /^\s*(?:rearrange|solve|change)\s+for\s+([a-zA-Z])\b/i.exec(t) ?? /\b([a-zA-Z])\s+in terms of\b/i.exec(t);
  if (!subjectM) return null;
  const subject = subjectM[1];
  let formula = t
    .replace(subjectM[0], ' ')
    .replace(/\b(?:rearrange|make|the|subject|of|to|solve|for|formula|change|write|find|an|expression|so|that|is|in terms of|[,;:.?])\b/gi, ' ')
    .replace(/[,;:?]/g, ' ')
    .trim();
  // Keep just the bit with the equals sign
  const m = /[^=]*=[^=]*/.exec(formula);
  if (!m) throw new RearrangeError('Give the formula with an equals sign, like "solve V = πr²h for r".');
  formula = m[0].trim().replace(/\s+(?:and|then)\s*$/, '');
  if (/[<>≤≥]/.test(formula)) return null;
  const pi = /π|\bpi\b/.test(formula) ? freeLetter(formula) : null;
  const prepared = formula
    .replace(/\bpi\b|π/g, pi ?? 'π')
    .replace(/sqrt\s*/gi, '√')
    .replace(/[½⅓¼¾⅔]/g, (c) => ({ '½': '(1/2)', '⅓': '(1/3)', '¼': '(1/4)', '¾': '(3/4)', '⅔': '(2/3)' })[c]!)
    // √x and √(…) become powers of ½
    .replace(/√\s*\(/g, '(1/2)√(')
    .replace(/√\s*([a-zA-Z0-9]+)/g, '($1)^(1/2)');
  // "(1/2)√(stuff)" was a placeholder: turn √( … ) into ( … )^(1/2) by matching brackets
  const sqrtFixed = fixRoots(prepared);
  let left: Node;
  let right: Node;
  try {
    const st = parseStatement(sqrtFixed);
    if (st.ops.length !== 1 || st.ops[0] !== '=') return null;
    [left, right] = st.parts;
  } catch (e) {
    if (e instanceof ParseError) throw new RearrangeError(`I couldn't read the formula "${formula}".`);
    throw e;
  }
  const vars = new Set([...variablesIn(left), ...variablesIn(right)]);
  if (!vars.has(subject)) throw new RearrangeError(`There's no ${subject} in ${formula}.`);
  return { subject, left, right, pi, formula };
}

function fixRoots(s: string): string {
  let out = s;
  for (let i = out.indexOf('(1/2)√('); i >= 0; i = out.indexOf('(1/2)√(')) {
    let depth = 0;
    let j = i + 6;
    for (; j < out.length; j++) {
      if (out[j] === '(') depth++;
      else if (out[j] === ')' && --depth === 0) break;
    }
    out = `${out.slice(0, i)}${out.slice(i + 6, j + 1)}^(1/2)${out.slice(j + 1)}`;
  }
  return out;
}

// ─── Solving ────────────────────────────────────────────────────────────────

const count = (n: Node, s: string): number => {
  switch (n.type) {
    case 'var':
      return n.name === s ? 1 : 0;
    case 'num':
      return 0;
    case 'neg':
      return count(n.arg, s);
    case 'group':
      return count(n.inner, s);
    case 'pow':
      return count(n.base, s) + count(n.exp, s);
    default:
      return count(n.left, s) + count(n.right, s);
  }
};
const has = (n: Node, s: string) => count(n, s) > 0;

export function solveRearrange(input: string): RearrangeSolution {
  const req = readRearrange(input);
  if (!req) throw new RearrangeError('Try "make r the subject of V = πr²h".');
  const { subject: s, pi } = req;
  let L = req.left;
  let R = req.right;
  const T = (n: Node) => tex(n, pi);
  const question = `\\text{Make } ${s} \\text{ the subject of } ${T(L)} = ${T(R)}`;
  const start: Line = [
    { id: 'L', tex: T(L) },
    { id: 'eq', tex: '=' },
    { id: 'R', tex: T(R) },
  ];
  const steps: Step[] = [];
  const line = (l: Node, r: Node, tone?: 'new' | 'focus'): Line => [
    { id: 'L', tex: T(l), tone },
    { id: 'eq', tex: '=' },
    { id: 'R', tex: T(r), tone: tone === 'new' ? 'new' : undefined },
  ];
  const others = [...new Set([...variablesIn(L), ...variablesIn(R)])].filter((v) => v !== s && v !== pi);

  // Keep the subject on the left
  if (!has(L, s) && has(R, s)) {
    [L, R] = [R, L];
    steps.push({ title: `Swap the sides so $${s}$ is on the left`, frames: [line(L, R)], latex: `${T(L)} = ${T(R)}`, explanation: 'Both sides are equal, so they can swap places. It just keeps things tidy.' });
  }
  const total = count(L, s) + count(R, s);
  if (total > 1 || has(R, s)) return collect(req, L, R, steps, start, question, others);

  const ops: Op[] = [];
  let other = R;
  let work = strip(L);
  const did = (title: string, why: string, op: Op, hint: string) => {
    ops.unshift({ ...op, at: steps.length });
    steps.push({ title, frames: [line(work, other, 'new')], latex: `${T(work)} = ${T(other)}`, explanation: why, hint, operation: op.backward });
  };
  for (let guard = 0; guard < 40 && !(work.type === 'var' && work.name === s); guard++) {
    work = strip(work);
    switch (work.type) {
      case 'add': {
        const [keep, move] = has(work.left, s) ? [work.left, work.right] : [work.right, work.left];
        other = sub(other, move);
        work = keep;
        did(`Subtract $${T(move)}$ from both sides`, `$${T(move)}$ is added on, so take it away from both sides to undo it.`, { forward: `+ ${T(move)}`, backward: `- ${T(move)}` }, `What's added to the $${s}$ part?`);
        break;
      }
      case 'sub': {
        if (has(work.left, s)) {
          const move = work.right;
          other = add(other, move);
          work = work.left;
          did(`Add $${T(move)}$ to both sides`, `$${T(move)}$ is taken away, so add it to both sides to undo it.`, { forward: `- ${T(move)}`, backward: `+ ${T(move)}` }, 'What is subtracted?');
        } else {
          // a − X = O  ⇒  X = a − O
          const a = work.left;
          const was = other;
          other = sub(a, other);
          work = work.right;
          did(`Add $${T(work)}$ to both sides, then take away $${T(was)}$`, `The $${s}$ part is being subtracted. Add it to both sides so it's positive, then move everything else across: $${T(work)} = ${T(other)}$.`, { forward: `${T(a)} - \\square`, backward: `${T(a)} - \\square` }, `Make the $${s}$ part positive first.`);
        }
        break;
      }
      case 'neg':
        other = neg(other);
        work = work.arg;
        did('Multiply both sides by $-1$', 'Change the sign on both sides.', { forward: '\\times (-1)', backward: '\\times (-1)' }, 'Get rid of the minus sign.');
        break;
      case 'mul': {
        // A fraction in front (½bh): multiply by its bottom number first, so nothing is divided by a fraction
        const fs = factors(work);
        const fi = fs.findIndex((f) => !has(f, s) && ((f.type === 'num' && f.value.d > 1n) || (f.type === 'div' && f.left.type === 'num' && f.right.type === 'num')));
        if (fi >= 0) {
          const f = fs[fi];
          const value = f.type === 'num' ? f.value : (f as { left: { value: Fraction } }).left.value.div((f as { right: { value: Fraction } }).right.value);
          other = mulAll(num(Fraction.of(value.d)), other, pi);
          const rest = fs.filter((_, i) => i !== fi);
          if (!value.n.toString().match(/^1$/)) rest.unshift(num(Fraction.of(value.n)));
          work = rest.reduce((acc, x) => ({ type: 'mul', left: acc, right: x, implicit: true }) as Node);
          did(`Multiply both sides by $${value.d}$`, `That clears the fraction $${value.toLatex()}$ in front.`, { forward: `\times ${value.toLatex()}`, backward: `\times ${value.d}` }, 'Get rid of the fraction first.');
          break;
        }
        const [keep, move] = has(work.left, s) ? [work.left, work.right] : [work.right, work.left];
        other = div(other, move, pi);
        work = keep;
        did(`Divide both sides by $${T(move)}$`, `The $${s}$ part is multiplied by $${T(move)}$, so divide both sides by it.`, { forward: `\\times ${T(move)}`, backward: `\\div ${T(move)}` }, 'What is it multiplied by?');
        break;
      }
      case 'div': {
        if (has(work.left, s)) {
          const move = work.right;
          other = mulAll(other, move, pi);
          work = work.left;
          did(`Multiply both sides by $${T(move)}$`, `The $${s}$ part is divided by $${T(move)}$, so multiply both sides by it.`, { forward: `\\div ${T(move)}`, backward: `\\times ${T(move)}` }, 'What is it divided by?');
        } else {
          // a / X = O  ⇒  X = a / O
          const a = work.left;
          const was = other;
          other = div(a, other, pi);
          work = work.right;
          did(`Multiply both sides by $${T(work)}$, then divide by $${T(was)}$`, `The $${s}$ part is on the bottom of a fraction. Multiply it up to get it off the bottom, then divide to leave it on its own: $${T(work)} = ${T(other)}$.`, { forward: `${T(a)} \\div \\square`, backward: `${T(a)} \\div \\square` }, 'Get it off the bottom of the fraction.');
        }
        break;
      }
      case 'pow': {
        if (has(work.exp, s)) throw new RearrangeError(`${s} is in a power: that needs logarithms, which aren't on the high school course.`);
        const k = rootOf(work.exp);
        const e = strip(work.exp);
        if (k) {
          other = pow(other, num(k));
          work = work.base;
          did(k === 2 ? 'Square both sides' : `Raise both sides to the power ${k}`, k === 2 ? 'Squaring undoes a square root.' : `That undoes the ${k}th root.`, { forward: k === 2 ? '\\sqrt{\\square}' : `\\sqrt[${k}]{\\square}`, backward: `(\\square)^{${k}}` }, 'What undoes a square root?');
        } else if (e.type === 'num' && e.value.isInteger()) {
          const p = Number(e.value.n);
          other = pow(other, { type: 'div', left: num(1), right: num(p) });
          work = work.base;
          did(
            p === 2 ? 'Square root both sides' : `Take the ${p === 3 ? 'cube' : `${p}th`} root of both sides`,
            p === 2 ? `Square rooting undoes squaring. (Strictly it's $\\pm$, but lengths and amounts like this are positive.)` : `That undoes the power of $${p}$.`,
            { forward: `(\\square)^{${p}}`, backward: p === 2 ? '\\sqrt{\\square}' : `\\sqrt[${p}]{\\square}` },
            'What undoes a square?',
          );
        } else throw new RearrangeError('That power is too tricky to undo here.');
        break;
      }
      default:
        throw new RearrangeError(`I couldn't get ${s} on its own.`);
    }
  }
  const answer = `${s} = ${T(other)}`;
  steps.push({ title: 'Answer', latex: answer, frames: [[{ id: 'L', tex: s }, { id: 'eq', tex: '=' }, { id: 'R', tex: T(other) }]], explanation: `$${s}$ is now on its own: it's the subject.`, tone: 'result' });
  return { subject: s, question, start, steps, answer, result: other, others, pi, ops, method: 'undo', outside: T(strip(R)) };
}

/** The subject appears more than once (or on both sides): clear fractions, expand, collect, factorise, divide. */
function collect(req: RearrangeRequest, L: Node, R: Node, steps: Step[], start: Line, question: string, others: string[]): RearrangeSolution {
  const { subject: s, pi } = req;
  const T = (n: Node) => tex(n, pi);
  const M = (ts: MTerm[]) => (ts.length ? T(mtermsToNode(ts)) : '0');
  // Clear any fraction with the subject on the bottom (or any fraction at all, to keep the terms whole)
  for (let guard = 0; guard < 6; guard++) {
    const d = findDenominator(L) ?? findDenominator(R);
    if (!d) break;
    L = mulBy(L, d, pi);
    R = mulBy(R, d, pi);
    steps.push({ title: `Multiply both sides by $${T(d)}$`, latex: `${T(L)} = ${T(R)}`, explanation: 'Get rid of the fraction first, so everything is on one line.', hint: 'Clear the fraction.', tone: 'key' });
  }
  let lt: MTerm[];
  let rt: MTerm[];
  try {
    lt = collectTerms(multiTerms(L));
    rt = collectTerms(multiTerms(R));
  } catch (e) {
    if (e instanceof NonLinearError) throw new RearrangeError(`I can't untangle ${s} from that one.`);
    throw e;
  }
  const lead = (ts: MTerm[]) => (ts[0]?.coef.isNegative() && ts.some((t) => !t.coef.isNegative()) ? [...ts.filter((t) => !t.coef.isNegative()), ...ts.filter((t) => t.coef.isNegative())] : ts);
  if (`${M(lt)} = ${M(rt)}` !== `${T(L)} = ${T(R)}`) steps.push({ title: 'Multiply out any parentheses', latex: `${M(lt)} = ${M(rt)}`, explanation: `$${s}$ appears more than once, so get all the $${s}$ terms where you can see them.`, hint: 'Expand the parentheses.' });
  const isS = (t: MTerm) => (t.mono[s] ?? 0) > 0;
  if ([...lt, ...rt].some((t) => (t.mono[s] ?? 0) > 1)) throw new RearrangeError(`${s} ends up squared as well as on its own: that's a quadratic, so it can't be made the subject this way.`);
  let sTerms = collectTerms([...lt.filter(isS), ...rt.filter(isS).map((t) => ({ ...t, coef: t.coef.neg() }))]);
  let rest = collectTerms([...rt.filter((t) => !isS(t)), ...lt.filter((t) => !isS(t)).map((t) => ({ ...t, coef: t.coef.neg() }))]);
  // Collect them on whichever side keeps them positive
  if (sTerms.length && sTerms.every((t) => t.coef.isNegative())) {
    sTerms = sTerms.map((t) => ({ ...t, coef: t.coef.neg() }));
    rest = rest.map((t) => ({ ...t, coef: t.coef.neg() }));
  }
  steps.push({
    title: `Get the $${s}$ terms on one side, everything else on the other`,
    latex: `${M(lead(sTerms))} = ${M(lead(rest))}`,
    explanation: `Move terms across by doing the opposite: add or subtract the same thing on both sides. Put the $${s}$ terms on whichever side keeps them positive.`,
    hint: `Collect the ${s} terms on the left.`,
    tone: 'key',
  });
  if (!sTerms.length) throw new RearrangeError(`The ${s} terms cancel out, so ${s} can't be made the subject.`);
  let bracket = collectTerms(sTerms.map((t) => ({ coef: t.coef, mono: Object.fromEntries(Object.entries(t.mono).filter(([k]) => k !== s)) })));
  // A minus on every term of the top: flip the signs top and bottom, (−2y − 1)/(1 − y) = (2y + 1)/(y − 1)
  const flip = rest.length > 0 && rest.every((t) => t.coef.isNegative()) && bracket.length > 1;
  if (flip) {
    rest = rest.map((t) => ({ ...t, coef: t.coef.neg() }));
  }
  const shownBracket = lead(bracket);
  const bracketNode = mtermsToNode(shownBracket);
  const factored = bracket.length > 1 ? `${s}\\left(${T(bracketNode)}\\right)` : `${T(bracketNode)}${s}`.replace(/^1(?=[a-zA-Z])/, '');
  if (bracket.length > 1) steps.push({ title: `Factor: take $${s}$ out`, latex: `${factored} = ${M(flip ? rest.map((t) => ({ ...t, coef: t.coef.neg() })) : lead(rest))}`, explanation: `Every term on the left has an $${s}$, so it can come outside parentheses.`, hint: `Take ${s} out as a common factor.`, tone: 'key' });
  if (flip) bracket = bracket.map((t) => ({ ...t, coef: t.coef.neg() }));
  const result = rest.length ? div(mtermsToNode(lead(rest)), mtermsToNode(lead(bracket)), pi) : num(0);
  const answer = `${s} = ${T(result)}`;
  const one = bracket.length === 1 && bracket[0].coef.eq(1) && !Object.keys(bracket[0].mono).length;
  if (!one) steps.push({ title: `Divide both sides by $${bracket.length > 1 ? `(${T(bracketNode)})` : T(bracketNode)}$`, latex: answer, frames: [[{ id: 'L', tex: s }, { id: 'eq', tex: '=' }, { id: 'R', tex: T(result), tone: 'new' }]], explanation: flip ? 'That leaves the subject on its own. Every term on top was negative, so multiply the top and bottom by $-1$ to tidy it: the fraction is still the same.' : 'That leaves the subject on its own.', hint: 'Divide by the parentheses.' });
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  return { subject: s, question, start, steps, answer, result, others, pi, ops: [], method: 'collect', outside: '' };
}
function findDenominator(n: Node): Node | null {
  n = strip(n);
  if (n.type === 'div') return n.right;
  if (n.type === 'add' || n.type === 'sub' || n.type === 'mul') return findDenominator(n.left) ?? findDenominator(n.right);
  if (n.type === 'neg') return findDenominator(n.arg);
  return null;
}
/** Multiply every part of n by d, cancelling d wherever it is the bottom of a fraction. */
function mulBy(n: Node, d: Node, pi: string | null): Node {
  n = strip(n);
  const same = (a: Node, b: Node) => tex(strip(a), null) === tex(strip(b), null);
  if (n.type === 'div' && same(n.right, d)) return n.left;
  if (n.type === 'add' || n.type === 'sub') return { ...n, left: mulBy(n.left, d, pi), right: mulBy(n.right, d, pi) };
  if (n.type === 'neg') return neg(mulBy(n.arg, d, pi));
  return mulAll(n, d.type === 'add' || d.type === 'sub' ? ({ type: 'group', inner: d } as Node) : d, pi);
}

// ─── Checking ───────────────────────────────────────────────────────────────

function evalNum(n: Node, env: Record<string, number>): number {
  switch (n.type) {
    case 'num':
      return n.value.toNumber();
    case 'var':
      if (!(n.name in env)) throw new Error('unknown');
      return env[n.name];
    case 'group':
      return evalNum(n.inner, env);
    case 'neg':
      return -evalNum(n.arg, env);
    case 'add':
      return evalNum(n.left, env) + evalNum(n.right, env);
    case 'sub':
      return evalNum(n.left, env) - evalNum(n.right, env);
    case 'mul':
      return evalNum(n.left, env) * evalNum(n.right, env);
    case 'div':
      return evalNum(n.left, env) / evalNum(n.right, env);
    case 'pow':
      return evalNum(n.base, env) ** evalNum(n.exp, env);
  }
}

export function checkRearrange(input: string, sol: RearrangeSolution): CheckResult {
  let text = input.trim();
  if (!text) return { status: 'invalid', message: 'Type your formula first.' };
  const lhs = new RegExp(`^\\s*${sol.subject}\\s*=`);
  const wrote = lhs.test(text);
  text = text.replace(lhs, '');
  if (text.includes('=')) return { status: 'invalid', message: `Start with "${sol.subject} =".` };
  const pi = sol.pi ?? freeLetter(text);
  let node: Node;
  try {
    node = parseExpression(fixRoots(text.replace(/[−–]/g, '-').replace(/sqrt\s*/gi, '√').replace(/\bpi\b|π/g, pi).replace(/√\s*\(/g, '(1/2)√(').replace(/√\s*([a-zA-Z0-9]+)/g, '($1)^(1/2)')));
  } catch {
    return { status: 'invalid', message: 'Write it like r = √(V/(πh)). √ is in the symbols drawer.' };
  }
  if (has(node, sol.subject)) return { status: 'incorrect', message: `${sol.subject} should only be on the left.` };
  // Compare the two at a few made-up values of the other letters
  const trials = [
    [2, 3, 5, 7, 11, 13],
    [3, 7, 2, 5, 4, 9],
    [10, 4, 6, 3, 8, 2],
  ];
  try {
    const same = trials.every((vals) => {
      const env: Record<string, number> = { [pi]: Math.PI };
      sol.others.forEach((v, i) => (env[v] = vals[i % vals.length] + i * 0.37));
      const a = evalNum(node, env);
      const b = evalNum(sol.result, env);
      return Number.isFinite(a) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
    });
    if (!same) return { status: 'incorrect', message: 'Not quite. Undo each operation in reverse order, doing the same to both sides.' };
  } catch {
    return { status: 'invalid', message: 'That uses a letter that isn’t in the formula.' };
  }
  return wrote ? { status: 'correct', message: 'Correct!' } : { status: 'correct', message: `Correct! (Write it as ${sol.subject} = … in an exam.)` };
}
