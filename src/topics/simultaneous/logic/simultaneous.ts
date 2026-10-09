import type { Node, Statement } from '@/core/math/ast';
import { variablesIn } from '@/core/math/ast';
import { Fraction, lcm } from '@/core/math/fraction';
import { nodeToLatex } from '@/core/math/latex';
import { NonLinearError, evaluate } from '@/core/math/linear';
import { collectTerms, isConstMono, monoDegree, multiTerms } from '@/core/math/multi';
import { ParseError, parseStatement } from '@/core/math/parser';
import type { CheckResult, Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';
import { solveParsed } from '@/topics/inequalities/logic/solve';

export class SimultaneousError extends Error {
  name = 'SimultaneousError';
}

/** a·v1 + b·v2 = c */
export interface StdEq {
  a: Fraction;
  b: Fraction;
  c: Fraction;
}

export interface SimultaneousSolution {
  vars: [string, string];
  method: 'elimination' | 'substitution';
  question: string;
  start: Line;
  steps: Step[];
  /** The two lines, for drawing. */
  equations: [StdEq, StdEq];
  solution: { kind: 'unique'; x: Fraction; y: Fraction } | { kind: 'none' } | { kind: 'infinite' };
  answer: string;
}

/** Split "2x + 3y = 13, x - y = 4" (or "… and …", or two lines) into two equations. */
export function splitSystem(input: string): string[] | null {
  const parts = input
    .split(/[,;\n]|\band\b/i)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length !== 2 || !parts.every((p) => /=/.test(p) && !/[<>≤≥]/.test(p))) return null;
  return parts;
}

export function solveSimultaneous(input: string): SimultaneousSolution {
  const texts = splitSystem(input);
  if (!texts) throw new SimultaneousError('Type two equations separated by a comma, like 2x + 3y = 13, x - y = 4.');
  let stmts: Statement[];
  try {
    stmts = texts.map((t) => parseStatement(t));
  } catch (e) {
    if (e instanceof ParseError) throw new SimultaneousError(e.message);
    throw e;
  }
  if (stmts.some((s) => s.ops.length !== 1 || s.ops[0] !== '=')) throw new SimultaneousError('Each equation needs exactly one "=".');
  const all = new Set<string>();
  stmts.forEach((s) => s.parts.forEach((p) => variablesIn(p, all)));
  if (all.size !== 2) throw new SimultaneousError(all.size < 2 ? 'Simultaneous equations need two letters, like x and y.' : 'Use just two letters.');
  const vars = [...all].sort() as [string, string];
  const [v1, v2] = vars;

  let eqs: [StdEq, StdEq];
  try {
    eqs = stmts.map((s) => standardForm(s, v1, v2)) as [StdEq, StdEq];
  } catch (e) {
    if (e instanceof NonLinearError) throw new SimultaneousError(`${e.message} Only straight-line (linear) equations are supported.`);
    throw e;
  }

  const question = `\\begin{aligned} ${stmts.map((s, i) => `${nodeToLatex(s.parts[0])} &= ${nodeToLatex(s.parts[1])} && (${i + 1})`).join(' \\\\ ')} \\end{aligned}`;
  const start: Line = [{ id: 'system', tex: question }];
  const steps: Step[] = [];

  const det = eqs[0].a.mul(eqs[1].b).sub(eqs[1].a.mul(eqs[0].b));
  const answerOf = (x: Fraction, y: Fraction) => `${v1} = ${x.toLatex()}, \\quad ${v2} = ${y.toLatex()}`;
  if (det.isZero()) {
    const same = eqs[0].a.mul(eqs[1].c).eq(eqs[1].a.mul(eqs[0].c)) && eqs[0].b.mul(eqs[1].c).eq(eqs[1].b.mul(eqs[0].c));
    steps.push({
      title: same ? 'They are the same line' : 'The lines are parallel',
      latex: question,
      explanation: same
        ? 'One equation is just a multiple of the other, so every point on the line works: there are infinitely many solutions.'
        : 'The equations have the same gradient but different intercepts, so the lines never meet: there is no solution.',
      tone: 'warning',
    });
    return { vars, method: 'elimination', question, start, steps, equations: eqs, solution: same ? { kind: 'infinite' } : { kind: 'none' }, answer: same ? '\\text{infinitely many}' : '\\text{no solution}' };
  }
  const x = eqs[0].c.mul(eqs[1].b).sub(eqs[1].c.mul(eqs[0].b)).div(det);
  const y = eqs[0].a.mul(eqs[1].c).sub(eqs[1].a.mul(eqs[0].c)).div(det);

  const isolated = stmts.findIndex((s) => isolatedVar(s) !== null);
  const method = isolated >= 0 ? 'substitution' : 'elimination';
  if (method === 'substitution') substitutionSteps(stmts, isolated, steps);
  else eliminationSteps(stmts, eqs, vars, steps);

  // Check in the other equation
  const env = { [v1]: x, [v2]: y };
  const checkIdx = method === 'substitution' ? 1 - isolated : 1;
  const s = stmts[checkIdx];
  const sub = (n: Node) => nodeToLatex(substituteVars(n, env));
  steps.push({
    title: `Check in equation (${checkIdx + 1})`,
    latex: `${sub(s.parts[0])} = ${evaluate(s.parts[0], env).toLatex()} \\quad \\checkmark`,
    explanation: `Both values make equation (${checkIdx + 1}) true too, so the answer is right.`,
    hint: 'Put both values into the equation you did not use. Does it work?',
    tone: 'key',
  });
  const answer = answerOf(x, y);
  steps.push({ title: 'Answer', latex: answer, tone: 'result', explanation: `The two lines cross at $(${x.toLatex()}, ${y.toLatex()})$.` });
  return { vars, method, question, start, steps, equations: eqs, solution: { kind: 'unique', x, y }, answer };
}

function standardForm(s: Statement, v1: string, v2: string): StdEq {
  const terms = collectTerms([...multiTerms(s.parts[0]), ...multiTerms(s.parts[1]).map((t) => ({ ...t, coef: t.coef.neg() }))]);
  if (terms.some((t) => monoDegree(t.mono) > 1)) throw new NonLinearError('This has a squared term or two letters multiplied together.');
  const coef = (v: string | null) => terms.filter((t) => (v ? t.mono[v] === 1 : isConstMono(t.mono))).reduce((a, t) => a.add(t.coef), Fraction.ZERO);
  return { a: coef(v1), b: coef(v2), c: coef(null).neg() };
}

/** "y = 2x + 1" → "y" (a letter on its own on one side, not on the other). */
function isolatedVar(s: Statement): { name: string; side: 0 | 1 } | null {
  for (const side of [0, 1] as const) {
    const n = s.parts[side];
    if (n.type === 'var' && !variablesIn(s.parts[1 - side]).has(n.name)) return { name: n.name, side };
  }
  return null;
}

function substituteVars(node: Node, env: Record<string, Fraction>): Node {
  const rec = (n: Node): Node => {
    switch (n.type) {
      case 'var': {
        const v = env[n.name];
        if (!v) return n;
        const mag = v.abs();
        const num: Node = mag.isInteger() ? { type: 'num', value: mag, raw: mag.toString() } : { type: 'div', left: { type: 'num', value: Fraction.of(mag.n), raw: `${mag.n}` }, right: { type: 'num', value: Fraction.of(mag.d), raw: `${mag.d}` } };
        return { type: 'group', inner: v.isNegative() ? { type: 'neg', arg: num } : num };
      }
      case 'num':
        return n;
      case 'neg':
        return { type: 'neg', arg: rec(n.arg) };
      case 'group':
        return { type: 'group', inner: rec(n.inner) };
      case 'pow':
        return { type: 'pow', base: rec(n.base), exp: rec(n.exp) };
      default:
        return { ...n, left: rec(n.left), right: rec(n.right) } as Node;
    }
  };
  return rec(node);
}

const replaceVar = (node: Node, name: string, by: Node): Node => {
  const rec = (n: Node): Node => {
    switch (n.type) {
      case 'var':
        return n.name === name ? { type: 'group', inner: by } : n;
      case 'num':
        return n;
      case 'neg':
        return { type: 'neg', arg: rec(n.arg) };
      case 'group':
        return { type: 'group', inner: rec(n.inner) };
      case 'pow':
        return { type: 'pow', base: rec(n.base), exp: rec(n.exp) };
      default:
        return { ...n, left: rec(n.left), right: rec(n.right) } as Node;
    }
  };
  return rec(node);
};

/** Solve a one-letter equation with the full animated working, skipping its own "Answer" step. */
function solveOneLetter(stmt: Statement, v: string, steps: Step[], intro: Omit<Step, 'frames' | 'latex'>): Fraction {
  const sol = solveParsed(stmt, v);
  steps.push({ ...intro, frames: [sol.start], latex: lineLatex(sol.start) });
  steps.push(...sol.steps.slice(0, -1));
  if (sol.set.kind !== 'interval' || !sol.set.lower) throw new SimultaneousError('Something went wrong solving that.');
  return sol.set.lower.value;
}

// ─── Elimination ────────────────────────────────────────────────────────────

const cellTerm = (c: Fraction, v: string, first: boolean) => {
  if (c.isZero()) return { op: '', term: '' };
  const mag = c.abs().eq(1) ? v : `${c.abs().toLatex()}${v}`;
  if (first) return { op: '', term: (c.isNegative() ? '-' : '') + mag };
  return { op: c.isNegative() ? '-' : '+', term: mag };
};

/** One row of the column layout: [sign] ax & op & by & = & c & (label) */
function row(eq: StdEq, vars: [string, string], label: string, opts: { lead?: string; colour?: string; strike?: 'a' | 'b' } = {}): string {
  const A = cellTerm(eq.a, vars[0], true);
  const B = cellTerm(eq.b, vars[1], eq.a.isZero());
  const cls = (tex: string, which: 'a' | 'b') => (opts.strike === which && tex ? `\\htmlClass{text-bad}{${tex}}` : tex);
  const body = `${opts.lead ?? ''} & ${cls(A.term, 'a')} & ${B.op} & ${cls(B.term, 'b')} & = & ${eq.c.toLatex()} & ${label}`;
  return opts.colour ? body.split(' & ').map((c) => (c.trim() ? `\\htmlClass{${opts.colour}}{${c}}` : c)).join(' & ') : body;
}
const table = (rows: string[], hlineBefore?: number) =>
  `\\begin{array}{rrcrcrl} ${rows.map((r, i) => (hlineBefore === i ? `\\hline ${r}` : r)).join(' \\\\ ')} \\end{array}`;
const scale = (e: StdEq, k: Fraction): StdEq => ({ a: e.a.mul(k), b: e.b.mul(k), c: e.c.mul(k) });

function eliminationSteps(stmts: Statement[], eqs: [StdEq, StdEq], vars: [string, string], steps: Step[]) {
  const [v1, v2] = vars;
  const lbl = (n: number | string) => `\\quad (${n})`;
  let [e1, e2] = eqs;

  // Already in ax + by = c form?
  const standard = stmts.every((s) => {
    const r = multiTerms(s.parts[1]);
    return r.every((t) => isConstMono(t.mono)) && multiTerms(s.parts[0]).every((t) => monoDegree(t.mono) === 1);
  });
  if (!standard) {
    const t = table([row(e1, vars, lbl(1)), row(e2, vars, lbl(2))]);
    steps.push({
      title: `Rearrange both into the form $a${v1} + b${v2} = c$`,
      frames: [[{ id: 'system', tex: t }]],
      latex: t,
      explanation: `Line up the $${v1}$ terms, the $${v2}$ terms and the numbers in columns.`,
      hint: 'Get the letters on the left and the number on the right.',
    });
  }

  // Which letter to eliminate: matching sizes first, otherwise the smaller LCM
  const sizeMatch = (k: 'a' | 'b') => e1[k].abs().eq(e2[k].abs()) && !e1[k].isZero();
  const cost = (k: 'a' | 'b') => (e1[k].isZero() || e2[k].isZero() ? Infinity : Number(lcm(e1[k].abs().n * e2[k].abs().d, e2[k].abs().n * e1[k].abs().d)));
  const k: 'a' | 'b' = sizeMatch('a') ? 'a' : sizeMatch('b') ? 'b' : cost('a') <= cost('b') ? 'a' : 'b';
  const elim = k === 'a' ? v1 : v2;
  const keep = k === 'a' ? v2 : v1;

  let l1 = '(1)';
  let l2 = '(2)';
  if (!sizeMatch(k)) {
    const target = Fraction.of(lcm(e1[k].abs().n, e2[k].abs().n));
    const m1 = target.div(e1[k].abs());
    const m2 = target.div(e2[k].abs());
    const changes: string[] = [];
    if (!m1.eq(1)) {
      e1 = scale(e1, m1);
      changes.push(`(1) by $${m1.toLatex()}$`);
      l1 = '(3)';
    }
    if (!m2.eq(1)) {
      e2 = scale(e2, m2);
      changes.push(`(2) by $${m2.toLatex()}$`);
      l2 = m1.eq(1) ? '(3)' : '(4)';
    }
    const t = table([row(e1, vars, lbl(l1.slice(1, -1)), { colour: m1.eq(1) ? undefined : 'text-accent' }), row(e2, vars, lbl(l2.slice(1, -1)), { colour: m2.eq(1) ? undefined : 'text-accent' })]);
    steps.push({
      title: `Multiply ${changes.join(' and ')}`,
      frames: [[{ id: 'system', tex: t, tone: 'new' }]],
      latex: t,
      explanation: `Now both equations have $${target.toLatex()}${elim}$ (ignoring the sign), so the $${elim}$ terms can be cancelled out. Multiply **every** term, including the number on the right.`,
      hint: `Make the number of $${elim}$s the same in both equations.`,
    });
  }

  const sameSign = e1[k].sign() === e2[k].sign();
  const combined: StdEq = sameSign ? { a: e1.a.sub(e2.a), b: e1.b.sub(e2.b), c: e1.c.sub(e2.c) } : { a: e1.a.add(e2.a), b: e1.b.add(e2.b), c: e1.c.add(e2.c) };
  const strike = k;
  const before = table([row(e1, vars, lbl(l1.slice(1, -1)), { strike }), row(e2, vars, lbl(l2.slice(1, -1)), { lead: sameSign ? '-' : '+', strike })]);
  const after = table([row(e1, vars, lbl(l1.slice(1, -1)), { strike }), row(e2, vars, lbl(l2.slice(1, -1)), { lead: sameSign ? '-' : '+', strike }), row(combined, vars, '', { colour: 'text-accent' })], 2);
  steps.push({
    title: sameSign ? `Subtract to eliminate $${elim}$` : `Add to eliminate $${elim}$`,
    frames: [[{ id: 'system', tex: before }], [{ id: 'system', tex: after }]],
    latex: after,
    explanation: sameSign
      ? `The $${elim}$ terms have the **same** sign, so subtract one equation from the other: "Same Signs Subtract". Take away each column.`
      : `The $${elim}$ terms have **different** signs, so add the equations. They cancel out.`,
    hint: `Look at the signs of the $${elim}$ terms. Same signs: subtract. Different signs: add.`,
    tone: 'key',
  });

  // Solve the one-letter equation that's left
  const c = k === 'a' ? combined.b : combined.a;
  const oneLetter: Statement = {
    parts: [termNode(c, keep), numNode(combined.c)],
    ops: ['='],
  };
  const value = solveOneLetter(oneLetter, keep, steps, {
    title: `Solve for $${keep}$`,
    explanation: `Only $${keep}$ is left, so this is an ordinary equation.`,
    hint: `Solve this for $${keep}$.`,
  });

  // Substitute back into the simpler original equation
  const which = [0, 1].sort((i, j) => coefSize(eqs[i]) - coefSize(eqs[j]))[0];
  const back: Statement = { parts: stmts[which].parts.map((p) => replaceVar(p, keep, valueNode(value))), ops: ['='] };
  solveOneLetter(back, elim, steps, {
    title: `Substitute $${keep} = ${value.toLatex()}$ into equation (${which + 1})`,
    explanation: `Put the value you found back into one of the original equations, then solve for $${elim}$.`,
    hint: `Replace $${keep}$ with $${value.toLatex()}$ in either original equation.`,
  });
}

const coefSize = (e: StdEq) => e.a.abs().add(e.b.abs()).add(e.c.abs()).toNumber();
const numNode = (f: Fraction): Node => (f.isNegative() ? { type: 'neg', arg: numNode(f.neg()) } : f.isInteger() ? { type: 'num', value: f, raw: f.toString() } : { type: 'div', left: { type: 'num', value: Fraction.of(f.n), raw: `${f.n}` }, right: { type: 'num', value: Fraction.of(f.d), raw: `${f.d}` } });
const valueNode = (f: Fraction): Node => numNode(f);
function termNode(c: Fraction, v: string): Node {
  const vn: Node = { type: 'var', name: v };
  if (c.eq(1)) return vn;
  if (c.eq(-1)) return { type: 'neg', arg: vn };
  const mag = c.abs();
  const body: Node = mag.isInteger() ? { type: 'mul', left: { type: 'num', value: mag, raw: mag.toString() }, right: vn, implicit: true } : { type: 'div', left: { type: 'mul', left: { type: 'num', value: Fraction.of(mag.n), raw: `${mag.n}` }, right: vn, implicit: true }, right: { type: 'num', value: Fraction.of(mag.d), raw: `${mag.d}` } };
  return c.isNegative() ? { type: 'neg', arg: body } : body;
}

// ─── Substitution ───────────────────────────────────────────────────────────

function substitutionSteps(stmts: Statement[], isolated: number, steps: Step[]) {
  const iso = isolatedVar(stmts[isolated])!;
  const expr = stmts[isolated].parts[1 - iso.side];
  const otherIdx = 1 - isolated;
  const other = stmts[otherIdx];
  const all = new Set<string>();
  other.parts.forEach((p) => variablesIn(p, all));
  const remaining = [...variablesIn(expr)].find((v) => v !== iso.name) ?? [...all].find((v) => v !== iso.name)!;
  const subbed: Statement = { parts: other.parts.map((p) => replaceVar(p, iso.name, expr)), ops: ['='] };
  const value = solveOneLetter(subbed, remaining, steps, {
    title: `Substitute $${iso.name} = ${nodeToLatex(expr)}$ into equation (${otherIdx + 1})`,
    explanation: `Equation (${isolated + 1}) tells you what $${iso.name}$ equals, so swap it in. Keep the brackets!`,
    hint: `Replace $${iso.name}$ in the other equation with what it equals.`,
    tone: 'key',
  });
  const env = { [remaining]: value };
  const shown = nodeToLatex(substituteVars(expr, env));
  const result = evaluate(expr, env);
  steps.push({
    title: `Find $${iso.name}$`,
    frames: [
      [{ id: 'lhs', tex: `${iso.name} =` }, { id: 'rhs', tex: shown, tone: 'new' }],
      [{ id: 'lhs', tex: `${iso.name} =` }, { id: 'rhs', tex: result.toLatex(), tone: 'merge' }],
    ],
    latex: `${iso.name} = ${result.toLatex()}`,
    explanation: `Put $${remaining} = ${value.toLatex()}$ into equation (${isolated + 1}).`,
    hint: `Use equation (${isolated + 1}) with $${remaining} = ${value.toLatex()}$.`,
  });
}

// ─── Checking answers ───────────────────────────────────────────────────────

export function checkSimultaneous(input: string, sol: SimultaneousSolution): CheckResult {
  const text = input.trim().replace(/[−–]/g, '-');
  if (!text) return { status: 'invalid', message: 'Type your answer, like x = 5, y = 1.' };
  if (sol.solution.kind !== 'unique') {
    const none = /no solution|none|parallel/i.test(text);
    const inf = /infinite|many|all/i.test(text);
    if ((sol.solution.kind === 'none' && none) || (sol.solution.kind === 'infinite' && inf)) return { status: 'correct', message: 'Correct!' };
    return { status: 'incorrect', message: 'Look at the gradients of the two lines.' };
  }
  const found: Record<string, Fraction> = {};
  for (const m of text.matchAll(/([a-z])\s*=\s*(-?\d+(?:\.\d+)?(?:\/\d+)?)/gi)) found[m[1]] = Fraction.parse(m[2]);
  const [v1, v2] = sol.vars;
  if (!found[v1] || !found[v2]) return { status: 'invalid', message: `Give both values, like ${v1} = 5, ${v2} = 1.` };
  const ok1 = found[v1].eq(sol.solution.x);
  const ok2 = found[v2].eq(sol.solution.y);
  if (ok1 && ok2) return { status: 'correct', message: 'Correct! Both values.' };
  if (found[v1].eq(sol.solution.y) && found[v2].eq(sol.solution.x)) return { status: 'incorrect', message: `Those numbers are right but swapped round: which is $${v1}$ and which is $${v2}$?` };
  if (ok1 || ok2) return { status: 'partial', message: `$${ok1 ? v1 : v2}$ is right. Check $${ok1 ? v2 : v1}$ by substituting back in.` };
  return { status: 'incorrect', message: 'Not quite. Check both values in both equations.' };
}
