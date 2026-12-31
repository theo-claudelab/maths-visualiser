import { Fraction } from '@/core/math/fraction';
import type { CheckResult, Step } from '@/core/steps/types';
import type { Worked } from '@/core/worked';
import { nearly, pickFrom, right, threeFigures, unclear, wrong } from '@/core/worked';
import { agrees } from '@/topics/calculus/logic/calculus';
import { EULER, ONE, TWO, ZERO, add, div, fn, has, is, isNum, mul, neat, neg, num, poly, pow, same, split, sqrt, sub, tex, v, value } from '@/topics/calculus/logic/expr';
import type { E } from '@/topics/calculus/logic/expr';
import { parse, rawTex, toE, variable } from '@/topics/calculus/logic/read';
import type { R } from '@/topics/calculus/logic/read';

export class LogsError extends Error {}
export type Kind = 'evaluate' | 'exponential' | 'logarithmic' | 'expand' | 'condense';
export interface LogsProblem extends Worked {
  kind: Kind;
  /** The base and the power, for the picture. */
  picture: { base: number; baseTex: string; x: number; y: number; xTex: string; yTex: string; log: boolean } | null;
}

const LOG = /(?<![a-z])(?:log|ln\b)|\be ?\^|\d\s*\^\s*(?:[({]|-?\d*\s*[a-z])/i;
/** "log2 8", "log base 3 of 81" and "log₅ x", all as log_5(…). */
const tidy = (s: string) =>
  s
    .replace(/(?<![a-z])log(?:arithm)?(?: to the)? base (\w+) of ((?:(?!log)[^=+-])+?)(?=\s*(?:[=+-]|$))/gi, 'log_$1 ($2)')
    .replace(/(?<![a-z])log(?:arithm)?(?: to the)? base (\w+) (?:of )?/gi, 'log_$1 ')
    .replace(/(?<![a-z])log(\d+) ?(?=[\w(])/gi, 'log_$1 ')
    .replace(/(?<![a-z])log (\d+) (?=\d)/gi, 'log_$1 ')
    .replace(/(?<![a-z])log_\((\w+)\)/gi, 'log_$1 ')
    .replace(/(?<![a-z])log of /gi, 'log ');
const final = (latex: string, explanation?: string): Step => ({ title: 'Answer', latex, explanation, tone: 'result' });
const approx = (e: E) => (isNum(e) && e.v.isTerminating() ? '' : ` \\approx ${threeFigures(value(e, '', 0)).value}`);

export function readLogs(input: string): LogsProblem | null {
  const s = input.trim().replace(/[?.]+$/, '').replace(/^(?:please )?(?:(?:what is|what's|find|work out|evaluate|calculate|solve)(?: for [a-z]:?)? )(?:the )?/i, '');
  if (!LOG.test(s)) return null;
  const word = /^(expand|condense|combine|simplify|write as (?:a single|one) log(?:arithm)?:?) (.+)$/i.exec(s);
  const text = tidy(word ? word[2] : s);
  if (/[<>≤≥]/.test(text) || /[a-z]{3,}/i.test(text.replace(/log|ln|exp|sqrt/gi, ' '))) return null;
  const sides = text.split('=');
  // y = 2^x is a graph
  if (sides.some((k) => /^\s*(?:y|[a-z]\([a-z]\))\s*$/i.test(k))) return null;
  if (sides.length === 2 && !word) {
    const [l, r] = sides.map((k) => parse(k));
    if (!l || !r) {
      if (sides[1].trim() === '' && l && has(toE(l), variable(toE(l)))) throw new LogsError('Equals what?');
      return null;
    }
    const x = variable(sub(toE(l), toE(r)));
    if (![l, r].some((k) => has(toE(k), x))) return null;
    if (![l, r].some((k) => inLog(k, x) || inPower(k, x))) return null;
    return [l, r].some((k) => inLog(k, x)) ? logEquation(l, r, x) : exponential(l, r, x);
  }
  if (sides.length > 1) return null;
  const r = parse(text);
  if (!r) return null;
  if (word) {
    const terms = logTerms(r);
    if (!terms) return null;
    return /^expand$/i.test(word[1]) ? expand(r, terms) : terms.length > 1 || !terms[0]?.n.eq(1) ? condense(r, terms) : /^simplify$/i.test(word[1]) ? null : condense(r, terms);
  }
  // Only a log with a base of its own; the calculator does log 1000
  if (r.r === 'log' && !r.plain && isNum(toE(r.base)) && isNum(toE(r.a))) return evaluate(r);
  return null;
}
const inLog = (r: R, x: string): boolean => (r.r === 'leaf' ? false : r.r === 'log' || (r.r === 'f' && r.f === 'ln') ? has(toE(r.a), x) : r.r === '+' || r.r === '*' ? r.a.some((k) => inLog(k, x)) : r.r === '/' || r.r === '^' ? inLog(r.r === '/' ? r.a : r.b, x) || inLog(r.r === '/' ? r.b : r.p, x) : inLog(r.a, x));
const inPower = (r: R, x: string): boolean => (r.r === '^' ? has(toE(r.p), x) : r.r === '+' || r.r === '*' ? r.a.some((k) => inPower(k, x)) : r.r === '/' ? inPower(r.a, x) || inPower(r.b, x) : r.r === 'neg' ? inPower(r.a, x) : false);

/** log_b(a) as an exact fraction, when it is one: log₄ 8 = 3/2. */
export function exactLog(b: Fraction, a: Fraction): Fraction | null {
  if (b.lte(0) || b.eq(1) || a.lte(0)) return null;
  const guess = Math.log(a.toNumber()) / Math.log(b.toNumber());
  for (let q = 1; q <= 6; q++) {
    const p = Math.round(guess * q);
    if (Math.abs(guess * q - p) < 1e-9 && Math.abs(p) <= 60 && b.pow(p).eq(a.pow(q))) return Fraction.of(p, q);
  }
  return null;
}
const p = (b: E | string, k: E) => `${typeof b === 'string' ? b : isNum(b) && (!b.v.isInteger() || b.v.isNegative()) ? `\\left(${tex(b)}\\right)` : tex(b)}^{${tex(k)}}`;

function evaluate(r: Extract<R, { r: 'log' }>): LogsProblem {
  const [b, a] = [toE(r.base), toE(r.a)];
  if (!isNum(b) || !isNum(a)) throw new LogsError("I can't read that log.");
  if (b.v.lte(0) || b.v.eq(1)) throw new LogsError('The base has to be more than 0, and not 1.');
  if (a.v.lte(0)) throw new LogsError('You can only take the log of a number above 0.');
  const exact = exactLog(b.v, a.v);
  const raw = rawTex(r);
  const [bn, an] = [b.v.toNumber(), a.v.toNumber()];
  const steps: Step[] = [{ title: 'Turn it into a power', latex: `${tex(b)}^{\\,?} = ${tex(a)}`, explanation: `A log asks a question: $${tex(b)}$ to what power gives $${tex(a)}$?`, hint: 'What is a log asking for?', tone: 'key' }];
  let answer: E;
  if (exact) {
    answer = num(exact);
    steps.push(exact.isInteger()
      ? { title: `Write $${tex(a)}$ as a power of $${tex(b)}$`, latex: `${p(b, answer)} = ${tex(a)}`, explanation: exact.isZero() ? 'Anything to the power 0 is 1.' : exact.isNegative() ? 'One over a power is a negative power.' : exact.gt(1) && exact.lte(6) && b.v.isInteger() ? `$${Array(exact.toNumber()).fill(tex(b)).join(' \\times ')} = ${tex(a)}$.` : undefined, hint: `Keep multiplying by $${tex(b)}$. How many does it take?` }
      : (() => { const root = rootOf(b.v, a.v)!; return { title: 'Write both as powers of the same number', latex: `${tex(b)} = ${p(num(root), num(exactLog(root, b.v)!))}, \\qquad ${tex(a)} = ${p(num(root), num(exactLog(root, a.v)!))}`, explanation: `So the power is $${tex(num(exactLog(root, a.v)!))} \\div ${tex(num(exactLog(root, b.v)!))}$.`, hint: 'Is there a smaller number they are both powers of?' }; })());
  } else {
    answer = div(fn('ln', a), fn('ln', b));
    steps.push({ title: 'Change the base', latex: `${raw} = \\frac{\\log ${tex(a)}}{\\log ${tex(b)}}`, explanation: `It isn't a whole power, so use the change of base rule. Any base works, so use the one on your calculator.`, hint: 'How can you do this with the plain log button?', tone: 'key' });
  }
  const dp = threeFigures(value(answer, '', 0)).value;
  steps.push(final(exact ? `${raw} = ${tex(answer)}` : `${raw} = \\frac{\\log ${tex(a)}}{\\log ${tex(b)}} \\approx ${dp}`));
  return { kind: 'evaluate', steps, start: [{ id: 'l', tex: raw }], like: '3', check: (s) => checkValues(s, [answer], 'x'), picture: { base: bn, baseTex: tex(b), x: an, y: value(answer, '', 0), xTex: tex(a), yTex: exact ? tex(answer) : String(dp), log: true } };
}
/** The number both are powers of: 2 for 4 and 8. */
function rootOf(a: Fraction, b: Fraction): Fraction | null {
  const whole = [a, b].map((k) => (k.n === 1n ? k.inv() : k));
  if (whole.some((k) => !k.isInteger())) return null;
  for (let r = 2n; r <= 1000n && r <= whole[0].n; r++) {
    const base = Fraction.of(r);
    if (exactLog(base, whole[0])?.isInteger() && exactLog(base, whole[1])?.isInteger()) return base;
  }
  return null;
}

/** Every x with c[2]x² + c[1]x + c[0] = 0. */
function roots(c: E[]): E[] {
  if (c.length === 2) return [neat(div(neg(c[0]), c[1]), '')];
  const [k, b, a] = c;
  const d = neat(sub(mul(b, b), mul(num(4), a, k)), '');
  const at = value(d, '', 0);
  if (at < -1e-12) return [];
  const root = sqrt(d);
  const both = [1, -1].map((s) => neat(div(add(neg(b), mul(num(s), root)), mul(TWO, a)), ''));
  return same(both[0], both[1]) ? [both[0]] : both;
}
const list = (x: string, all: E[]) => all.map((k) => `${x} = ${tex(k)}`).join(' \\text{ or } ');
/** Steps to finish off "this expression = that number" once the x is out of the power or the log. */
function solve(lhs: E, rhs: E, x: string): { steps: Step[]; found: E[] } {
  const q = poly(sub(lhs, rhs), x);
  let c: E[] | null = q ? q.map(num) : null;
  if (!c) {
    const [l, r] = [poly(lhs, x), has(rhs, x) ? null : rhs];
    if (l && r) c = l.map((k, i) => (i ? num(k) : sub(num(k), r)));
  }
  if (!c || c.length > 3) throw new LogsError("I can't solve that one yet.");
  if (c.length < 2) return { steps: [], found: [] };
  const found = roots(c);
  const line = `${tex(lhs)} = ${tex(rhs)}`;
  if (c.length === 2) return { found, steps: lhs.t === 'v' && !has(rhs, x) ? [] : [{ title: `Solve for $${x}$`, latex: `${line} \\;\\Rightarrow\\; ${list(x, found)}`, explanation: 'It is an ordinary equation now.', hint: `Get $${x}$ on its own.` }] };
  const all = c.every(isNum);
  return { found, steps: [{ title: 'Solve the quadratic', latex: `${tex(neat(sub(lhs, rhs), x))} = 0`, explanation: found.length === 0 ? 'It has no solutions: the number under the square root is negative.' : `${all && found.every(isNum) ? 'Factor it, or use the quadratic formula' : 'Use the quadratic formula'}: $${list(x, found)}$.`, hint: 'Get everything on one side, then factor or use the formula.' }] };
}

interface Term { n: Fraction; b: E; p: E }
/** Splits a side into plain numbers and things like 3 × 2^(x + 1). */
function powers(e: E, x: string): { terms: Term[]; rest: E } | null {
  const terms: Term[] = [];
  let rest: E = ZERO;
  for (const k of e.t === '+' ? e.a : [e]) {
    if (!has(k, x)) { rest = add(rest, k); continue; }
    const [n, b] = split(k);
    if (b.t === '^' && !has(b.b, x) && poly(b.p, x)) terms.push({ n, b: b.b, p: b.p });
    else return null;
  }
  return { terms, rest };
}
const show = (t: Term) => (t.n.eq(1) ? p(t.b, t.p) : t.n.eq(-1) ? `-${p(t.b, t.p)}` : `${t.n.toLatex()} \\times ${p(t.b, t.p)}`);

function exponential(l: R, r: R, x: string): LogsProblem | null {
  const [L, Q] = [powers(toE(l), x), powers(toE(r), x)];
  if (!L || !Q) throw new LogsError("I can't solve that one yet.");
  const start = [{ id: 'l', tex: rawTex(l) }, { id: 'e', tex: ' = ' }, { id: 'r', tex: rawTex(r) }];
  const steps: Step[] = [];
  const done = (found: E[], picture: LogsProblem['picture'] = null, none?: string): LogsProblem => {
    steps.push(final(found.length ? found.map((k) => `${x} = ${tex(k)}${approx(k)}`).join(' \\text{ or } ') : '\\text{No solutions}', none));
    return { kind: 'exponential', steps, start, like: '5 or 2.32', check: (s) => checkValues(s, found, x), picture };
  };
  const all = [...L.terms, ...Q.terms.map((t) => ({ ...t, n: t.n.neg() }))];
  const constant = sub(L.rest, Q.rest);

  if (all.length === 1) {
    const t = all[0];
    const right1 = neg(constant);
    const k = div(right1, num(t.n));
    if (!is(L.rest, 0) || !is(Q.rest, 0) ? !is(Q.terms.length ? Q.rest : L.rest, 0) : false) steps.push({ title: 'Get the power on its own side', latex: `${show(t)} = ${tex(right1)}`, explanation: 'Move the plain number across first.', hint: 'What can you move away from the power?' });
    if (!t.n.eq(1)) steps.push({ title: `Divide by $${t.n.toLatex()}$`, latex: `${p(t.b, t.p)} = ${tex(k)}`, explanation: `The $${t.n.toLatex()}$ isn't part of the power, so it has to go first.`, hint: 'What is still multiplying the power?' });
    const at = value(k, '', 0);
    if (at <= 0) {
      steps.push({ title: 'Look at the sign', latex: `${p(t.b, t.p)} > 0`, explanation: `A power of $${tex(t.b)}$ is always positive, so it can never be $${tex(k)}$.`, hint: 'Can a power of a positive number be 0 or less?', tone: 'warning' });
      return done([]);
    }
    const log = isNum(t.b) && isNum(k) ? exactLog(t.b.v, k.v) : same(t.b, EULER) && k.t === '^' && same(k.b, EULER) && isNum(k.p) ? k.p.v : is(k, 1) ? Fraction.ZERO : null;
    let power: E;
    if (log) {
      power = num(log);
      steps.push({ title: `Write $${tex(k)}$ as a power of $${tex(t.b)}$`, latex: `${p(t.b, t.p)} = ${p(t.b, power)}`, explanation: 'Now both sides have the same base.', hint: `Is $${tex(k)}$ a power of $${tex(t.b)}$?`, tone: 'key' });
      steps.push({ title: 'The powers must be equal', latex: `${tex(t.p)} = ${tex(power)}`, explanation: 'Same base, same value, so the same power.', hint: 'If the bases match, what else has to?' });
    } else {
      power = div(fn('ln', k), fn('ln', t.b));
      const natural = same(t.b, EULER);
      steps.push({ title: natural ? 'Take the natural log of both sides' : 'Take logs of both sides', latex: natural ? `${tex(t.p)} = ${tex(fn('ln', k))}` : `${tex(t.p)} = \\frac{\\ln ${argTex(k)}}{\\ln ${tex(t.b)}}`, explanation: natural ? '$\\ln$ undoes $e$, so it brings the power down.' : `$${tex(k)}$ isn't a neat power of $${tex(t.b)}$. Taking logs brings the power down in front: $\\ln(a^b) = b \\ln a$. Then divide.`, hint: 'What brings a power down in front?', tone: 'key' });
    }
    const s = solve(t.p, power, x);
    steps.push(...s.steps);
    const [bn, y] = [value(t.b, '', 0), value(power, '', 0)];
    return done(s.found, { base: bn, baseTex: tex(t.b), x: y, y: at, xTex: log ? tex(power) : String(threeFigures(y).value), yTex: tex(k), log: false });
  }
  if (all.length === 2 && is(constant, 0) && all[0].n.neg().eq(all[1].n)) {
    const [a, b] = all;
    if (L.terms.length !== 1) steps.push({ title: 'Put one on each side', latex: `${show({ ...a, n: Fraction.ONE })} = ${show({ ...b, n: Fraction.ONE })}`, explanation: 'Move one of them across.', hint: 'Can you get one power on each side?' });
    const root = same(a.b, b.b) ? a.b : isNum(a.b) && isNum(b.b) ? (() => { const k = rootOf(a.b.v, b.b.v); return k && num(k); })() : null;
    if (root) {
      const up = (t: Term) => (same(t.b, root) ? ONE : num(exactLog((root as { v: Fraction }).v, (t.b as { v: Fraction }).v)!));
      const [m, n] = [neat(mul(up(a), a.p), x), neat(mul(up(b), b.p), x)];
      if (!same(a.b, b.b)) steps.push({ title: `Write both as powers of $${tex(root)}$`, latex: `${p(root, m)} = ${p(root, n)}`, explanation: [a, b].filter((t) => !same(t.b, root)).map((t) => `$${tex(t.b)} = ${p(root, up(t))}$`).join(' and ') + ', and a power of a power multiplies.', hint: 'What number are both bases powers of?', tone: 'key' });
      steps.push({ title: 'The powers must be equal', latex: `${tex(m)} = ${tex(n)}`, explanation: 'Same base, same value, so the same power.', hint: 'If the bases match, what else has to?' });
      const s = solve(m, n, x);
      steps.push(...s.steps);
      return done(s.found);
    }
    const [pa, pb] = [poly(a.p, x)!, poly(b.p, x)!];
    if (pa.length > 2 || pb.length > 2) throw new LogsError("I can't solve that one yet.");
    const [la, lb] = [fn('ln', a.b), fn('ln', b.b)];
    const at = (q: Fraction[], i: number) => num(q[i] ?? Fraction.ZERO);
    const [topE, bottomE] = [sub(mul(at(pb, 0), lb), mul(at(pa, 0), la)), sub(mul(at(pa, 1), la), mul(at(pb, 1), lb))];
    const found = div(topE, bottomE);
    steps.push({ title: 'Take logs of both sides', latex: `${wrap(a.p)} \\ln ${tex(a.b)} = ${wrap(b.p)} \\ln ${tex(b.b)}`, explanation: "The bases don't share a root, so take logs. That brings the powers down in front.", hint: 'What brings a power down in front?', tone: 'key' });
    steps.push({ title: `Collect the $${x}$ terms`, latex: `${x}\\left(${tex(bottomE)}\\right) = ${tex(topE)}`, explanation: `$\\ln ${tex(a.b)}$ and $\\ln ${tex(b.b)}$ are just numbers, so it's an ordinary equation.`, hint: `Get everything with an $${x}$ on one side.` });
    return done([found]);
  }
  // e^(2x) − 5e^x + 6 = 0: a quadratic in e^x
  const lead = all.map((t) => ({ t, q: poly(t.p, x)! }));
  if (lead.every(({ t, q }) => q.length === 2 && same(t.b, all[0].b)) && !has(constant, x)) {
    const small = lead.map(({ q }) => q[1]).reduce((a, b) => (b.abs().lt(a.abs()) ? b : a));
    const c: E[] = [constant, ZERO, ZERO];
    const good = lead.every(({ t, q }) => { const k = q[1].div(small); if (!k.isInteger() || k.lt(1) || k.gt(2)) return false; c[k.toNumber()] = add(c[k.toNumber()], mul(num(t.n), pow(t.b, num(q[0])))); return true; });
    if (good && !is(c[2], 0)) {
      const [b, U] = [all[0].b, v('u')];
      const inner = mul(num(small), v(x));
      steps.push({ title: `Let $u = ${p(b, inner)}$`, latex: `${tex(add(mul(c[2], pow(U, TWO)), mul(c[1], U), c[0]))} = 0`, explanation: `$${p(b, mul(TWO, inner))}$ is $\\left(${p(b, inner)}\\right)^2$, so this is a quadratic in disguise.`, hint: 'Is one power the square of the other?', tone: 'key' });
      const us = roots(c);
      steps.push({ title: 'Solve the quadratic', latex: us.length ? list('u', us) : '\\text{No solutions}', explanation: 'Factor it, or use the quadratic formula.', hint: 'Two numbers that multiply and add to the right things?' });
      const ok = us.filter((u) => value(u, '', 0) > 0);
      if (ok.length < us.length) steps.push({ title: 'Throw out what cannot work', latex: `${p(b, inner)} > 0`, explanation: 'A power is always positive, so $u$ has to be too.', hint: 'Can $u$ be negative or 0?', tone: 'warning' });
      const found = ok.map((u) => div(isNum(b) && isNum(u) && exactLog(b.v, u.v) ? num(exactLog(b.v, u.v)!) : div(fn('ln', u), fn('ln', b)), num(small)));
      if (found.length) steps.push({ title: `Go back to $${x}$`, latex: ok.map((u) => `${p(b, inner)} = ${tex(u)}`).join(' \\text{ or } '), explanation: same(b, EULER) ? 'Take $\\ln$ of both sides.' : 'Take logs of both sides.', hint: 'What was $u$?' });
      return done(found);
    }
  }
  throw new LogsError("I can't solve that one yet.");
}
const wrap = (e: E) => (e.t === '+' ? `\\left(${tex(e)}\\right)` : isNum(e) && e.v.eq(1) ? '' : tex(e));
const argTex = (e: E) => (e.t === '+' || (isNum(e) && !e.v.isInteger()) ? `\\left(${tex(e)}\\right)` : tex(e));

interface LogTerm { n: Fraction; base: E; a: E; plain: boolean; ln: boolean }
/** Every term as a number times a log; null if there's anything else. */
function logTerms(r: R): LogTerm[] | null {
  if (r.r === 'log') return [{ n: Fraction.ONE, base: toE(r.base), a: toE(r.a), plain: !!r.plain, ln: false }];
  if (r.r === 'f' && r.f === 'ln') return [{ n: Fraction.ONE, base: EULER, a: toE(r.a), plain: false, ln: true }];
  if (r.r === 'neg') return logTerms(r.a)?.map((t) => ({ ...t, n: t.n.neg() })) ?? null;
  if (r.r === '+') { const all = r.a.map(logTerms); return all.some((k) => !k) ? null : all.flatMap((k) => k!); }
  if (r.r === '*' || r.r === '/') {
    const parts = r.r === '/' ? [r.a] : r.a;
    const logs = parts.filter((k) => logTerms(k));
    const others = parts.filter((k) => !logTerms(k)).map(toE);
    const under = r.r === '/' ? toE(r.b) : ONE;
    if (logs.length !== 1 || !others.every(isNum) || !isNum(under)) return null;
    const by = others.reduce((s, k) => s.mul((k as { v: Fraction }).v), Fraction.ONE).div(under.v);
    return logTerms(logs[0])!.map((t) => ({ ...t, n: t.n.mul(by) }));
  }
  return null;
}
const logTex = (t: LogTerm, inside: string, bracket: boolean) => `${t.ln ? '\\ln' : t.plain ? '\\log' : `\\log_{${tex(t.base)}}`}${bracket ? `\\left(${inside}\\right)` : ` ${inside}`}`;
const oneLog = (t: LogTerm) => `${t.n.eq(1) ? '' : t.n.eq(-1) ? '-' : t.n.toLatex()}${logTex(t, tex(t.a), !(t.a.t === 'v' || (isNum(t.a) && t.a.v.isInteger())))}`;
const joinTerms = (ts: LogTerm[]) => ts.map((t, i) => { const s = oneLog(t); return !i ? s : s.startsWith('-') ? ` - ${s.slice(1)}` : ` + ${s}`; }).join('');

function logEquation(l: R, r: R, x: string): LogsProblem {
  const terms: LogTerm[] = [];
  let constant: E = ZERO; // everything that isn't a log, on the right
  const take = (side: R, s: 1 | -1) => {
    for (const k of side.r === '+' ? side.a : [side]) {
      if (inLog(k, x)) {
        const got = logTerms(k);
        if (!got) throw new LogsError("I can't solve that one yet.");
        terms.push(...got.map((t) => ({ ...t, n: t.n.mul(s) })));
      } else if (has(toE(k), x)) throw new LogsError("That mixes logs with ordinary terms, so there's no neat way to solve it.");
      else constant = add(constant, mul(num(-s), toE(k)));
    }
  };
  take(l, 1);
  take(r, -1);
  const base = terms[0];
  if (terms.some((t) => !same(t.base, base.base))) throw new LogsError("Those logs have different bases. I can't solve that one yet.");
  const start = [{ id: 'l', tex: rawTex(l) }, { id: 'e', tex: ' = ' }, { id: 'r', tex: rawTex(r) }];
  const steps: Step[] = [];
  const two = terms.length === 2 && is(constant, 0) && terms[0].n.eq(1) && terms[1].n.eq(-1);
  let [lhs, rhs]: [E, E] = [ONE, ONE];
  if (two) {
    [lhs, rhs] = [terms[0].a, terms[1].a];
    steps.push({ title: 'The insides must be equal', latex: `${tex(lhs)} = ${tex(rhs)}`, explanation: 'Same log, same value, so the same number inside.', hint: 'If the logs are equal, what else has to be?', tone: 'key' });
  } else {
    let C: E = constant;
    let ts = terms;
    const moved = !is(toE(r), 0) && (inLog(r, x) || (l.r === '+' && l.a.some((k) => !inLog(k, x))));
    if (moved) steps.push({ title: 'Get the logs on one side', latex: `${joinTerms(ts)} = ${tex(C)}`, explanation: 'Logs on the left, plain numbers on the right.', hint: 'Put everything with a log together.' });
    if (ts.length === 1 && !ts[0].n.eq(1)) {
      C = div(C, num(ts[0].n));
      const by = ts[0].n;
      ts = [{ ...ts[0], n: Fraction.ONE }];
      steps.push({ title: `Divide by $${by.toLatex()}$`, latex: `${joinTerms(ts)} = ${tex(C)}`, explanation: 'Get the log on its own.', hint: 'What is multiplying the log?' });
    }
    const inside = mul(...ts.map((t) => pow(t.a, num(t.n))));
    if (ts.length > 1) steps.push({ title: 'Combine the logs', latex: `${logTex(base, tex(inside), true)} = ${tex(C)}`, explanation: `Adding logs multiplies what's inside${ts.some((t) => t.n.isNegative()) ? ', and subtracting them divides' : ''}${ts.some((t) => !t.n.abs().eq(1)) ? '. A number in front becomes a power' : ''}.`, hint: 'How do you turn several logs into one?', tone: 'key' });
    const b = base.base;
    const K = pow(b, C);
    steps.push({ title: 'Undo the log', latex: `${tex(inside)} = ${isNum(b) || same(b, EULER) ? p(b, C) : tex(K)}${isNum(K) ? ` = ${tex(K)}` : ''}`, explanation: `$${logTex(base, 'a', false)} = c$ means $a = ${p(b, v('c'))}$.${base.plain ? ' With no base written, it is 10.' : base.ln ? ' $\\ln$ is the log with base $e$.' : ''}`, hint: 'Write it as a power instead.', tone: 'key' });
    // Clear anything on the bottom
    const factors = inside.t === '*' ? inside.a : [inside];
    const under = factors.filter((k) => k.t === '^' && isNum(k.p) && k.p.v.isNegative());
    lhs = mul(...factors.filter((k) => !under.includes(k)));
    const bottom = mul(...under.map((k) => pow(k, num(-1))));
    rhs = neat(mul(K, bottom), x);
    if (under.length) steps.push({ title: 'Multiply by the bottom', latex: `${tex(neat(lhs, x))} = ${tex(rhs)}`, explanation: 'Clear the fraction.', hint: `What can you multiply by to clear it?` });
  }
  const s = solve(neat(lhs, x), neat(rhs, x), x);
  steps.push(...s.steps);
  const good = s.found.filter((k) => terms.every((t) => value(t.a, x, value(k, '', 0)) > 1e-12));
  const bad = s.found.filter((k) => !good.includes(k));
  if (s.found.length) steps.push({ title: 'Check each one', latex: s.found.map((k) => `${x} = ${tex(k)}\\ ${bad.includes(k) ? '✗' : '✓'}`).join(' \\qquad '), explanation: bad.length ? `You can't take the log of 0 or a negative number, and $${x} = ${bad.map(tex).join(', ')}$ would need that. So it has to go.` : 'Every log has something positive inside, so it works.', hint: "You can't take the log of a negative number. Does that rule any out?", tone: bad.length ? 'warning' : undefined });
  steps.push(final(good.length ? good.map((k) => `${x} = ${tex(k)}${approx(k)}`).join(' \\text{ or } ') : '\\text{No solutions}'));
  const one = terms.length === 1 && !two ? value(base.a, x, good[0] ? value(good[0], '', 0) : 0) : NaN;
  return { kind: 'logarithmic', steps, start, like: '32 or 20.1', check: (a) => checkValues(a, good, x, bad), picture: Number.isFinite(one) && good.length ? { base: value(base.base, '', 0), baseTex: tex(base.base), x: one, y: Math.log(one) / Math.log(value(base.base, '', 0)), xTex: String(threeFigures(one).value), yTex: String(threeFigures(Math.log(one) / Math.log(value(base.base, '', 0))).value), log: true } : null };
}

function expand(r: R, terms: LogTerm[]): LogsProblem {
  const out: LogTerm[] = [];
  const stages = { times: false, power: false };
  for (const t of terms) {
    const [n, rest] = split(t.a);
    const factors = [...(n.eq(1) ? [] : [...(n.n === 1n ? [] : [num(Fraction.of(n.n))]), ...(n.d === 1n ? [] : [pow(num(Fraction.of(n.d)), num(-1))])]), ...(is(rest, 1) ? [] : rest.t === '*' ? rest.a : [rest])];
    if (factors.length > 1) stages.times = true;
    for (const f of factors) {
      const [b, k] = f.t === '^' && isNum(f.p) ? [f.b, f.p.v] : isNum(f) && f.v.n === 1n && !f.v.eq(1) ? [num(f.v.inv()), Fraction.of(-1)] : [f, Fraction.ONE];
      if (!k.abs().eq(1)) stages.power = true;
      out.push({ ...t, a: b, n: t.n.mul(k) });
    }
  }
  if (!stages.times && !stages.power) throw new LogsError("There's nothing to expand there. Try log(x^2 y).");
  const steps: Step[] = [];
  if (stages.times) steps.push({ title: 'Split up the multiplying and dividing', latex: joinTerms(out.map((t) => ({ ...t, n: t.n.isNegative() ? Fraction.of(-1) : Fraction.ONE, a: pow(t.a, num(t.n.abs())) }))), explanation: '$\\log(ab) = \\log a + \\log b$, and $\\log\\left(\\frac{a}{b}\\right) = \\log a - \\log b$.', hint: 'Multiplying inside becomes adding outside. What about dividing?', tone: 'key' });
  if (stages.power) steps.push({ title: 'Bring the powers down in front', latex: joinTerms(out), explanation: '$\\log(a^n) = n \\log a$. A square root is a power of a half.', hint: 'Where does a power inside a log go?', tone: 'key' });
  steps.push(final(`${rawTex(r)} = ${joinTerms(out)}`));
  const want = toE(r);
  return { kind: 'expand', steps, start: [{ id: 'l', tex: rawTex(r) }], like: '2log(x) + log(y)', picture: null, check: (s) => checkRewrite(s, want, (ts) => ts.every((t) => t.a.t === 'v' || isNum(t.a) || t.a.t === '+'), 'Right so far, but it can be split up more.') };
}
function condense(r: R, terms: LogTerm[]): LogsProblem {
  if (terms.some((t) => !same(t.base, terms[0].base))) throw new LogsError('They need the same base to combine.');
  const steps: Step[] = [];
  const raised = terms.map((t) => ({ ...t, n: t.n.isNegative() ? Fraction.of(-1) : Fraction.ONE, a: pow(t.a, num(t.n.abs())) }));
  if (terms.some((t) => !t.n.abs().eq(1))) steps.push({ title: 'Move the numbers in front up as powers', latex: joinTerms(raised), explanation: '$n \\log a = \\log(a^n)$. Do this before combining.', hint: 'What does a number in front of a log become?', tone: 'key' });
  const inside = mul(...terms.map((t) => pow(t.a, num(t.n))));
  const one = logTex(terms[0], tex(inside), true);
  if (terms.length > 1) steps.push({ title: 'Combine them into one log', latex: one, explanation: 'Adding logs multiplies what is inside; subtracting divides.', hint: 'Adding outside is multiplying inside.', tone: 'key' });
  steps.push(final(`${rawTex(r)} = ${one}`));
  return { kind: 'condense', steps, start: [{ id: 'l', tex: rawTex(r) }], like: 'log(x^2 y)', picture: null, check: (s) => checkRewrite(s, toE(r), (ts) => ts.length === 1 && ts[0].n.eq(1), 'Right so far, but it can be written as just one log.') };
}

const typed = (s: string): R | null => { try { return parse(tidy(s.replace(/^[^=]*=\s*/, '').trim())); } catch { return null; } };
function checkRewrite(s: string, want: E, done: (ts: LogTerm[]) => boolean, more: string): CheckResult {
  if (!s.trim()) return unclear('Type your answer first.');
  const got = typed(s);
  const ts = got && logTerms(got);
  if (!got || !ts) return unclear('Write it with logs, like 2log(x) + log(y).');
  if (!agrees(toE(got), want, 'x', true)) return wrong("Not quite. Multiplying inside is adding outside, and powers come down in front.");
  return done(ts) ? right() : nearly(more);
}
function checkValues(s: string, want: E[], x: string, bad: E[] = []): CheckResult {
  const t = s.trim();
  if (!t) return unclear('Type your answer first.');
  if (/^(?:none|no (?:real )?solutions?|no answer)$/i.test(t)) return want.length ? wrong('There is one. Keep going.') : right();
  const got = t.split(/\s*(?:,|\bor\b|\band\b)\s*/i).filter(Boolean).map(typed);
  if (got.some((k) => !k || has(toE(k), x) || !Number.isFinite(value(toE(k), '', 0)))) return unclear('Write a number, like 5, 2.32 or ln(5)/ln(2).');
  const values = got.map((k) => value(toE(k!), '', 0));
  const near = (a: number, e: E) => { const b = value(e, '', 0); return Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * (isNum(e) && e.v.isTerminating() ? 1e-9 : 0.006)); };
  if (!want.length) return wrong('Check your answer in the question. Does it work?');
  if (values.some((a) => bad.some((b) => near(a, b)))) return nearly("One of those doesn't work: put it back in and look at the logs.");
  const hits = want.filter((w) => values.some((a) => near(a, w)));
  if (hits.length === want.length && values.every((a) => want.some((w) => near(a, w)))) return right();
  if (hits.length) return nearly(hits.length < want.length ? "That's one. There's another." : 'One of those is wrong.');
  return wrong('Not quite. Put it back in the question and see what you get.');
}

export function similarLogs(q: LogsProblem, _input: string, rand: () => number): string {
  const n = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const b = pickFrom([2, 3, 5], rand);
  const top = b === 2 ? 6 : 4;
  if (q.kind === 'evaluate') return rand() < 0.75 ? `log base ${b} of ${b ** n(2, top)}` : `log base ${b} of 1/${b ** n(1, 3)}`;
  if (q.kind === 'expand') return `expand log(${pickFrom(['x^{a} y', 'x^{a} y^{b}', 'x^{a}/y', 'x y^{a}/z', 'x^{a} sqrt(y)'], rand).replace('{a}', String(n(2, 5))).replace('{b}', String(n(2, 5)))})`;
  if (q.kind === 'condense') return `condense ${n(2, 5)}log(x) ${rand() < 0.5 ? '+' : '-'} ${pickFrom(['', '2', '3'], rand)}log(y)`;
  if (q.kind === 'logarithmic') return pickFrom([`log${b}(x) = ${n(2, top)}`, `log${b}(x + ${n(1, 9)}) = ${n(2, 4)}`, `ln(x) = ${n(2, 6)}`, (() => { const a = n(1, 6); return `log${a * (a + 2) === 8 ? 2 : 3}(x) + log${a * (a + 2) === 8 ? 2 : 3}(x + ${a === 1 ? 2 : a === 2 ? 6 : 8}) = ${a === 1 ? 1 : a === 2 ? 3 : 2}`; })()], rand);
  return pickFrom([`${b}^x = ${b ** n(2, top)}`, `${b}^(x + ${n(1, 5)}) = ${b ** n(2, top)}`, `${n(2, 9)}^x = ${n(11, 60)}`, `e^(${n(2, 5)}x) = ${n(3, 40)}`, `${n(2, 6)}(${b}^x) = ${n(30, 90)}`], rand);
}
