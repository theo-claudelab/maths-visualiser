import type { Statement } from '@/core/math/ast';
import { variablesIn } from '@/core/math/ast';
import { push, simplify } from '@/core/algebra/simplify';
import { Workspace } from '@/core/algebra/workspace';
import { Fraction, gcd, lcm } from '@/core/math/fraction';
import { statementToLatex } from '@/core/math/latex';
import { NonLinearError } from '@/core/math/linear';
import { Poly, termTex } from '@/core/math/poly';
import { ParseError, parseStatement } from '@/core/math/parser';
import type { Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';
import { isqrt, rootTex, rootValue, solveQuadratic } from '@/topics/quadratics/logic/solve';

export class PolynomialError extends Error {
  name = 'PolynomialError';
}

/** A real root: exact (whole number, fraction, surd or nth root) or found to 2 d.p. by trial and improvement. */
export interface PRoot {
  value: number;
  tex: string;
  exact: boolean;
}

export interface PolySolution {
  kind: 'equation' | 'factorise';
  variable: string;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  roots: PRoot[];
  /** The polynomial (after rearranging), as numbers by power, for drawing its graph. */
  coefs: number[];
  /** Step from which the roots are marked on the graph. */
  rootsStep: number;
  /** For factorising: the original polynomial, to check answers against. */
  poly: Poly;
  /** For factorising: how many linear factors the full answer has, to tell when an answer isn't fully factorised. */
  linearFactors: number;
}

/** Coefficients by power, lowest first: [−6, 11, −6, 1] is x³ − 6x² + 11x − 6. */
type Coefs = bigint[];

const COMMAND = /^\s*(solve|factorise|factorize|factor|fully\s+factorise)\b\s*:?\s*/i;
const MAX_TRIES = 40;

/** Read the input, or return null if it isn't a polynomial question of degree 3 or more in one letter. */
export function readPolynomial(input: string): { stmt: Statement; v: string; factorise: boolean } | null {
  const m = COMMAND.exec(input);
  const command = m ? m[1].toLowerCase() : null;
  let stmt: Statement;
  try {
    stmt = parseStatement(m ? input.slice(m[0].length) : input);
  } catch (e) {
    if (e instanceof ParseError) return null;
    throw e;
  }
  const vars = new Set<string>();
  stmt.parts.forEach((p) => variablesIn(p, vars));
  if (vars.size !== 1) return null;
  const v = [...vars][0];
  const factorise = stmt.ops.length === 0;
  if (factorise ? !command?.includes('factor') : stmt.ops.length !== 1 || stmt.ops[0] !== '=') return null;
  let degree: number;
  try {
    degree = stmt.parts.reduce((d, p) => Math.max(d, Poly.fromNode(p, v).degree), 0);
    if (!factorise) degree = Poly.fromNode(stmt.parts[0], v).sub(Poly.fromNode(stmt.parts[1], v)).degree;
  } catch (e) {
    if (e instanceof NonLinearError) return null;
    throw e;
  }
  return degree >= 3 ? { stmt, v, factorise } : null;
}

export function solvePolynomial(input: string): PolySolution {
  const req = readPolynomial(input);
  if (!req) throw new PolynomialError('Type an equation with x³ or a higher power, like x³ − 6x² + 11x − 6 = 0.');
  try {
    return req.factorise ? factorise(req.stmt, req.v) : solveEquation(req.stmt, req.v);
  } catch (e) {
    if (e instanceof NonLinearError) throw new PolynomialError(e.message);
    throw e;
  }
}

// ─── The working state: factors found so far, times what's left ─────────────

interface Factor {
  id: string;
  /** The factor as a polynomial (x, x², 2x − 1, or an irreducible quadratic…). */
  coefs: Coefs;
}

class State {
  factors: Factor[] = [];
  private n = 0;
  constructor(
    public rest: Coefs,
    readonly v: string,
    readonly equation: boolean,
    /** A number taken out at the front (only when factorising). */
    public outside: bigint = 1n,
  ) {}

  newId() {
    return `f${++this.n}`;
  }

  tex(c: Coefs) {
    return polyTex(c, this.v);
  }

  line(tones: Record<string, 'new' | 'focus' | 'merge'> = {}): Line {
    const out: Line = [];
    const restIsNumber = degreeOf(this.rest) <= 0 && this.factors.length > 0;
    // A number in front: one taken out at the start, times anything left over once every bracket is found
    const lead = this.outside * (restIsNumber ? this.rest[0] : 1n);
    if (lead !== 1n) out.push({ id: 'out', tex: lead === -1n ? '-' : `${lead}` });
    const multiple = this.factors.length + (restIsNumber ? 0 : 1) > 1 || lead !== 1n;
    for (const f of this.factors) out.push({ id: f.id, tex: wrap(this.tex(f.coefs), multiple, f.coefs), tone: tones[f.id] });
    if (!restIsNumber) out.push({ id: 'rest', tex: wrap(this.tex(this.rest), multiple, this.rest), tone: tones.rest });
    if (this.equation) out.push({ id: 'eq', tex: '=' }, { id: 'zero', tex: '0' });
    return out;
  }
}

/** Brackets around a factor when it's multiplied by others (but not around a lone x or x²). */
function wrap(tex: string, multiple: boolean, c: Coefs): string {
  const monomial = c.filter((k) => k !== 0n).length === 1;
  return multiple && !monomial ? `\\left(${tex}\\right)` : tex;
}

// ─── Equations ──────────────────────────────────────────────────────────────

function solveEquation(stmt: Statement, v: string): PolySolution {
  const ws = Workspace.fromStatement(stmt, v);
  const start = ws.line();
  const steps: Step[] = [];
  const question = statementToLatex(stmt);
  const coefs = zeroForm(ws, steps, v);
  const s = new State(coefs, v, true);
  const roots: PRoot[] = [];

  // x³ = 27: just take the cube root
  const pure = purePower(coefs);
  if (pure) {
    roots.push(...purePowerSteps(steps, s, pure.n, pure.k));
  } else {
    const leftover = breakDown(steps, s);
    if (s.factors.length) zeroProduct(steps, s, roots, leftover);
    else if (leftover) roots.push(...leftover.solve());
  }
  roots.sort((a, b) => a.value - b.value);
  const rootsStep = steps.length;
  const answer = rootsAnswer(roots, v);
  steps.push({
    title: 'Answer',
    latex: answer,
    explanation: !roots.length
      ? `The graph of $y = ${polyTex(coefs, v)}$ never crosses the $${v}$-axis.`
      : roots.some((r) => !r.exact)
        ? 'Decimal answers are to 2 decimal places. They are where the graph crosses the $' + v + '$-axis.'
        : `These are where the graph crosses the $${v}$-axis. Check each one by putting it back into the equation.`,
    tone: 'result',
  });
  return { kind: 'equation', variable: v, question, start, steps, answer, roots, coefs: coefs.map(Number), rootsStep, poly: Poly.fromNode(stmt.parts[0], v).sub(Poly.fromNode(stmt.parts[1], v)), linearFactors: 0 };
}

/** Rearrange to (polynomial) = 0 with whole-number coefficients, a positive leading term and no common factor. */
function zeroForm(ws: Workspace, steps: Step[], v: string): Coefs {
  simplify(ws, steps);
  if (ws.terms(0).length === 0 && ws.terms(1).length > 0) {
    push(steps, ws.reverse(), { title: 'Swap the sides', explanation: 'Put the terms on the left so it reads $\\ldots = 0$.' });
  }
  const right = ws.terms(1);
  if (right.length) {
    const desc = right.map((t, i) => termTex(t.coef.neg(), t.deg, v, i === 0)).join(' ');
    push(steps, ws.addToAll(right.map((t) => ({ coef: t.coef.neg(), deg: t.deg }))), {
      title: 'Make the right-hand side zero',
      explanation: `Add $${desc}$ to both sides. Equations like this are solved by getting $0$ on one side.`,
      hint: 'Move every term to the left-hand side so the right is 0.',
      operation: desc,
    });
  }
  const top = ws.maxDegree();
  if (ws.coef(0, top).isNegative()) {
    push(steps, ws.divideAll(Fraction.of(-1), false), {
      title: 'Multiply both sides by $-1$',
      explanation: `This makes the $${v}^{${top}}$ term positive. Zero stays zero.`,
      operation: '\\times(-1)',
    });
  }
  const all = Array.from({ length: top + 1 }, (_, d) => ws.coef(0, d));
  const denom = all.reduce((a, c) => lcm(a, c.d), 1n);
  if (denom > 1n) {
    push(steps, ws.divideAll(Fraction.of(1n, denom), false), {
      title: `Multiply both sides by $${denom}$`,
      explanation: 'This clears the fractions.',
      operation: `\\times ${denom}`,
    });
  }
  const g = Array.from({ length: top + 1 }, (_, d) => ws.coef(0, d).n).reduce((a, n) => gcd(a, n), 0n);
  if (g > 1n) {
    push(steps, ws.divideAll(Fraction.of(g), false), {
      title: `Divide both sides by $${g}$`,
      explanation: `Every term is a multiple of $${g}$. Zero divided by ${g} is still zero.`,
      operation: `\\div ${g}`,
    });
  }
  return Array.from({ length: top + 1 }, (_, d) => ws.coef(0, d).n);
}

/**
 * Split off factors one at a time: common powers of x, then roots found by the factor theorem,
 * then a last quadratic that factorises. Whatever can't be split further is returned, with a
 * way to solve it (formula, or trial and improvement).
 */
function breakDown(steps: Step[], s: State): { coefs: Coefs; solve: () => PRoot[] } | null {
  const { v } = s;
  // Common factor of x
  const low = s.rest.findIndex((c) => c !== 0n);
  if (low > 0) {
    const xf: Coefs = Array.from({ length: low + 1 }, (_, i) => (i === low ? 1n : 0n));
    const before = polyTex(s.rest, v);
    s.rest = s.rest.slice(low);
    const f = { id: s.newId(), coefs: xf };
    s.factors.push(f);
    const line = s.line({ [f.id]: 'new', rest: 'new' });
    steps.push({
      title: `Take out $${polyTex(xf, v)}$`,
      frames: [line],
      latex: lineLatex(line),
      explanation: `Every term of $${before}$ has $${polyTex(xf, v)}$ in it, so it is a common factor.`,
      hint: 'What does every term have in common?',
    });
  }

  while (degreeOf(s.rest) >= 3) {
    const found = factorTheorem(steps, s);
    if (!found) break;
  }

  const d = degreeOf(s.rest);
  if (d === 2) {
    const [c, b, a] = s.rest;
    const D = b * b - 4n * a * c;
    if (D >= 0n && isqrt(D) ** 2n === D) {
      // Factorises: (px + q)(rx + t)
      const r1 = Fraction.of(-b + isqrt(D), 2n * a);
      const r2 = Fraction.of(-b - isqrt(D), 2n * a);
      const f1: Coefs = [-r1.n, r1.d];
      const f2: Coefs = [-r2.n, r2.d];
      const k = a / (r1.d * r2.d); // whatever number is left over
      const before = polyTex(s.rest, v);
      s.rest = [k];
      const n1 = { id: s.newId(), coefs: f1 };
      const n2 = { id: s.newId(), coefs: f2 };
      s.factors.push(n1, n2);
      const line = s.line({ [n1.id]: 'new', [n2.id]: 'new' });
      steps.push({
        title: 'Factor the quadratic',
        frames: [line],
        latex: lineLatex(line),
        explanation: `$${before} = ${k === 1n ? '' : k}\\left(${polyTex(f1, v)}\\right)\\left(${polyTex(f2, v)}\\right)$. Expand the parentheses to check.`,
        hint: `Factor $${before}$ into two sets of parentheses.`,
      });
      return null;
    }
    const q = s.rest;
    return { coefs: q, solve: () => quadraticSteps(steps, q, v) };
  }
  if (d === 1) {
    s.factors.push({ id: s.newId(), coefs: s.rest });
    s.rest = [1n];
    return null;
  }
  if (d >= 3) {
    const q = s.rest;
    return { coefs: q, solve: () => trialAndImprovement(steps, q, v) };
  }
  return null;
}

/** Try x = 1, −1, 2, … (and fractions p/q) until f(x) = 0, then divide that factor out. */
function factorTheorem(steps: Step[], s: State): boolean {
  const { v } = s;
  const f = s.rest;
  const tries: { x: Fraction; value: Fraction }[] = [];
  let root: Fraction | null = null;
  for (const x of candidates(f)) {
    const value = evalExact(f, x);
    tries.push({ x, value });
    if (value.isZero()) {
      root = x;
      break;
    }
    if (tries.length >= MAX_TRIES) break;
  }
  if (!root) return false;
  const name = `f(${v})`;
  const shown = tries.length > 6 ? [...tries.slice(0, 3), null, ...tries.slice(-2)] : tries;
  const rows = shown
    .map((t) =>
      t === null ? '\\vdots & \\vdots' : `${t.x.toLatex()} & ${t.value.toLatex()}${t.value.isZero() ? ' \\;\\checkmark' : ''}`,
    )
    .join(' \\\\ ');
  const table = `\\begin{array}{c|c} ${v} & ${name} \\\\ \\hline ${rows} \\end{array}`;
  const fx = polyTex(f, v);
  steps.push({
    title: `Find a value of $${v}$ that makes it zero`,
    frames: [[{ id: 'table', tex: table, tone: 'new' }]],
    latex: table,
    explanation: `Call it $${name} = ${fx}$ and try small numbers. ${
      root.isInteger() ? `Whole-number roots must divide the last number, $${f[0]}$.` : `Fraction roots have a top that divides $${f[0]}$ and a bottom that divides $${f[f.length - 1]}$.`
    } $${name.replace(v, root.toLatex())} = 0$, so $${v} = ${root.toLatex()}$ is a root.`,
    hint: `Work out $${name}$ for $${v} = 1, -1, 2, -2, \\ldots$ Which one gives $0$?`,
    tone: 'key',
  });
  // (qx − p) is a factor; divide it out
  const factor: Coefs = [-root.n, root.d];
  const quotient = divide(f, factor);
  const before = s.line();
  s.rest = quotient;
  const nf = { id: s.newId(), coefs: factor };
  s.factors.push(nf);
  const line = s.line({ [nf.id]: 'new', rest: 'new' });
  steps.push({
    title: `So $(${polyTex(factor, v)})$ is a factor: divide it out`,
    frames: [before.map((t) => (t.id === 'rest' ? { ...t, tone: 'focus' as const } : t)), line],
    latex: lineLatex(line),
    explanation: `This is the **factor theorem**: if $${name.replace(v, root.toLatex())} = 0$ then $(${polyTex(factor, v)})$ is a factor. Dividing gives $${fx} = (${polyTex(factor, v)})(${polyTex(quotient, v)})$. Expand it to check.`,
    hint: `Divide $${fx}$ by $(${polyTex(factor, v)})$.`,
  });
  return true;
}

/** "Set each factor equal to zero", then solve them, including any quadratic or cubic that's left. */
function zeroProduct(steps: Step[], s: State, roots: PRoot[], leftover: { coefs: Coefs; solve: () => PRoot[] } | null) {
  const { v } = s;
  // A repeated factor, like (x − 1)², only needs solving once
  const once = s.factors.filter((f, i) => s.factors.findIndex((g) => polyTex(g.coefs, v) === polyTex(f.coefs, v)) === i);
  const parts = [...once.map((f) => ({ id: f.id, c: f.coefs })), ...(leftover ? [{ id: 'rest', c: leftover.coefs }] : [])];
  const eqs: Line = [];
  parts.forEach(({ id, c }, i) => {
    if (i) eqs.push({ id: `or${i}`, tex: '\\quad\\text{or}\\quad' });
    eqs.push({ id, tex: `${polyTex(c, v)} = 0` });
  });
  steps.push({
    title: 'Set each factor equal to zero',
    frames: [eqs],
    latex: lineLatex(eqs),
    explanation: 'If things multiply to make $0$, at least one of them must be $0$.',
    hint: 'When does a product equal zero?',
    tone: 'key',
  });
  const sols: Line = [];
  once.forEach((f, i) => {
    const r = linearRoot(f.coefs);
    if (i) sols.push({ id: `or${i}`, tex: '\\quad\\text{or}\\quad' });
    sols.push({ id: f.id, tex: `${v} = ${r.toLatex()}`, tone: 'focus' });
    roots.push({ value: r.toNumber(), tex: r.toLatex(), exact: true });
  });
  steps.push({
    title: once.length > 1 ? 'Solve each one' : 'Solve it',
    frames: [sols],
    latex: lineLatex(sols),
    explanation: once.some((f) => degreeOf(f.coefs) > 1) ? `$${v}^n = 0$ only when $${v} = 0$.` : 'Each factor is a simple linear equation.',
    hint: `Solve each factor $= 0$ for $${v}$.`,
  });
  if (leftover) roots.push(...leftover.solve());
  // A repeated factor gives the same root twice: count it once
  const seen = new Set<string>();
  for (let i = roots.length - 1; i >= 0; i--) {
    const k = roots[i].value.toFixed(9);
    if (seen.has(k)) roots.splice(i, 1);
    else seen.add(k);
  }
}

/** A quadratic that doesn't factorise: hand it to the quadratic solver for the formula. */
function quadraticSteps(steps: Step[], q: Coefs, v: string): PRoot[] {
  const text = `${asciiPoly(q, v)} = 0`;
  const sol = solveQuadratic(text);
  const tex = `${polyTex(q, v)} = 0`;
  steps.push({
    title: `Solve $${tex}$`,
    frames: [[{ id: 'quad', tex, tone: 'focus' }]],
    latex: tex,
    explanation: "This quadratic doesn't factor, so use the quadratic formula.",
  });
  steps.push(...sol.steps.filter((st) => st.title !== 'Answer'));
  return sol.roots.map((r) => ({ value: rootValue(r), tex: rootTex(r), exact: true }));
}

// ─── Pure powers: a·xⁿ + c = 0 ──────────────────────────────────────────────

function purePower(c: Coefs): { n: number; k: Fraction } | null {
  const n = c.length - 1;
  if (n < 3 || c.slice(1, n).some((x) => x !== 0n) || c[0] === 0n) return null;
  return { n, k: Fraction.of(-c[0], c[n]) };
}

function purePowerSteps(steps: Step[], s: State, n: number, k: Fraction): PRoot[] {
  const { v } = s;
  const xn = `${v}^{${n}}`;
  const iso: Line = [
    { id: 'rest', tex: xn },
    { id: 'eq', tex: '=' },
    { id: 'zero', tex: k.toLatex(), tone: 'new' },
  ];
  steps.push({
    title: `Get $${xn}$ on its own`,
    frames: [iso],
    latex: lineLatex(iso),
    explanation: 'Move the number to the other side, and divide if there is a number in front.',
    hint: `Rearrange to $${xn} = \\ldots$`,
  });
  const even = n % 2 === 0;
  if (even && k.isNegative()) {
    steps.push({ title: 'An even power is never negative', latex: lineLatex(iso), explanation: `$${v}^{${n}}$ can't be $${k.toLatex()}$, so there are no real solutions.`, tone: 'warning' });
    return [];
  }
  const exact = nthRoot(k, n);
  const value = Math.sign(k.toNumber()) * Math.abs(k.toNumber()) ** (1 / n);
  const rootName = n === 3 ? 'cube root' : `${ordinal(n)} root`;
  const surd = `\\sqrt[${n}]{${k.toLatex()}}`;
  const tex = exact ? exact.toLatex() : surd;
  const pm = even && !k.isZero() ? '\\pm ' : '';
  const solved: Line = [
    { id: 'rest', tex: v },
    { id: 'eq', tex: '=' },
    { id: 'zero', tex: `${pm}${exact ? tex : `${surd} \\approx ${pm}${Math.abs(value).toFixed(2)}`}`, tone: 'focus' },
  ];
  steps.push({
    title: `Take the ${rootName} of both sides`,
    frames: [solved],
    latex: lineLatex(solved),
    explanation: even
      ? `Remember the $\\pm$: an even power of a negative number is positive too, so both ${exact ? `$${tex}$ and $-${tex}$` : 'signs'} work.`
      : `${exact ? `$${tex}^{${n}} = ${k.toLatex()}$.` : 'It is not a whole number, so give it to 2 decimal places.'} An odd power keeps the sign, so there is just one answer.`,
    hint: `What number, to the power ${n}, gives $${k.toLatex()}$?`,
    tone: 'key',
  });
  // An exact root like ∛10 is still given as a decimal too
  const approx = (x: number) => (exact ? '' : ` \\approx ${x.toFixed(2)}`);
  const r = (sign: number): PRoot => ({
    value: sign * Math.abs(value),
    tex: exact ? (sign < 0 ? exact.neg() : exact).toLatex() : `${sign < 0 ? '-' : ''}${surd}${approx(sign * Math.abs(value))}`,
    exact: true,
  });
  return even && !k.isZero() ? [r(-1), r(1)] : [{ value, tex: `${tex}${approx(value)}`, exact: true }];
}

function nthRoot(k: Fraction, n: number): Fraction | null {
  const root = (x: bigint): bigint | null => {
    const neg = x < 0n;
    if (neg && n % 2 === 0) return null;
    const a = neg ? -x : x;
    let r = BigInt(Math.round(Number(a) ** (1 / n)));
    for (const c of [r - 1n, r, r + 1n]) if (c >= 0n && c ** BigInt(n) === a) r = c;
    if (r ** BigInt(n) !== a) return null;
    return neg ? -r : r;
  };
  const p = root(k.n);
  const q = root(k.d);
  return p === null || q === null ? null : Fraction.of(p, q);
}

const ordinal = (n: number) => `${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

// ─── No neat roots: sign changes, then trial and improvement ────────────────

function trialAndImprovement(steps: Step[], c: Coefs, v: string): PRoot[] {
  const f = (x: number) => c.reduceRight((acc, k) => acc * x + Number(k), 0);
  const found = realRoots(c);
  const name = `f(${v})`;
  const fx = polyTex(c, v);
  if (!found.length) {
    steps.push({
      title: 'No real solutions',
      latex: `${fx} = 0`,
      explanation: `$${name}$ never changes sign, so its graph never crosses the $${v}$-axis.`,
      tone: 'warning',
    });
    return [];
  }
  // Sign changes between whole numbers
  const lo = Math.max(Math.floor(found[0]) - 1, Math.floor(found[0]) - 1);
  const hi = Math.min(Math.ceil(found[found.length - 1]) + 1, lo + 9);
  const xs = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const table = `\\begin{array}{c|${'c'.repeat(xs.length)}} ${v} & ${xs.join(' & ')} \\\\ \\hline ${name} & ${xs.map((x) => fmtNum(f(x))).join(' & ')} \\end{array}`;
  const between = found.map((r) => Math.floor(r));
  steps.push({
    title: 'Look for where it changes sign',
    frames: [[{ id: 'table', tex: table, tone: 'new' }]],
    latex: table,
    explanation: `No whole numbers or fractions make $${name} = ${fx}$ zero, so the answers are decimals. Where $${name}$ changes from negative to positive (or back), the graph crosses the axis: ${between.map((a) => `between $${a}$ and $${a + 1}$`).join(', ')}.`,
    hint: `Work out $${name}$ for some whole numbers. Where does the sign change?`,
    tone: 'key',
  });
  return found.map((r) => {
    const a1 = Math.floor(r * 10) / 10;
    const a2 = Math.floor(r * 100) / 100;
    const mid = a2 + 0.005;
    // 1 d.p. either side, 2 d.p. either side, then the halfway value (skipping repeats: 2.09 + 0.01 is 2.1 again)
    const rows: [number, number][] = [a1, a1 + 0.1, a2, a2 + 0.01, mid]
      .filter((x, i, all) => all.findIndex((y) => fmtX(y) === fmtX(x)) === i)
      .map((x) => [x, f(x)]);
    const answer = Math.round(r * 100) / 100;
    const sign = (y: number) => (y < 0 ? '-' : '+');
    const t = `\\begin{array}{c|c|c} ${v} & ${name} & \\\\ \\hline ${rows.map(([x, y]) => `${fmtX(x)} & ${fmtNum(y)} & ${sign(y)}`).join(' \\\\ ')} \\end{array}`;
    steps.push({
      title: `Trial and improvement: the root between $${Math.floor(r)}$ and $${Math.floor(r) + 1}$`,
      frames: [[{ id: 'table', tex: t, tone: 'new' }]],
      latex: t,
      explanation: `Zoom in: the sign changes between $${fmtX(a1)}$ and $${fmtX(a1 + 0.1)}$, then between $${fmtX(a2)}$ and $${fmtX(a2 + 0.01)}$. Checking the halfway value $${fmtX(mid)}$ shows which is closer, so $${v} \\approx ${answer.toFixed(2)}$.`,
      hint: 'Try one decimal place first, then two. Use the halfway value to round.',
    });
    return { value: r, tex: answer.toFixed(2), exact: false };
  });
}

/** Real roots of a polynomial with no rational roots, by scanning for sign changes and bisecting. */
export function realRoots(c: Coefs): number[] {
  const f = (x: number) => c.reduceRight((acc, k) => acc * x + Number(k), 0);
  const lead = Number(c[c.length - 1]);
  const bound = 1 + Math.max(...c.slice(0, -1).map((k) => Math.abs(Number(k) / lead)));
  const N = 6000;
  const out: number[] = [];
  let px = -bound;
  let py = f(px);
  for (let i = 1; i <= N; i++) {
    const x = -bound + (2 * bound * i) / N;
    const y = f(x);
    if (py === 0) out.push(px);
    else if (Math.sign(y) !== Math.sign(py) && y !== 0) {
      let [a, b] = [px, x];
      for (let k = 0; k < 80; k++) {
        const m = (a + b) / 2;
        if (Math.sign(f(m)) === Math.sign(f(a))) a = m;
        else b = m;
      }
      out.push((a + b) / 2);
    }
    px = x;
    py = y;
  }
  return out;
}

const fmtX = (x: number) => (+x.toFixed(3)).toString().replace('-', '-');
function fmtNum(y: number): string {
  if (Math.abs(y) < 1e-9) return '0';
  const a = Math.abs(y);
  const s = a >= 100 ? y.toFixed(0) : a >= 1 ? (+y.toFixed(2)).toString() : (+y.toPrecision(3)).toString();
  return s;
}

// ─── Factorising expressions ────────────────────────────────────────────────

function factorise(stmt: Statement, v: string): PolySolution {
  const ws = Workspace.fromStatement(stmt, v);
  const start = ws.line();
  const steps: Step[] = [];
  simplify(ws, steps);
  const poly = Poly.fromTerms(ws.terms(0).map((t) => ({ coef: t.coef, deg: t.deg })));
  const top = poly.degree;
  const fr = Array.from({ length: top + 1 }, (_, d) => poly.coef(d));
  if (fr.some((x) => !x.isInteger())) throw new PolynomialError('Factoring only works with whole-number coefficients for now.');
  let c: Coefs = fr.map((x) => x.n);
  const g0 = c.reduce((a, n) => gcd(a, n), 0n);
  const g = c[c.length - 1] < 0n ? -g0 : g0;
  const s = new State(c, v, false);
  if (g !== 1n) {
    c = c.map((n) => n / g);
    s.rest = c;
    s.outside = g;
    const line = s.line({ rest: 'new' });
    steps.push({
      title: g === -1n ? 'Take out $-1$' : `Take out the common factor $${g}$`,
      frames: [line],
      latex: lineLatex(line),
      explanation: g === -1n ? 'This makes the first term positive inside the parentheses.' : `Every term is a multiple of $${g}$.`,
    });
  }
  const leftover = breakDown(steps, s);
  if (leftover && degreeOf(leftover.coefs) >= 3) {
    steps.push({
      title: "The rest doesn't factor",
      latex: lineLatex(s.line()),
      explanation: `No whole number or fraction makes $${polyTex(leftover.coefs, v)}$ zero, so it has no more factors with whole numbers.`,
      tone: 'warning',
    });
  } else if (leftover) {
    steps.push({
      title: "The quadratic doesn't factor",
      latex: lineLatex(s.line()),
      explanation: `No two whole numbers work for $${polyTex(leftover.coefs, v)}$, so it stays as it is.`,
      tone: 'warning',
    });
  }
  const answer = lineLatex(s.line());
  steps.push({ title: 'Answer', latex: answer, tone: 'result', explanation: 'Expand the parentheses to check you get back to the start.' });
  return { kind: 'factorise', variable: v, question: statementToLatex(stmt), start, steps, answer, roots: [],
    coefs: fr.map((x) => x.toNumber()),
    rootsStep: steps.length - 1,
    poly,
    linearFactors: s.factors.reduce((n, f) => n + (f.coefs.filter((k) => k !== 0n).length === 1 ? degreeOf(f.coefs) : degreeOf(f.coefs) === 1 ? 1 : 0), 0),
  };
}

// ─── Helpers ────────────────────────────────────────────────────────────────

export const degreeOf = (c: Coefs) => {
  for (let i = c.length - 1; i >= 0; i--) if (c[i] !== 0n) return i;
  return -1;
};

export function polyTex(c: Coefs, v: string): string {
  return Poly.fromTerms(c.map((k, deg) => ({ coef: Fraction.of(k), deg }))).toLatex(v);
}

function asciiPoly(c: Coefs, v: string): string {
  const parts: string[] = [];
  for (let d = c.length - 1; d >= 0; d--) {
    const k = c[d];
    if (k === 0n) continue;
    const mag = k < 0n ? -k : k;
    const body = d === 0 ? `${mag}` : `${mag === 1n ? '' : mag}${v}${d > 1 ? `^${d}` : ''}`;
    parts.push(parts.length ? `${k < 0n ? '-' : '+'} ${body}` : `${k < 0n ? '-' : ''}${body}`);
  }
  return parts.join(' ') || '0';
}

export function evalExact(c: Coefs, x: Fraction): Fraction {
  return c.reduceRight((acc, k) => acc.mul(x).add(Fraction.of(k)), Fraction.ZERO);
}

/** Possible rational roots p/q (p divides the constant, q the leading coefficient), smallest first. */
export function candidates(c: Coefs): Fraction[] {
  const divisors = (n: bigint) => {
    const a = n < 0n ? -n : n;
    const out: bigint[] = [];
    for (let d = 1n; d * d <= a && out.length < 400; d++) if (a % d === 0n) out.push(d, a / d);
    return [...new Set(out)];
  };
  const ps = divisors(c[0]);
  const qs = divisors(c[c.length - 1]);
  const seen = new Set<string>();
  const out: Fraction[] = [];
  for (const p of ps) for (const q of qs) for (const sgn of [1n, -1n]) {
    const f = Fraction.of(sgn * p, q);
    if (!seen.has(f.toString())) {
      seen.add(f.toString());
      out.push(f);
    }
  }
  // Whole numbers first, then by size, positive before negative
  return out.sort((a, b) => Number(!a.isInteger()) - Number(!b.isInteger()) || a.abs().toNumber() - b.abs().toNumber() || b.toNumber() - a.toNumber());
}

/** Exact division of c by a factor known to divide it. */
export function divide(c: Coefs, by: Coefs): Coefs {
  const out: bigint[] = new Array(c.length - by.length + 1).fill(0n);
  const r = [...c];
  const lead = by[by.length - 1];
  for (let i = out.length - 1; i >= 0; i--) {
    const k = r[i + by.length - 1] / lead;
    out[i] = k;
    for (let j = 0; j < by.length; j++) r[i + j] -= k * by[j];
  }
  return out;
}

/** The root of a linear factor qx − p, or 0 for x and x². */
function linearRoot(c: Coefs): Fraction {
  if (degreeOf(c) !== 1) return Fraction.ZERO;
  return Fraction.of(-c[0], c[1]);
}

function rootsAnswer(roots: PRoot[], v: string): string {
  if (!roots.length) return '\\text{no real solutions}';
  const each = roots.map((r) => `${v} ${r.exact ? '=' : '\\approx'} ${r.tex}`);
  if (each.length === 1) return each[0];
  if (each.length === 2) return each.join(' \\quad\\text{or}\\quad ');
  return `${each.slice(0, -1).join(',\\; ')} \\;\\text{or}\\; ${each[each.length - 1]}`;
}

export interface Factored {
  /** A whole number in front (with the sign). */
  content: bigint;
  /** Linear factors (qx − p) and powers of x, each with how many times it appears. */
  factors: { coefs: Coefs; power: number }[];
  /** Whatever is left that has no rational roots (just [1] if nothing). */
  rest: Coefs;
}

/** Split a whole-number polynomial into a number, linear factors and an unfactorisable rest: 2x³ − 2x → 2 · x · (x − 1) · (x + 1). */
export function factorInt(c: Coefs): Factored {
  const deg = degreeOf(c);
  if (deg < 0) return { content: 0n, factors: [], rest: [1n] };
  let rest = c.slice(0, deg + 1);
  const g = rest.reduce((a, n) => gcd(a, n), 0n);
  const content = rest[deg] < 0n ? -g : g;
  rest = rest.map((n) => n / content);
  const factors: { coefs: Coefs; power: number }[] = [];
  const add = (f: Coefs) => {
    const same = factors.find((x) => x.coefs.length === f.length && x.coefs.every((k, i) => k === f[i]));
    if (same) same.power++;
    else factors.push({ coefs: f, power: 1 });
  };
  const low = rest.findIndex((k) => k !== 0n);
  if (low > 0) {
    factors.push({ coefs: [0n, 1n], power: low });
    rest = rest.slice(low);
  }
  for (let guard = 0; guard < 12 && degreeOf(rest) >= 1; guard++) {
    const root = candidates(rest).find((x) => evalExact(rest, x).isZero());
    if (!root) break;
    const f: Coefs = [-root.n, root.d];
    rest = divide(rest, f);
    add(f);
  }
  return { content, factors, rest };
}

/** LaTeX for a factorised polynomial: 2x\left(x - 1\right)^{2}. */
export function factoredTex(f: Factored, v: string): string {
  const parts: string[] = [];
  const restDeg = degreeOf(f.rest);
  const pieces = f.factors.length + (restDeg > 0 ? 1 : 0);
  for (const { coefs, power } of f.factors) {
    const monomial = coefs[0] === 0n;
    const body = polyTex(coefs, v);
    const tex = monomial && power > 1 ? `${v}^{${power}}` : monomial ? body : pieces > 1 || power > 1 || f.content !== 1n ? `\\left(${body}\\right)` : body;
    parts.push(power > 1 && !monomial ? `${tex}^{${power}}` : tex);
  }
  if (restDeg > 0) parts.push(pieces > 1 || f.content !== 1n ? `\\left(${polyTex(f.rest, v)}\\right)` : polyTex(f.rest, v));
  const lead = f.content === 1n ? '' : f.content === -1n ? '-' : `${f.content}`;
  if (!parts.length) return `${f.content * (f.rest[0] ?? 1n)}`;
  return lead + parts.join('');
}
