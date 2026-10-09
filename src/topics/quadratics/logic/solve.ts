import type { Node, Statement } from '@/core/math/ast';
import { variablesIn } from '@/core/math/ast';
import { push, simplify } from '@/core/algebra/simplify';
import { Workspace } from '@/core/algebra/workspace';
import { Fraction, gcd, lcm } from '@/core/math/fraction';
import { nodeToLatex, statementToLatex } from '@/core/math/latex';
import { NonLinearError } from '@/core/math/linear';
import { Poly, polyTerms, termTex } from '@/core/math/poly';
import { ParseError, parseStatement } from '@/core/math/parser';
import type { Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';

export class QuadraticError extends Error {
  name = 'QuadraticError';
}

/** A root (p + q√m) / r, exact. When m = 1 (or q = 0) it is rational. */
export interface Root {
  p: bigint;
  q: bigint;
  m: bigint;
  r: bigint;
}

export interface PairSearch {
  product: bigint;
  sum: bigint;
  pairs: [bigint, bigint][];
  found: [bigint, bigint] | null;
}

export type QuadraticKind = 'equation' | 'factorise' | 'expand';

export interface QuadraticSolution {
  kind: QuadraticKind;
  variable: string;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  /** For equations: the real roots (empty if none). */
  roots: Root[];
  /** The quadratic being solved or factorised, in standard form, for drawing its graph. */
  poly: Poly | null;
  /** The "two numbers that multiply to … and add to …" search, if factorising used it. */
  pairSearch?: PairSearch;
  pairStep?: number;
}

const COMMAND = /^\s*(solve|factorise|factorize|factor|expand|simplify|multiply out)\b\s*:?\s*/i;

export function parseQuadraticInput(input: string): { stmt: Statement; v: string; command: string | null; degree: number } {
  const m = COMMAND.exec(input);
  const command = m ? m[1].toLowerCase() : null;
  const text = m ? input.slice(m[0].length) : input;
  let stmt: Statement;
  try {
    stmt = parseStatement(text);
  } catch (e) {
    if (e instanceof ParseError) throw new QuadraticError(e.message);
    throw e;
  }
  const vars = new Set<string>();
  stmt.parts.forEach((p) => variablesIn(p, vars));
  if (vars.size !== 1) throw new QuadraticError(vars.size ? 'Use just one letter.' : 'There is no letter in that.');
  const v = [...vars][0];
  let degree = 0;
  try {
    for (const p of stmt.parts) degree = Math.max(degree, Poly.fromNode(p, v).degree, ...polyTerms(p, v).map((t) => t.deg));
  } catch (e) {
    if (e instanceof NonLinearError) throw new QuadraticError(e.message);
    throw e;
  }
  return { stmt, v, command, degree };
}

/** Is this something the quadratics topic should handle? */
export function isQuadraticInput(input: string): boolean {
  try {
    const { stmt, v, command, degree } = parseQuadraticInput(input);
    // Expressions: only ones with a squared term (simpler ones belong to the algebra topic).
    // With no constant term (6x² − 9x) it's a common-factor question, which algebra explains better
    if (stmt.ops.length === 0) return degree === 2 && command !== 'simplify' && !Poly.fromNode(stmt.parts[0], v).coef(0).isZero();
    return stmt.ops.length === 1 && stmt.ops[0] === '=' && degree === 2;
  } catch {
    return false;
  }
}

function hasBracketProduct(n: Node): boolean {
  if (n.type === 'mul') return n.left.type === 'group' || n.right.type === 'group' || hasBracketProduct(n.left) || hasBracketProduct(n.right);
  if (n.type === 'add' || n.type === 'sub') return hasBracketProduct(n.left) || hasBracketProduct(n.right);
  if (n.type === 'neg') return hasBracketProduct(n.arg);
  if (n.type === 'pow') return n.base.type === 'group';
  return false;
}

export function solveQuadratic(input: string): QuadraticSolution {
  const { stmt, v, command, degree } = parseQuadraticInput(input);
  if (stmt.ops.length > 1 || stmt.ops.some((o) => o !== '=')) throw new QuadraticError('Quadratic inequalities are not supported yet.');
  if (stmt.ops.length === 1) {
    if (degree !== 2) throw new QuadraticError(degree > 2 ? 'Only quadratics (up to x²) can be solved for now.' : 'That is not a quadratic.');
    return solveEquation(stmt, v);
  }
  if (command === 'expand' || command === 'multiply out' || command === 'simplify' || (command === null && hasBracketProduct(stmt.parts[0]))) {
    return expandExpression(stmt, v);
  }
  if (degree !== 2) throw new QuadraticError('Only quadratic expressions (with x²) can be factorised for now.');
  return factoriseExpression(stmt, v);
}

// ─── Equations ──────────────────────────────────────────────────────────────

function solveEquation(stmt: Statement, v: string): QuadraticSolution {
  const ws = Workspace.fromStatement(stmt, v);
  const start = ws.line();
  const steps: Step[] = [];
  const question = statementToLatex(stmt);

  // Already factorised and equal to zero? Go straight to "each bracket = 0".
  const factored = factorsOf(stmt, v);
  if (factored) {
    const roots = factored.flatMap((f) => (f.a.isZero() ? [] : [rational(f.b.neg().div(f.a))]));
    zeroProductSteps(steps, factored.map((f) => ({ a: f.a, b: f.b })), v, start);
    return finish(stmt, v, start, steps, uniqueRoots(roots), Poly.fromNode(stmt.parts[0], v).sub(Poly.fromNode(stmt.parts[1], v)));
  }

  simplify(ws, steps);

  // Get everything on the left, = 0 on the right
  if (ws.terms(0).length === 0 && ws.terms(1).length > 0) {
    push(steps, ws.reverse(), { title: 'Swap the sides', explanation: 'Put the terms on the left so it reads $\\ldots = 0$.', tone: 'key' });
  }
  const right = ws.terms(1);
  if (right.length) {
    const desc = right.map((t, i) => termTex(t.coef.neg(), t.deg, v, i === 0)).join(' ');
    push(steps, ws.addToAll(right.map((t) => ({ coef: t.coef.neg(), deg: t.deg }))), {
      title: 'Make the right-hand side zero',
      explanation: `Add $${desc}$ to both sides. To solve a quadratic, rearrange it so one side is $0$.`,
      hint: 'Move every term to the left-hand side so the right is 0.',
      operation: desc,
    });
  }
  if (ws.coef(0, 2).isNegative()) {
    push(steps, ws.divideAll(Fraction.of(-1), false), {
      title: `Multiply both sides by $-1$`,
      explanation: `This makes the $${v}^2$ term positive, which makes it easier to factorise. Zero stays zero.`,
      operation: '\\times(-1)',
    });
  }
  const coefs = [2, 1, 0].map((d) => ws.coef(0, d));
  const denom = coefs.reduce((a, c) => lcm(a, c.d), 1n);
  if (denom > 1n) {
    push(steps, ws.divideAll(Fraction.of(1n, denom), false), {
      title: `Multiply both sides by $${denom}$`,
      explanation: 'This clears the fractions, giving whole-number coefficients.',
      operation: `\\times ${denom}`,
    });
  }
  const ints = [2, 1, 0].map((d) => ws.coef(0, d).n);
  const g = ints.reduce((acc, n) => gcd(acc, n), 0n);
  if (g > 1n) {
    push(steps, ws.divideAll(Fraction.of(g), false), {
      title: `Divide both sides by $${g}$`,
      explanation: `Every term is a multiple of $${g}$, so dividing makes the numbers smaller. Zero divided by ${g} is still zero.`,
      hint: 'Is there a number that divides into every term?',
      operation: `\\div ${g}`,
    });
  }

  const [a, b, c] = [2, 1, 0].map((d) => ws.coef(0, d).n);
  const poly = Poly.fromTerms([
    { coef: Fraction.of(a), deg: 2 },
    { coef: Fraction.of(b), deg: 1 },
    { coef: Fraction.of(c), deg: 0 },
  ]);
  const current = ws.line();
  const D = b * b - 4n * a * c;
  const sqrtD = D >= 0n ? isqrt(D) : -1n;

  let roots: Root[];
  let pairSearch: PairSearch | undefined;
  let pairStep: number | undefined;

  if (c === 0n) {
    // ax² + bx = 0 → x(ax + b) = 0
    const fac = `${v}\\left(${linTex(a, b, v)}\\right)`;
    steps.push(lineStep(current, [{ id: current[0].id, tex: fac }], {
      title: `Factorise: take out $${v}$`,
      explanation: `Both terms contain $${v}$, so $${v}$ is a common factor.`,
      hint: `What do both terms have in common?`,
    }));
    zeroProductSteps(steps, [{ a: Fraction.ONE, b: Fraction.ZERO }, { a: Fraction.of(a), b: Fraction.of(b) }], v, lastLine(steps));
    roots = uniqueRoots([rational(Fraction.ZERO), rational(Fraction.of(-b, a))]);
  } else if (b === 0n) {
    roots = squareRootMethod(steps, current, a, c, v);
  } else if (sqrtD >= 0n && sqrtD * sqrtD === D) {
    const res = factoriseSteps(steps, current, a, b, c, v);
    pairSearch = res.pairSearch;
    pairStep = res.pairStep;
    zeroProductSteps(steps, res.factors, v, lastLine(steps));
    roots = uniqueRoots(res.factors.map((f) => rational(f.b.neg().div(f.a))));
  } else {
    roots = formulaSteps(steps, current, a, b, c, v);
  }
  return { ...finish(stmt, v, start, steps, roots, poly), question, pairSearch, pairStep };
}

function finish(stmt: Statement, v: string, start: Line, steps: Step[], roots: Root[], poly: Poly): QuadraticSolution {
  const answer = roots.length === 0 ? '\\text{no real solutions}' : roots.map((r) => `${v} = ${rootTex(r)}`).join(' \\quad\\text{or}\\quad ');
  const decimals = roots.filter((r) => !isRational(r));
  steps.push({
    title: 'Answer',
    latex: answer,
    explanation:
      roots.length === 0
        ? `The graph of $y = ${poly.toLatex(v)}$ never crosses the $${v}$-axis.`
        : decimals.length
          ? `As decimals: ${roots.map((r) => `$${v} \\approx ${rootDecimal(r)}$`).join(' or ')} (to 2 d.p.). These are where the graph crosses the $${v}$-axis.`
          : roots.length === 1
            ? `There is only one solution: the graph just touches the $${v}$-axis at $${v} = ${rootTex(roots[0])}$.`
            : `These are where the graph crosses the $${v}$-axis. You can check each one by putting it back into the equation.`,
    tone: 'result',
  });
  return { kind: 'equation', variable: v, question: statementToLatex(stmt), start, steps, answer, roots, poly };
}

/** If one side is a product of linear brackets and the other side is 0, return the factors. */
function factorsOf(stmt: Statement, v: string): { a: Fraction; b: Fraction }[] | null {
  const [l, r] = stmt.parts;
  const zero = (n: Node) => Poly.fromNode(n, v).degree === -1;
  const side = zero(r) ? l : zero(l) ? r : null;
  if (!side) return null;
  const factors: Node[] = [];
  const walk = (n: Node) => {
    if (n.type === 'mul') {
      walk(n.left);
      walk(n.right);
    } else factors.push(n);
  };
  walk(side);
  const lin = factors.map((f) => Poly.fromNode(f, v));
  if (lin.some((p) => p.degree > 1) || lin.filter((p) => p.degree === 1).length < 2) return null;
  return lin.filter((p) => p.degree === 1).map((p) => ({ a: p.coef(1), b: p.coef(0) }));
}

/** "(x + 2)(x - 3) = 0" → "x + 2 = 0 or x - 3 = 0" → "x = -2 or x = 3". */
function zeroProductSteps(steps: Step[], factors: { a: Fraction; b: Fraction }[], v: string, from: Line) {
  const ids = factors.map((_, i) => (i === 0 && from[0] ? from[0].id : `zf${i}`));
  const eqs: Line = [];
  factors.forEach((f, i) => {
    if (i) eqs.push({ id: `or${i}`, tex: '\\quad\\text{or}\\quad' });
    eqs.push({ id: ids[i], tex: `${linTexF(f.a, f.b, v)} = 0` });
  });
  steps.push({
    title: 'Set each bracket equal to zero',
    frames: [eqs],
    latex: lineLatex(eqs),
    explanation: 'If two things multiply to make $0$, at least one of them must be $0$.',
    hint: 'When does a product equal zero?',
    tone: 'key',
  });
  const sols: Line = [];
  factors.forEach((f, i) => {
    if (i) sols.push({ id: `or${i}`, tex: '\\quad\\text{or}\\quad' });
    sols.push({ id: ids[i], tex: `${v} = ${f.b.neg().div(f.a).toLatex()}`, tone: 'focus' });
  });
  steps.push({
    title: 'Solve each one',
    frames: [sols],
    latex: lineLatex(sols),
    explanation: 'Each bracket is a simple linear equation.',
    hint: `Solve each bracket $= 0$ for $${v}$.`,
  });
}

/** Two-step factorisation: find the pair, then write the brackets (splitting the middle term when a ≠ 1). */
function factoriseSteps(steps: Step[], current: Line, a: bigint, b: bigint, c: bigint, v: string) {
  const ac = a * c;
  const pair = findPair(ac, b)!;
  const [p, q] = pair;
  const pairSearch: PairSearch = { product: ac, sum: b, pairs: factorPairs(ac), found: pair };
  const pairStep = steps.length;
  steps.push(lineStep(current, current.map((t, i) => ({ ...t, tone: i < 3 && t.tex !== '=' ? 'focus' : t.tone })), {
    title: a === 1n ? `Find two numbers that multiply to $${c}$ and add to $${b}$` : `Find two numbers that multiply to $${a} \\times ${paren(c)} = ${ac}$ and add to $${b}$`,
    explanation: `Go through the factor pairs of $${ac}$. The pair $${p}$ and $${q}$ works: $${paren(p)} \\times ${paren(q)} = ${ac}$ and $${paren(p)} + ${paren(q)} = ${b}$.`,
    hint: `List the pairs of numbers that multiply to $${ac}$. Which pair adds to $${b}$?`,
    tone: 'key',
  }));

  let factors: { a: Fraction; b: Fraction }[];
  if (a === 1n) {
    factors = [
      { a: Fraction.ONE, b: Fraction.of(p) },
      { a: Fraction.ONE, b: Fraction.of(q) },
    ];
    const ids = [current[0].id, current[1]?.id ?? 'f2'];
    const line: Line = [
      { id: ids[0], tex: `\\left(${linTex(1n, p, v)}\\right)`, tone: 'new' },
      { id: ids[1], tex: `\\left(${linTex(1n, q, v)}\\right)`, tone: 'new' },
      ...eqZero(current),
    ];
    steps.push({
      title: 'Write it as two brackets',
      frames: [line],
      latex: lineLatex(line),
      explanation: `The two numbers go in the brackets: $(${v} ${sgn(p)})(${v} ${sgn(q)})$. Expand it to check: you get back $${linTex2(a, b, c, v)}$.`,
      hint: 'Put each number in its own bracket with the letter.',
    });
  } else {
    // Split the middle term: ax² + px + qx + c
    const split: Line = [
      { id: current[0].id, tex: termTex(Fraction.of(a), 2, v, true) },
      { id: current[1].id, tex: termTex(Fraction.of(p), 1, v, false), tone: 'new' },
      { id: 'split', tex: termTex(Fraction.of(q), 1, v, false), tone: 'new' },
      { id: current[2].id, tex: termTex(Fraction.of(c), 0, v, false) },
      ...eqZero(current),
    ];
    steps.push({
      title: `Split the middle term into $${termTex(Fraction.of(p), 1, v, true)}$ and $${termTex(Fraction.of(q), 1, v, true)}$`,
      frames: [split],
      latex: lineLatex(split),
      explanation: `$${termTex(Fraction.of(p), 1, v, true)} ${termTex(Fraction.of(q), 1, v, false)} = ${termTex(Fraction.of(b), 1, v, true)}$, so this hasn't changed the value.`,
      hint: `Use the two numbers to split $${termTex(Fraction.of(b), 1, v, true)}$ into two terms.`,
    });
    const g1 = gcd(a, p);
    const [a1, p1] = [a / g1, p / g1];
    const k = q / a1;
    const bracket = `\\left(${linTex(a1, p1, v)}\\right)`;
    const grouped: Line = [
      { id: current[0].id, tex: `${termTex(Fraction.of(g1), 1, v, true)}${bracket}`, tone: 'focus' },
      { id: current[2].id, tex: `${k < 0n ? '-' : '+'} ${k < 0n ? -k : k}${bracket}`, tone: 'focus' },
      ...eqZero(current),
    ];
    steps.push({
      title: 'Factorise each pair',
      frames: [grouped],
      latex: lineLatex(grouped),
      explanation: `Take a common factor out of the first two terms and the last two. Both leave the same bracket, $${bracket}$.`,
      hint: 'Take out a common factor from the first pair, then from the second pair. The brackets should match.',
    });
    factors = [
      { a: Fraction.of(g1), b: Fraction.of(k) },
      { a: Fraction.of(a1), b: Fraction.of(p1) },
    ];
    const final: Line = [
      { id: current[0].id, tex: `\\left(${linTex(g1, k, v)}\\right)`, tone: 'new' },
      { id: current[2].id, tex: bracket },
      ...eqZero(current),
    ];
    steps.push({
      title: 'Take out the common bracket',
      frames: [final],
      latex: lineLatex(final),
      explanation: `$${bracket}$ is in both parts, so it is a common factor.`,
      hint: 'Both parts share a bracket. Take it out.',
    });
  }
  return { factors, pairSearch, pairStep };
}

function squareRootMethod(steps: Step[], current: Line, a: bigint, c: bigint, v: string): Root[] {
  const k = Fraction.of(-c, a);
  const rearranged: Line = [
    { id: current[0].id, tex: `${v}^{2}` },
    { id: 'rel-eq', tex: '=' },
    { id: current[1]?.id ?? 'k', tex: k.toLatex(), tone: 'new' },
  ];
  steps.push({
    title: `Rearrange to get $${v}^2$ on its own`,
    frames: [rearranged],
    latex: lineLatex(rearranged),
    explanation: `${c !== 0n ? `Move the number to the other side` : ''}${a !== 1n ? `, then divide by $${a}$` : ''}.`,
    hint: `Get $${v}^2$ by itself.`,
  });
  if (k.isNegative()) {
    steps.push({
      title: 'A square can never be negative',
      latex: lineLatex(rearranged),
      explanation: `No number squared gives $${k.toLatex()}$, so there are no real solutions.`,
      tone: 'warning',
    });
    return [];
  }
  const sq = sqrtFraction(k);
  const rootLine: Line = [
    { id: current[0].id, tex: v },
    { id: 'rel-eq', tex: '=' },
    { id: current[1]?.id ?? 'k', tex: `\\pm ${sq.tex}`, tone: 'focus' },
  ];
  steps.push({
    title: 'Square root both sides',
    frames: [rootLine],
    latex: lineLatex(rootLine),
    explanation: `Remember the $\\pm$: both $${sq.tex}$ and $-${sq.tex}$ square to give $${k.toLatex()}$.`,
    hint: 'Undo the square. How many answers are there?',
    tone: 'key',
  });
  if (k.isZero()) return [{ p: 0n, q: 0n, m: 1n, r: 1n }];
  return [sq.root(-1n), sq.root(1n)];
}

function formulaSteps(steps: Step[], current: Line, a: bigint, b: bigint, c: bigint, v: string): Root[] {
  const formula = `${v} = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}`;
  const id = current[0].id;
  steps.push({
    title: 'Use the quadratic formula',
    frames: [[{ id, tex: formula, tone: 'focus' }]],
    latex: formula,
    explanation: `It doesn't factorise into whole-number brackets, so use the formula with $a = ${a}$, $b = ${b}$, $c = ${c}$.`,
    hint: 'Does it factorise? If not, which formula solves any quadratic?',
    tone: 'key',
  });
  const sub = `${v} = \\frac{-${paren(b)} \\pm \\sqrt{${paren(b)}^2 - 4 \\times ${paren(a)} \\times ${paren(c)}}}{2 \\times ${paren(a)}}`;
  steps.push({
    title: 'Substitute the values',
    frames: [[{ id, tex: sub, tone: 'new' }]],
    latex: sub,
    explanation: 'Put brackets around negative numbers so the signs come out right.',
    hint: `Put $a = ${a}$, $b = ${b}$ and $c = ${c}$ into the formula.`,
  });
  const D = b * b - 4n * a * c;
  const disc = `${v} = \\frac{${-b} \\pm \\sqrt{${D}}}{${2n * a}}`;
  steps.push({
    title: 'Work out the part under the square root',
    frames: [[{ id, tex: disc }]],
    latex: disc,
    explanation: `$b^2 - 4ac = ${b * b} - ${paren(4n * a * c)} = ${D}$.`,
    hint: 'Calculate $b^2 - 4ac$ carefully.',
  });
  if (D < 0n) {
    steps.push({
      title: 'The square root of a negative number',
      latex: disc,
      explanation: `$${D}$ is negative, and you can't square root a negative number. So there are no real solutions.`,
      tone: 'warning',
    });
    return [];
  }
  const [k, m] = simplifySqrt(D);
  // (−b ± k√m) / 2a, cancelled
  const g = gcd(gcd(b, k), 2n * a);
  const [P, Q, R] = [-b / g, k / g, (2n * a) / g];
  const roots = uniqueRoots([
    { p: P, q: Q, m, r: R },
    { p: P, q: -Q, m, r: R },
  ]);
  if (k !== 1n || g !== 1n) {
    const simp = `${v} = ${pmTex(P, Q, m, R)}`;
    steps.push({
      title: 'Simplify',
      frames: [[{ id, tex: simp, tone: 'focus' }]],
      latex: simp,
      explanation: [k !== 1n ? `$\\sqrt{${D}} = \\sqrt{${k * k}}\\sqrt{${m}} = ${k}\\sqrt{${m}}$.` : '', g !== 1n ? `Then divide the top and bottom by $${g}$.` : ''].filter(Boolean).join(' '),
      hint: `Can $\\sqrt{${D}}$ be simplified? Look for a square number that divides into $${D}$.`,
    });
  }
  return roots;
}

// ─── Expressions ────────────────────────────────────────────────────────────

function expandExpression(stmt: Statement, v: string): QuadraticSolution {
  const ws = Workspace.fromStatement(stmt, v);
  const start = ws.line();
  const steps: Step[] = [];
  const twoBrackets = /\\right\)\s*\\left\(/.test(nodeToLatex(stmt.parts[0])) || stmt.parts[0].type === 'pow';
  const expanded = ws.expand();
  if (expanded) {
    push(steps, expanded, {
      title: 'Expand the brackets',
      explanation: twoBrackets
        ? 'Multiply **each** term in the first bracket by **each** term in the second. That gives four terms.'
        : 'Multiply each term inside the bracket by what is outside it.',
      hint: twoBrackets ? 'First × first, first × second, second × first, second × second.' : 'Multiply out the bracket.',
    });
  }
  const collected = ws.collect();
  if (collected) {
    push(steps, collected, { title: 'Collect like terms', explanation: 'Slide the matching terms together, then add them up.', hint: 'Which terms are the same kind?' });
  }
  const answer = ws.latex();
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  const poly = Poly.fromNode(stmt.parts[0], v);
  return { kind: 'expand', variable: v, question: statementToLatex(stmt), start, steps, answer, roots: [], poly: poly.degree === 2 ? poly : null };
}

function factoriseExpression(stmt: Statement, v: string): QuadraticSolution {
  const ws = Workspace.fromStatement(stmt, v);
  const start = ws.line();
  const steps: Step[] = [];
  simplify(ws, steps);
  const poly = Poly.fromTerms(ws.terms(0).map((t) => ({ coef: t.coef, deg: t.deg })));
  const coefs = [2, 1, 0].map((d) => poly.coef(d));
  if (coefs.some((c) => !c.isInteger())) throw new QuadraticError('Factorising only works with whole-number coefficients for now.');
  let [a, b, c] = coefs.map((f) => f.n);
  let current = ws.line();
  let outside = '';

  const g0 = gcd(gcd(a, b), c);
  const g = a < 0n ? -g0 : g0;
  if (g !== 1n) {
    [a, b, c] = [a / g, b / g, c / g];
    outside = g === -1n ? '-' : `${g}`;
    const inner = `${outside}\\left(${linTex2(a, b, c, v)}\\right)`;
    const line: Line = [{ id: current[0].id, tex: inner, tone: 'new' }];
    steps.push({
      title: g === -1n ? 'Take out $-1$' : `Take out the common factor $${g}$`,
      frames: [line],
      latex: inner,
      explanation: g === -1n ? `This makes the $${v}^2$ term positive inside the bracket.` : `Every term is a multiple of $${g}$.`,
      hint: 'Is there a number that divides into every term?',
    });
    current = [
      { id: current[0].id, tex: termTex(Fraction.of(a), 2, v, true) },
      { id: current[1]?.id ?? 'b', tex: termTex(Fraction.of(b), 1, v, false) },
      { id: current[2]?.id ?? 'c', tex: termTex(Fraction.of(c), 0, v, false) },
    ].filter((t) => !t.tex.match(/^[+-]? ?0/));
  }
  const wrap = (body: string) => (outside ? `${outside}${body}` : body);
  const D = b * b - 4n * a * c;
  const s = D >= 0n ? isqrt(D) : -1n;
  let answer: string;
  let pairSearch: PairSearch | undefined;
  let pairStep: number | undefined;

  if (c === 0n) {
    answer = wrap(`${v}\\left(${linTex(a, b, v)}\\right)`);
    steps.push({ title: `Take out $${v}$`, frames: [[{ id: current[0].id, tex: answer, tone: 'new' }]], latex: answer, explanation: `Both terms contain $${v}$.`, hint: `What do both terms have in common?` });
  } else if (b === 0n && c < 0n && isqrt(a) ** 2n === a && isqrt(-c) ** 2n === -c) {
    const [ra, rc] = [isqrt(a), isqrt(-c)];
    answer = wrap(`\\left(${linTex(ra, rc, v)}\\right)\\left(${linTex(ra, -rc, v)}\\right)`);
    steps.push({
      title: 'Difference of two squares',
      frames: [[{ id: current[0].id, tex: answer, tone: 'new' }]],
      latex: answer,
      explanation: `$${linTex2(a, 0n, c, v)} = ${termTex(Fraction.of(ra), 1, v, true)}^2 - ${rc}^2$, and $A^2 - B^2 = (A + B)(A - B)$.`,
      hint: 'Both terms are square numbers, with a minus between them.',
      tone: 'key',
    });
  } else if (s >= 0n && s * s === D) {
    const sub: Step[] = [];
    const tokens: Line = [...current, { id: 'rel-eq', tex: '=' }, { id: 'zero', tex: '0' }];
    const res = factoriseSteps(sub, tokens, a, b, c, v);
    pairSearch = res.pairSearch;
    pairStep = steps.length + res.pairStep;
    // Expressions have no "= 0": strip it from each frame
    for (const st of sub) {
      st.frames = st.frames?.map((f) => f.filter((t) => t.id !== 'rel-eq' && t.id !== 'zero'));
      if (st.frames) st.latex = lineLatex(st.frames[st.frames.length - 1]);
      steps.push(st);
    }
    answer = wrap(res.factors.map((f) => `\\left(${linTexF(f.a, f.b, v)}\\right)`).join(''));
  } else {
    steps.push({
      title: "It doesn't factorise",
      latex: current.map((t) => t.tex).join(' '),
      explanation: `No two whole numbers multiply to $${a * c}$ and add to $${b}$, so it doesn't factorise into brackets with whole numbers. To solve it $= 0$, you'd use the quadratic formula.`,
      tone: 'warning',
    });
    answer = wrap(outside ? `\\left(${linTex2(a, b, c, v)}\\right)` : linTex2(a, b, c, v));
  }
  steps.push({ title: 'Answer', latex: answer, tone: 'result', explanation: 'Expand your brackets to check you get back to the start.' });
  return { kind: 'factorise', variable: v, question: statementToLatex(stmt), start, steps, answer, roots: [], poly, pairSearch, pairStep };
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function lineStep(_from: Line, to: Line, step: Omit<Step, 'frames' | 'latex'>): Step {
  return { ...step, frames: [to], latex: lineLatex(to) };
}

const lastLine = (steps: Step[]): Line => {
  const f = steps[steps.length - 1].frames;
  return f ? f[f.length - 1] : [];
};

const eqZero = (current: Line): Line => {
  const i = current.findIndex((t) => t.tex === '=');
  return i >= 0 ? current.slice(i) : [];
};

export function isqrt(n: bigint): bigint {
  if (n < 0n) throw new RangeError('negative');
  if (n < 2n) return n;
  let x = BigInt(Math.floor(Math.sqrt(Number(n))));
  while (x * x > n) x--;
  while ((x + 1n) * (x + 1n) <= n) x++;
  return x;
}

/** √n = k√m with m square-free. */
export function simplifySqrt(n: bigint): [bigint, bigint] {
  let k = 1n;
  let m = n;
  for (let f = 2n; f * f <= m; f++) {
    while (m % (f * f) === 0n) {
      m /= f * f;
      k *= f;
    }
  }
  return [k, m];
}

function sqrtFraction(f: Fraction) {
  // √(n/d) = √(n·d)/d
  const [k, m] = simplifySqrt(f.n * f.d);
  const d = f.d;
  const g = gcd(k, d);
  const [K, D] = [k / g, d / g];
  const tex = m === 1n ? Fraction.of(K, D).toLatex() : `${D === 1n ? '' : '\\frac{'}${K === 1n ? '' : K}\\sqrt{${m}}${D === 1n ? '' : `}{${D}}`}`;
  return { tex, root: (sign: bigint): Root => (m === 1n ? { p: sign * K, q: 0n, m: 1n, r: D } : { p: 0n, q: sign * K, m, r: D }) };
}

function findPair(product: bigint, sum: bigint): [bigint, bigint] | null {
  const D = sum * sum - 4n * product;
  if (D < 0n) return null;
  const s = isqrt(D);
  if (s * s !== D) return null;
  return [(sum - s) / 2n, (sum + s) / 2n].sort((x, y) => (x < y ? -1 : 1)).reverse() as [bigint, bigint];
}

/** Factor pairs of n (with signs), for the pair-search visual. */
export function factorPairs(n: bigint): [bigint, bigint][] {
  const out: [bigint, bigint][] = [];
  const abs = n < 0n ? -n : n;
  if (abs === 0n) return out;
  for (let d = 1n; d * d <= abs; d++) {
    if (abs % d) continue;
    const e = abs / d;
    if (n > 0n) out.push([d, e], [-d, -e]);
    else out.push([d, -e], [-d, e]);
    if (out.length >= 16) break;
  }
  return out;
}

const rational = (f: Fraction): Root => ({ p: f.n, q: 0n, m: 1n, r: f.d });
export const isRational = (r: Root) => r.q === 0n || r.m === 1n;

export function rootValue(r: Root): number {
  return (Number(r.p) + Number(r.q) * Math.sqrt(Number(r.m))) / Number(r.r);
}

export function rootDecimal(r: Root): string {
  return rootValue(r).toFixed(2);
}

export function rootTex(r: Root): string {
  if (isRational(r)) return Fraction.of(r.p + r.q * (r.m === 1n ? 1n : 0n), r.r).toLatex();
  return pmTex(r.p, r.q, r.m, r.r, true);
}

function pmTex(P: bigint, Q: bigint, m: bigint, R: bigint, single = false): string {
  const surd = `${(Q < 0n ? -Q : Q) === 1n ? '' : Q < 0n ? -Q : Q}\\sqrt{${m}}`;
  const sign = single ? (Q < 0n ? '-' : '+') : '\\pm';
  const top = P === 0n ? `${single && Q < 0n ? '-' : single ? '' : '\\pm '}${surd}` : `${P} ${sign} ${surd}`;
  return R === 1n ? top : `\\frac{${top}}{${R}}`;
}

function uniqueRoots(roots: Root[]): Root[] {
  const seen = new Set<string>();
  return roots
    .filter((r) => {
      const k = `${r.p}/${r.q}/${r.m}/${r.r}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((x, y) => rootValue(x) - rootValue(y));
}

const paren = (n: bigint) => (n < 0n ? `(${n})` : `${n}`);
const sgn = (n: bigint) => (n < 0n ? `- ${-n}` : `+ ${n}`);
const linTex = (a: bigint, b: bigint, v: string) => linTexF(Fraction.of(a), Fraction.of(b), v);
function linTexF(a: Fraction, b: Fraction, v: string): string {
  return Poly.fromTerms([
    { coef: a, deg: 1 },
    { coef: b, deg: 0 },
  ]).toLatex(v);
}
const linTex2 = (a: bigint, b: bigint, c: bigint, v: string) =>
  Poly.fromTerms([
    { coef: Fraction.of(a), deg: 2 },
    { coef: Fraction.of(b), deg: 1 },
    { coef: Fraction.of(c), deg: 0 },
  ]).toLatex(v);
