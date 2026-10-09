import type { RelOp, Statement } from '@/core/math/ast';
import { variablesIn } from '@/core/math/ast';
import { Workspace } from '@/core/algebra/workspace';
import { push, simplify } from '@/core/algebra/simplify';
import type { Fraction } from '@/core/math/fraction';
import { REL_LATEX, statementToLatex } from '@/core/math/latex';
import { NonLinearError } from '@/core/math/linear';
import { polyTerms, termTex } from '@/core/math/poly';
import { ParseError, parseStatement } from '@/core/math/parser';
import type { Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';
import { ALL, EMPTY, describeSet, interval, setToLatex } from './solutionSet';
import type { Rel, SolutionSet } from './types';
import { pointsLeft } from './types';

export class InequalityError extends Error {
  constructor(
    message: string,
    readonly position?: number,
  ) {
    super(message);
    this.name = 'InequalityError';
  }
}

export interface InequalitySolution {
  kind: 'single' | 'double' | 'equation';
  variable: string;
  /** The question as typed, in LaTeX. */
  question: string;
  /** The question as tokens: the first frame the stage shows. */
  start: Line;
  steps: Step[];
  set: SolutionSet;
  answer: string;
  /** Whether the question used decimals (so answers are shown as decimals where exact). */
  decimals: boolean;
}

/** Parse and validate a linear equation or inequality, returning the statement and its single letter. */
export function parseInequality(input: string): { stmt: Statement; variable: string } {
  let stmt: Statement;
  try {
    stmt = parseStatement(input);
  } catch (e) {
    if (e instanceof ParseError) throw new InequalityError(e.message, e.position);
    throw e;
  }
  if (stmt.ops.length === 0) throw new InequalityError('Add a sign: =, <, >, ≤ or ≥.');
  if (stmt.ops.length > 2) throw new InequalityError('That has too many signs. Use at most two.');
  if (stmt.ops.length === 2 && stmt.ops.includes('=')) throw new InequalityError('A double inequality needs two inequality signs, like −3 < x ≤ 2.');

  const vars = new Set<string>();
  stmt.parts.forEach((p) => variablesIn(p, vars));
  if (vars.size === 0) throw new InequalityError('There is no letter to solve for. Try something like 3x − 5 < 10.');
  if (vars.size > 1) {
    throw new InequalityError(`This has more than one letter (${[...vars].sort().join(', ')}). For a graph, use x and y, like y > 2x + 1.`);
  }
  const variable = [...vars][0];

  if (stmt.ops.length === 2) {
    const [o1, o2] = stmt.ops as Rel[];
    if (pointsLeft(o1) !== pointsLeft(o2)) {
      throw new InequalityError('In a double inequality, both signs must point the same way, like −3 < x ≤ 2.');
    }
    if (variablesIn(stmt.parts[0]).size || variablesIn(stmt.parts[2]).size) {
      throw new InequalityError(`In a double inequality, the letter should only appear in the middle part.`);
    }
  }

  try {
    for (const p of stmt.parts) {
      const top = Math.max(0, ...polyTerms(p, variable).map((t) => t.deg));
      if (top > 2) {
        throw new NonLinearError(`This has ${variable} to the power ${top}. Equations and inequalities with powers above 2 aren't supported yet.`);
      }
      if (top > 1) {
        throw new NonLinearError(
          stmt.ops.includes('=') ? 'This has a squared term, so it is a quadratic.' : 'This is not linear: quadratic inequalities are not supported yet.',
        );
      }
    }
  } catch (e) {
    if (e instanceof NonLinearError) throw new InequalityError(e.message);
    throw e;
  }
  return { stmt, variable };
}

export function solveInequality(input: string): InequalitySolution {
  const { stmt, variable } = parseInequality(input);
  return solveParsed(stmt, variable, /\d?\.\d/.test(input));
}

/** Solve an already-parsed linear equation or inequality in one letter (used by other topics too). */
export function solveParsed(stmt: Statement, v: string, decimals = false): InequalitySolution {
  const ws = Workspace.fromStatement(stmt, v, { decimals });
  const start = ws.line();
  const steps: Step[] = [];
  const kind = stmt.ops.length === 2 ? 'double' : stmt.ops[0] === '=' ? 'equation' : 'single';

  const set = kind === 'double' ? solveDouble(ws, steps) : solveSingle(ws, steps, kind === 'equation');
  const opts = { decimals };
  const answer = setToLatex(set, v, opts);
  steps.push(answerStep(set, v, answer, opts, kind === 'equation'));
  return { kind, variable: v, question: statementToLatex(stmt), start, steps, set, answer, decimals };
}

// ─── Single: ax + b ? cx + d ────────────────────────────────────────────────

function solveSingle(ws: Workspace, steps: Step[], equation: boolean): SolutionSet {
  const { v } = ws;
  const opt = ws.opts;
  simplify(ws, steps);

  // Put the letter on the left if it is only on the right
  if (ws.coef(0, 1).isZero() && !ws.coef(1, 1).isZero()) {
    const before = ws.latex();
    const frames = ws.reverse();
    push(steps, frames, {
      title: `Swap the sides so $${v}$ is on the left`,
      explanation: equation
        ? `$${before}$ is the same as $${ws.latex()}$. It's just easier to read with $${v}$ on the left.`
        : `$${before}$ says exactly the same thing as $${ws.latex()}$. When you swap the sides, the sign turns round so it still points at the same side.`,
      hint: `It's easier with $${v}$ on the left-hand side.${equation ? '' : ' What happens to the sign if you swap the sides?'}`,
      tone: 'key',
    });
  }

  // Move letter terms from the right to the left
  const c = ws.coef(1, 1);
  if (!c.isZero()) {
    const term = termTex(c.abs(), 1, v, true, opt);
    push(steps, ws.addToAll([{ coef: c.neg(), deg: 1 }]), {
      title: c.isNegative() ? `Add $${term}$ to both sides` : `Subtract $${term}$ from both sides`,
      explanation: `This gets all the $${v}$ terms on the left-hand side.${equation ? '' : ' Adding or subtracting never changes the direction of the sign.'}`,
      hint: `There are $${v}$ terms on both sides. How can you remove the $${v}$ term from the right?`,
      operation: (c.isNegative() ? '+' : '-') + term,
    });
  }

  if (ws.coef(0, 1).isZero()) return constantConclusion(ws, steps);

  // Move the constant to the right
  const b = ws.coef(0, 0);
  if (!b.isZero()) {
    const mag = b.abs().toLatex(opt);
    push(steps, ws.addToAll([{ coef: b.neg(), deg: 0 }]), {
      title: b.isNegative() ? `Add $${mag}$ to both sides` : `Subtract $${mag}$ from both sides`,
      explanation: `This leaves only the $${v}$ term on the left.`,
      hint: `What could you add or subtract on both sides to get the $${v}$ term on its own?`,
      operation: (b.isNegative() ? '+' : '-') + mag,
    });
  }

  // Divide by the coefficient
  const a = ws.coef(0, 1);
  if (!a.eq(1)) {
    const before = ws.rels[0];
    const frames = ws.divideAll(a, a.isNegative() && !equation);
    steps.push(divideStep(a, before as Rel, ws.rels[0] as Rel, frames, 'both sides', ws, equation));
  }

  const k = ws.coef(1, 0);
  const r = ws.rels[0];
  if (r === '=') return interval({ value: k, inclusive: true }, { value: k, inclusive: true });
  const inclusive = r === '<=' || r === '>=';
  return r === '<' || r === '<=' ? interval(null, { value: k, inclusive }) : interval({ value: k, inclusive }, null);
}

function divideStep(a: Fraction, before: Rel, after: Rel, frames: Line[], whereText: string, ws: Workspace, equation = false): Step {
  const { v } = ws;
  const opt = ws.opts;
  const aTex = a.toLatex(opt);
  const unitFraction = a.abs().n === 1n && !a.isInteger() && !(opt.decimals && a.isTerminating());
  const multiplying = a.eq(-1) || unitFraction;
  const action = a.eq(-1)
    ? `Multiply ${whereText} by $-1$`
    : unitFraction
      ? `Multiply ${whereText} by $${a.inv().toLatex(opt)}$`
      : `Divide ${whereText} by $${aTex}$`;
  const op = a.eq(-1)
    ? '\\times(-1)'
    : unitFraction
      ? `\\times ${a.isNegative() ? `(${a.inv().toLatex(opt)})` : a.inv().toLatex(opt)}`
      : `\\div ${a.isNegative() ? `(${aTex})` : aTex}`;
  const latex = lineLatex(frames[frames.length - 1]);

  if (a.isNegative() && !equation) {
    const plural = whereText === 'both sides' ? 'sign' : 'signs';
    return {
      title: `${action} and flip the ${plural}`,
      frames,
      latex,
      explanation:
        `You are ${multiplying ? 'multiplying' : 'dividing'} by a negative number, so the inequality ${plural} must be reversed ` +
        `($${REL_LATEX[before]}$ becomes $${REL_LATEX[after]}$). ` +
        `For example $2 < 3$, but multiplying by $-1$ gives $-2 > -3$.`,
      hint: `To get $${v}$ on its own you need to divide by a negative number. What does that do to the inequality sign?`,
      tone: 'warning',
      operation: op,
    };
  }
  return {
    title: action,
    frames,
    latex,
    explanation: `This leaves $${v}$ on its own.${equation ? '' : ` ${multiplying ? 'Multiplying' : 'Dividing'} by a positive number does not change the direction of the sign.`}`,
    hint: `What do you need to ${multiplying ? 'multiply' : 'divide'} by to get $${v}$ on its own?`,
    operation: op,
  };
}

function compare(a: Fraction, rel: RelOp, b: Fraction): boolean {
  const c = a.cmp(b);
  switch (rel) {
    case '<':
      return c < 0;
    case '<=':
      return c <= 0;
    case '>':
      return c > 0;
    case '>=':
      return c >= 0;
    case '=':
      return c === 0;
  }
}

function constantConclusion(ws: Workspace, steps: Step[]): SolutionSet {
  const { v } = ws;
  const values = ws.parts.map((_, i) => ws.coef(i, 0));
  const truth = ws.rels.every((r, i) => compare(values[i], r, values[i + 1]));
  const tex = ws.latex();
  steps.push({
    title: `The $${v}$ terms cancel out`,
    latex: tex,
    frames: [ws.line()],
    explanation: truth
      ? `$${tex}$ is always true, whatever $${v}$ is. So every value of $${v}$ works.`
      : `$${tex}$ is never true, whatever $${v}$ is. So no value of $${v}$ works.`,
    hint: `What's left once the $${v}$ terms cancel? Is that statement true or false?`,
    tone: 'key',
  });
  return truth ? ALL : EMPTY;
}

// ─── Double: p < ax + b ≤ q ─────────────────────────────────────────────────

function solveDouble(ws: Workspace, steps: Step[]): SolutionSet {
  const { v } = ws;
  const opt = ws.opts;

  if (!pointsLeft(ws.rels[0] as Rel)) {
    push(steps, ws.reverse(), {
      title: 'Write it in ascending order',
      explanation: 'Reading it backwards, with the smallest part on the left, means exactly the same thing and is easier to work with.',
      hint: 'Try turning it round so the signs point to the left (< or ≤).',
      tone: 'key',
    });
  }

  simplify(ws, steps);
  if (ws.coef(1, 1).isZero()) return constantConclusion(ws, steps);

  const b = ws.coef(1, 0);
  if (!b.isZero()) {
    const mag = b.abs().toLatex(opt);
    push(steps, ws.addToAll([{ coef: b.neg(), deg: 0 }]), {
      title: b.isNegative() ? `Add $${mag}$ to all three parts` : `Subtract $${mag}$ from all three parts`,
      explanation: `Whatever you do to the middle, do to the left and right parts too. This leaves only the $${v}$ term in the middle.`,
      hint: `What could you add or subtract to leave just the $${v}$ term in the middle? Remember to do it to all three parts.`,
      operation: (b.isNegative() ? '+' : '-') + mag,
    });
  }

  const a = ws.coef(1, 1);
  if (!a.eq(1)) {
    const before = ws.rels[0] as Rel;
    const frames = ws.divideAll(a, a.isNegative());
    steps.push(divideStep(a, before, ws.rels[0] as Rel, frames, 'all three parts', ws));
    if (a.isNegative()) {
      push(steps, ws.reverse(), {
        title: 'Write it in ascending order',
        explanation: 'Turn it round so the smaller number is on the left. It means the same thing.',
        hint: 'The signs now point the other way. Can you rewrite it with the smallest number first?',
        tone: 'key',
      });
    }
  }

  return interval(
    { value: ws.coef(0, 0), inclusive: ws.rels[0] === '<=' },
    { value: ws.coef(2, 0), inclusive: ws.rels[1] === '<=' },
  );
}

// ─── The final step ─────────────────────────────────────────────────────────

function answerStep(set: SolutionSet, v: string, answer: string, opt: { decimals?: boolean }, equation: boolean): Step {
  let numberLine = '';
  if (set.kind === 'interval' && !equation) {
    const circle = (inc: boolean, x: Fraction) =>
      `${inc ? 'a filled circle' : 'an open circle'} at $${x.toLatex(opt)}$ (${inc ? 'included' : 'not included'})`;
    const { lower, upper } = set;
    if (lower && upper) {
      if (!lower.value.eq(upper.value)) numberLine = `On a number line: ${circle(lower.inclusive, lower.value)}, ${circle(upper.inclusive, upper.value)}, joined by a line.`;
    } else if (upper) numberLine = `On a number line: ${circle(upper.inclusive, upper.value)} with an arrow pointing left.`;
    else if (lower) numberLine = `On a number line: ${circle(lower.inclusive, lower.value)} with an arrow pointing right.`;
  }
  const hasBoundary = set.kind === 'interval' && (set.lower !== null || set.upper !== null);
  const solvedEquation = equation && set.kind === 'interval' && set.lower && set.upper;
  return {
    title: 'Answer',
    latex: answer,
    explanation: solvedEquation
      ? `Check it: put $${v} = ${set.lower!.value.toLatex(opt)}$ back into the question and both sides should be equal.`
      : [describeSet(set, v, opt), numberLine].filter(Boolean).join(' '),
    hint: hasBoundary && !equation ? 'Is the boundary value included? That decides whether the circle is open or filled.' : undefined,
    tone: 'result',
  };
}
