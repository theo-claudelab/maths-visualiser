import { uk } from '@/core/region';
import type { Statement } from '@/core/math/ast';
import { containsNode, variablesIn } from '@/core/math/ast';
import { push, simplify } from '@/core/algebra/simplify';
import { Workspace } from '@/core/algebra/workspace';
import { Fraction } from '@/core/math/fraction';
import { statementToLatex } from '@/core/math/latex';
import { isConstMono, monoDegree, mtermTex, multiTerms } from '@/core/math/multi';
import { ParseError, parseStatement } from '@/core/math/parser';
import type { CheckResult, Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';

export class LinesError extends Error {
  name = 'LinesError';
}

export interface Pt {
  x: Fraction;
  y: Fraction;
}

/** y = mx + c, or a vertical line x = k (which has no gradient). */
export type StraightLine = { m: Fraction; c: Fraction } | { vertical: Fraction };

export type LinesKind = 'equation' | 'twoPoints' | 'pointGradient' | 'parallel' | 'perpendicular';

export interface LinesSolution {
  kind: LinesKind;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  line: StraightLine;
  /** Points given in the question. */
  points: Pt[];
  /** For parallel / perpendicular: the line we started from. */
  given?: StraightLine;
  /** Table of values, shown on the graph from step `step`. */
  table?: { xs: Fraction[]; ys: Fraction[]; step: number };
  /** Rise-over-run triangle, from step `step`. */
  triangle?: { from: Pt; run: Fraction; rise: Fraction; step: number };
  /** Step from which the y-intercept is marked. */
  interceptStep?: number;
  /** Step from which the line itself is drawn. */
  drawStep: number;
}

const NUM = String.raw`[-+]?\d+(?:\.\d+)?(?:\s*\/\s*\d+)?`;
const POINT = new RegExp(String.raw`\(\s*(${NUM})\s*,\s*(${NUM})\s*\)`, 'g');
const RELATION = /(parallel|perpendicular)\s+to\s+(?:the\s+line\s+)?(.+?)(?=\s*(?:,|\bthrough\b|\bpassing\b|\bpasses\b|\bthat\b|\bwhich\b|\bgoing\b|\band\b|\bat\b|$))/i;
const GRADIENT = new RegExp(String.raw`\b(?:gradient|slope|m)\s*(?:of|=|is|:)?\s*(${NUM})(?![\d.])`, 'i');
/** Words that mean another topic (quadratic graphs, frequency, probability…). */
const ELSEWHERE = /turning|vertex|square|minimum|maximum|frequency|probab|%|subject|simplify|expand|factori|solve/i;

const num = (s: string) => Fraction.parse(s.replace(/\s+/g, ''));
const cleanMinus = (s: string) => s.replace(/[−–]/g, '-');

export type LinesRequest =
  | { kind: 'equation'; stmt: Statement }
  | { kind: 'twoPoints'; points: [Pt, Pt] }
  | { kind: 'pointGradient'; point: Pt; m: Fraction }
  | { kind: 'parallel' | 'perpendicular'; point: Pt; stmt: Statement };

/** Work out what kind of straight-line question this is, or null if it isn't one. */
export function readLines(input: string): LinesRequest | null {
  const text = cleanMinus(input).trim();
  if (!text || ELSEWHERE.test(text)) return null;
  const points = [...text.matchAll(POINT)].map((m) => ({ x: num(m[1]), y: num(m[2]) }));

  const rel = RELATION.exec(text);
  if (rel) {
    const stmt = readEquation(rel[2]);
    if (!stmt) throw new LinesError(`I couldn't read the line "${rel[2].trim()}". Write it like y = 2x + 1.`);
    if (points.length !== 1) throw new LinesError(`Give one point the new line goes through, like "${rel[1].toLowerCase()} to y = 2x + 1 through (3, 4)".`);
    return { kind: rel[1].toLowerCase() as 'parallel' | 'perpendicular', point: points[0], stmt };
  }
  if (points.length === 2 && !/=/.test(text)) return { kind: 'twoPoints', points: [points[0], points[1]] };
  if (points.length > 2 && !/=/.test(text)) throw new LinesError('A straight line needs just two points.');
  const grad = GRADIENT.exec(text.replace(POINT, ' '));
  if (grad && points.length === 1) return { kind: 'pointGradient', point: points[0], m: num(grad[1]) };
  if (points.length) return null;

  const stmt = readEquation(text);
  return stmt ? { kind: 'equation', stmt } : null;
}

/** Pull "y = 2x + 1" (or 2y + 4x = 8, x = 3 …) out of a sentence like "draw the graph of y = 2x + 1". */
function readEquation(text: string): Statement | null {
  let t = text.replace(/\s*(?:in|into)\s+the\s+form\s+y\s*=\s*mx\s*\+\s*c\b/gi, ' ').trim();
  // Drop leading words ("find the gradient of", "draw") and trailing ones; single letters are kept, as they may be x or y
  const lead = /^\s*(?:[a-z][a-z-]+\b|[:,?.])\s*/i;
  const trail = /\s*(?:\b[a-z][a-z-]+|[:,?.!])\s*$/i;
  for (let i = 0; i < 12 && lead.test(t); i++) t = t.replace(lead, '');
  for (let i = 0; i < 12 && trail.test(t); i++) t = t.replace(trail, '');
  let stmt: Statement;
  try {
    stmt = parseStatement(t);
  } catch (e) {
    if (e instanceof ParseError) return null;
    throw e;
  }
  if (stmt.ops.length !== 1 || stmt.ops[0] !== '=') return null;
  const vars = new Set<string>();
  stmt.parts.forEach((p) => variablesIn(p, vars));
  if ([...vars].some((v) => v !== 'x' && v !== 'y')) return null;
  if (stmt.parts.some((p) => containsNode(p, (n) => n.type === 'div' && variablesIn(n.right).size > 0))) return null;
  try {
    if (stmt.parts.some((p) => multiTerms(p).some((tm) => monoDegree(tm.mono) > 1))) return null;
  } catch {
    return null;
  }
  if (vars.size === 2) return stmt;
  // Just one letter: only a bare "y = 3" or "x = -2" is a line (anything else is an ordinary equation)
  const [l, r] = stmt.parts;
  if (vars.size === 1 && l.type === 'var' && variablesIn(r).size === 0) return stmt;
  return null;
}

// ─── Building blocks ────────────────────────────────────────────────────────

/** y = mx + c from any linear equation in x and y, without showing working. */
export function lineOf(stmt: Statement): StraightLine {
  const terms = [...multiTerms(stmt.parts[0]), ...multiTerms(stmt.parts[1]).map((t) => ({ ...t, coef: t.coef.neg() }))];
  const coef = (v?: string) => terms.filter((t) => (v ? t.mono[v] === 1 : isConstMono(t.mono))).reduce((a, t) => a.add(t.coef), Fraction.ZERO);
  const [a, b, k] = [coef('x'), coef('y'), coef()];
  // ax + by + k = 0
  if (b.isZero()) {
    if (a.isZero()) throw new LinesError("That equation doesn't have x or y left in it, so it isn't a line.");
    return { vertical: k.neg().div(a) };
  }
  return { m: a.neg().div(b), c: k.neg().div(b) };
}

export function lineTex(l: StraightLine): string {
  if ('vertical' in l) return `x = ${l.vertical.toLatex()}`;
  return `y = ${rhsTex(l.m, l.c)}`;
}

function rhsTex(m: Fraction, c: Fraction): string {
  const parts: string[] = [];
  if (!m.isZero()) parts.push(m.isInteger() || m.abs().eq(1) ? mtermTex(m, { x: 1 }, true) : `${m.isNegative() ? '-' : ''}${m.abs().toLatex()}x`);
  if (!c.isZero() || !parts.length) parts.push(mtermTex(c, {}, !parts.length));
  return parts.join(' ');
}

export const pointTex = (p: Pt) => `(${p.x.toLatex()}, ${p.y.toLatex()})`;
const paren = (f: Fraction) => (f.isNegative() ? `\\left(${f.toLatex()}\\right)` : f.toLatex());
const minus = (a: Fraction, b: Fraction) => `${a.toLatex()} - ${paren(b)}`;

export const yAt = (l: { m: Fraction; c: Fraction }, x: Fraction) => l.m.mul(x).add(l.c);

// ─── Solving ────────────────────────────────────────────────────────────────

/** American classes write y = mx + b, British ones y = mx + c. It's written with a b here, and nothing else in these is called b. */
function crossing<X>(x: X): X {
  if (!uk) return x;
  if (typeof x === 'string') return x.replace(/(?<![\\A-Za-z])b(?![A-Za-z])/g, 'c') as X;
  if (Array.isArray(x)) return x.map(crossing) as X;
  if (x && Object.getPrototypeOf(x) === Object.prototype) return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, crossing(v as unknown)])) as X;
  return x;
}

export function solveLines(input: string): LinesSolution {
  return crossing(solved(input));
}
function solved(input: string): LinesSolution {
  const req = readLines(input);
  if (!req) throw new LinesError('Type a straight line like y = 2x + 1, or two points like (1, 3) and (4, 9).');
  switch (req.kind) {
    case 'equation':
      return fromEquation(req.stmt);
    case 'twoPoints':
      return fromTwoPoints(req.points);
    case 'pointGradient':
      return fromPointGradient(req.point, req.m);
    default:
      return fromRelation(req.kind, req.stmt, req.point);
  }
}

/** y = mx + c (or anything that rearranges to it): read off m and c, make a table, draw it. */
function fromEquation(stmt: Statement): LinesSolution {
  const target = lineOf(stmt);
  const question = statementToLatex(stmt);
  if ('vertical' in target || isFlat(stmt)) return flatLine(stmt, target);

  const ws = Workspace.fromStatement(stmt, 'y');
  const start = ws.line();
  const steps: Step[] = [];
  const hasY = (t: { mono: Record<string, number> }) => (t.mono.y ?? 0) > 0;

  if (!variablesIn(stmt.parts[0]).has('y')) {
    push(steps, ws.reverse(), { title: 'Swap the sides so $y$ is on the left', explanation: 'An equation means the same either way round.' });
  }
  simplify(ws, steps);
  const rightY = ws.terms(1).filter(hasY);
  if (rightY.length) {
    const desc = rightY.map((t, i) => mtermTex(t.coef.neg(), t.mono, i === 0)).join(' ');
    push(steps, ws.addToAll(rightY.map((t) => ({ coef: t.coef.neg(), mono: t.mono }))), {
      title: 'Get the $y$ terms on the left',
      explanation: `Add $${desc}$ to both sides.`,
      hint: 'There are $y$ terms on the right. Move them over.',
      operation: desc,
    });
  }
  const leftOther = ws.terms(0).filter((t) => !hasY(t));
  if (leftOther.length) {
    const desc = leftOther.map((t, i) => mtermTex(t.coef.neg(), t.mono, i === 0)).join(' ');
    push(steps, ws.addToAll(leftOther.map((t) => ({ coef: t.coef.neg(), mono: t.mono }))), {
      title: 'Move everything else to the right',
      explanation: `Add $${desc}$ to both sides, so only $y$ is left on the left.`,
      hint: 'Which terms have no $y$? Move them to the other side.',
      operation: desc,
    });
  }
  const k = ws.coefOf(0, { y: 1 });
  if (!k.eq(1)) {
    push(steps, ws.divideAll(k, false), {
      title: `Divide both sides by $${k.toLatex()}$`,
      explanation: `That leaves $y$ on its own, in the form $y = mx + b$.`,
      hint: 'What is $y$ multiplied by? Undo it.',
      operation: `\\div ${paren(k)}`,
    });
  }
  const { m, c } = target as { m: Fraction; c: Fraction };
  const answer = lineTex(target);
  // The rearranged line, as tokens that keep the workspace's ids
  const tokens = ws.line();
  const xTerm = ws.terms(1).find((t) => t.mono.x === 1);
  const cTerm = ws.terms(1).find((t) => isConstMono(t.mono));
  const tones: Record<string, 'focus'> = {};
  if (xTerm) tones[xTerm.id] = 'focus';
  if (cTerm) tones[cTerm.id] = 'focus';

  const interceptStep = steps.length;
  steps.push({
    title: 'Read off the slope and the $y$-intercept',
    frames: [ws.line(tones)],
    latex: lineLatex(tokens),
    explanation: `In $y = mx + b$, $m$ is the **slope** and $b$ is the **$y$-intercept**. Here $m = ${m.toLatex()}$ and $b = ${c.toLatex()}$: the line crosses the $y$-axis at $(0, ${c.toLatex()})$, and ${gradientWords(m)}.`,
    hint: 'Compare it with $y = mx + b$. Which number is $m$ and which is $b$?',
    tone: 'key',
  });

  const xs = tableXs(m);
  const ys = xs.map((x) => yAt({ m, c }, x));
  const tableStep = steps.length;
  const tableTex = `\\begin{array}{c|${'c'.repeat(xs.length)}} x & ${xs.map((x) => x.toLatex()).join(' & ')} \\\\ \\hline y & ${ys.map((y) => y.toLatex()).join(' & ')} \\end{array}`;
  const sample = xs.find((x) => !x.isZero() && !x.isNegative()) ?? xs[0];
  steps.push({
    title: 'Make a table of values',
    frames: [[{ id: 'table', tex: tableTex, tone: 'new' }]],
    latex: tableTex,
    explanation: `Put each $x$ into the equation. For example, when $x = ${sample.toLatex()}$: $y = ${m.toLatex()} \\times ${paren(sample)} ${c.isNegative() ? '-' : '+'} ${c.abs().toLatex()} = ${yAt({ m, c }, sample).toLatex()}$.`,
    hint: 'Substitute each $x$ value into the equation to find $y$.',
  });
  const drawStep = steps.length;
  steps.push({
    title: 'Plot the points and join them',
    // Keep the table on stage while the line is drawn on the graph
    frames: [[{ id: 'table', tex: tableTex }]],
    latex: tableTex,
    explanation: 'The points lie in a straight line. Use a ruler and go all the way across the grid.',
    hint: 'Plot each $(x, y)$ pair from the table.',
  });
  steps.push({
    title: 'Answer',
    latex: `\\begin{gathered}\\text{slope } = ${m.toLatex()} \\\\ y\\text{-intercept } = (0, ${c.toLatex()})\\end{gathered}`,
    explanation: `The line is $${answer}$.`,
    tone: 'result',
  });
  return {
    kind: 'equation',
    question,
    start,
    steps,
    answer,
    line: target,
    points: [],
    table: { xs, ys, step: tableStep },
    triangle: { from: { x: Fraction.ZERO, y: c }, run: Fraction.of(m.d), rise: m.mul(m.d), step: interceptStep },
    interceptStep,
    drawStep,
  };
}

/** Horizontal (y = 3) and vertical (x = −2) lines. */
function isFlat(stmt: Statement): boolean {
  const vars = new Set<string>();
  stmt.parts.forEach((p) => variablesIn(p, vars));
  return vars.size === 1;
}

function flatLine(stmt: Statement, line: StraightLine): LinesSolution {
  const start: Line = [{ id: 'eq', tex: statementToLatex(stmt) }];
  const vertical = 'vertical' in line;
  const k = vertical ? line.vertical : (line as { c: Fraction }).c;
  const steps: Step[] = [
    {
      title: vertical ? 'A vertical line' : 'A horizontal line',
      frames: [[{ id: 'eq', tex: lineTex(line), tone: 'focus' }]],
      latex: lineTex(line),
      explanation: vertical
        ? `Every point on it has $x = ${k.toLatex()}$, whatever $y$ is: $(${k.toLatex()}, 0)$, $(${k.toLatex()}, 1)$, $(${k.toLatex()}, 5)$… So it goes straight up and down. Its slope can't be worked out.`
        : `Every point on it has $y = ${k.toLatex()}$, whatever $x$ is: $(0, ${k.toLatex()})$, $(1, ${k.toLatex()})$, $(5, ${k.toLatex()})$… So it goes straight across, with slope $0$.`,
      hint: vertical ? 'What do all the points with $x$ equal to this have in common?' : 'What do all the points with $y$ equal to this have in common?',
      tone: 'key',
    },
    {
      title: 'Answer',
      latex: lineTex(line),
      explanation: vertical ? `A vertical line through $${k.toLatex()}$ on the $x$-axis.` : `A horizontal line through $${k.toLatex()}$ on the $y$-axis. Slope $0$, $y$-intercept $(0, ${k.toLatex()})$.`,
      tone: 'result',
    },
  ];
  return { kind: 'equation', question: statementToLatex(stmt), start, steps, answer: lineTex(line), line, points: [], drawStep: 0, interceptStep: vertical ? undefined : 0 };
}

/** Gradient = change in y ÷ change in x, then find c. */
function fromTwoPoints([p1, p2]: [Pt, Pt]): LinesSolution {
  if (p1.x.eq(p2.x) && p1.y.eq(p2.y)) throw new LinesError('Those are the same point. A line needs two different points.');
  const start: Line = [{ id: 'q', tex: `${pointTex(p1)} \\text{ and } ${pointTex(p2)}` }];
  const steps: Step[] = [];
  if (p1.x.eq(p2.x)) {
    const line: StraightLine = { vertical: p1.x };
    steps.push({
      title: 'Both points have the same $x$',
      frames: [[{ id: 'q', tex: lineTex(line), tone: 'new' }]],
      latex: lineTex(line),
      explanation: `Both have $x = ${p1.x.toLatex()}$, so the line goes straight up and down. Its equation is $x = ${p1.x.toLatex()}$.`,
      tone: 'key',
    });
    steps.push({ title: 'Answer', latex: lineTex(line), tone: 'result' });
    return { kind: 'twoPoints', question: start[0].tex, start, steps, answer: lineTex(line), line, points: [p1, p2], drawStep: 1 };
  }
  const dy = p2.y.sub(p1.y);
  const dx = p2.x.sub(p1.x);
  const m = dy.div(dx);
  const gradStep = steps.length;
  const f1: Line = [{ id: 'm', tex: 'm' }, { id: 'eq', tex: '=' }, { id: 'frac', tex: '\\frac{\\text{change in } y}{\\text{change in } x}', tone: 'new' }];
  const f2: Line = [{ id: 'm', tex: 'm' }, { id: 'eq', tex: '=' }, { id: 'frac', tex: `\\frac{${minus(p2.y, p1.y)}}{${minus(p2.x, p1.x)}}`, tone: 'new' }];
  const f3: Line = [{ id: 'm', tex: 'm' }, { id: 'eq', tex: '=' }, { id: 'frac', tex: `\\frac{${dy.toLatex()}}{${dx.toLatex()}}` }];
  const f4: Line = [{ id: 'm', tex: 'm' }, { id: 'eq', tex: '=' }, { id: 'frac', tex: m.toLatex(), tone: 'merge' }];
  // Skip "6 / 1" and don't repeat a fraction that is already as simple as it gets
  const frames = dx.eq(1) ? [f1, f2, f4] : f3[2].tex === m.toLatex() ? [f1, f2, f3] : [f1, f2, f3, f4];
  steps.push({
    title: 'Find the slope',
    frames,
    latex: lineLatex(frames[frames.length - 1]),
    explanation: `Slope $= \\dfrac{\\text{change in } y}{\\text{change in } x}$. Going from $${pointTex(p1)}$ to $${pointTex(p2)}$, $y$ changes by $${dy.toLatex()}$ and $x$ changes by $${dx.toLatex()}$.`,
    hint: 'How far up (or down) do you go, and how far across?',
    tone: 'key',
  });
  const cStep = findC(steps, m, p1);
  const line = { m, c: p1.y.sub(m.mul(p1.x)) };
  const drawStep = steps.length;
  steps.push({ title: 'Answer', latex: lineTex(line), explanation: `Check with the other point: when $x = ${p2.x.toLatex()}$, $y = ${yAt(line, p2.x).toLatex()}$. ✓`, tone: 'result' });
  return {
    kind: 'twoPoints',
    question: start[0].tex,
    start,
    steps,
    answer: lineTex(line),
    line,
    points: [p1, p2],
    triangle: { from: p1, run: dx, rise: dy, step: gradStep },
    interceptStep: cStep,
    drawStep,
  };
}

function fromPointGradient(p: Pt, m: Fraction): LinesSolution {
  const start: Line = [{ id: 'q', tex: `m = ${m.toLatex()}, \\quad \\text{through } ${pointTex(p)}` }];
  const steps: Step[] = [];
  const cStep = findC(steps, m, p);
  const line = { m, c: p.y.sub(m.mul(p.x)) };
  const drawStep = steps.length;
  steps.push({ title: 'Answer', latex: lineTex(line), tone: 'result', explanation: `Slope $${m.toLatex()}$, crossing the $y$-axis at $(0, ${line.c.toLatex()})$.` });
  return {
    kind: 'pointGradient',
    question: start[0].tex,
    start,
    steps,
    answer: lineTex(line),
    line,
    points: [p],
    triangle: { from: p, run: Fraction.of(m.d), rise: m.mul(m.d), step: 0 },
    interceptStep: cStep,
    drawStep,
  };
}

function fromRelation(kind: 'parallel' | 'perpendicular', stmt: Statement, p: Pt): LinesSolution {
  const given = lineOf(stmt);
  const givenTex = statementToLatex(stmt);
  const start: Line = [{ id: 'q', tex: `${kind === 'parallel' ? '\\parallel' : '\\perp'} \\; ${givenTex}, \\quad \\text{through } ${pointTex(p)}` }];
  const steps: Step[] = [];
  const rearranged = lineTex(given) !== givenTex ? ` Rearranged, it is $${lineTex(given)}$.` : '';

  // Lines with no gradient: vertical, or perpendicular to horizontal
  if ('vertical' in given || (kind === 'perpendicular' && given.m.isZero())) {
    const vertical = kind === 'parallel' ? 'vertical' in given : true;
    const line: StraightLine = vertical ? { vertical: p.x } : { m: Fraction.ZERO, c: p.y };
    steps.push({
      title: vertical ? 'The new line is vertical' : 'The new line is horizontal',
      frames: [[{ id: 'q', tex: lineTex(line), tone: 'new' }]],
      latex: lineTex(line),
      explanation: vertical
        ? `$${givenTex}$ is ${'vertical' in given ? 'vertical' : 'horizontal'}, so a line ${kind} to it is vertical. Through $${pointTex(p)}$ that is $x = ${p.x.toLatex()}$.`
        : `$${givenTex}$ is vertical, so a line parallel to it is vertical too.`,
      tone: 'key',
    });
    steps.push({ title: 'Answer', latex: lineTex(line), tone: 'result' });
    return { kind, question: start[0].tex, start, steps, answer: lineTex(line), line, points: [p], given, drawStep: 1 };
  }

  const m = kind === 'parallel' ? given.m : given.m.inv().neg();
  const mTok: Line = [{ id: 'm', tex: 'm' }, { id: 'eq', tex: '=' }];
  if (kind === 'parallel') {
    const f: Line = [...mTok, { id: 'val', tex: m.toLatex(), tone: 'new' }];
    steps.push({
      title: 'Parallel lines have the same slope',
      frames: [f],
      latex: lineLatex(f),
      explanation: `The slope of $${givenTex}$ is $${given.m.toLatex()}$.${rearranged} So the new line has slope $${m.toLatex()}$ too.`,
      hint: 'What do parallel lines have in common?',
      tone: 'key',
    });
  } else {
    const f1: Line = [...mTok, { id: 'val', tex: `-\\frac{1}{${given.m.toLatex()}}`, tone: 'new' }];
    const f2: Line = [...mTok, { id: 'val', tex: m.toLatex(), tone: 'merge' }];
    steps.push({
      title: 'Perpendicular slope: flip it and change the sign',
      frames: [f1, f2],
      latex: lineLatex(f2),
      explanation: `The slope of $${givenTex}$ is $${given.m.toLatex()}$.${rearranged} Perpendicular slopes multiply to $-1$, so the new slope is $-1 \\div ${paren(given.m)} = ${m.toLatex()}$.`,
      hint: 'Perpendicular slopes multiply to make $-1$. Take the negative reciprocal.',
      tone: 'key',
    });
  }
  const cStep = findC(steps, m, p);
  const line = { m, c: p.y.sub(m.mul(p.x)) };
  const drawStep = steps.length;
  steps.push({ title: 'Answer', latex: lineTex(line), tone: 'result', explanation: `It ${kind === 'parallel' ? 'runs alongside' : 'crosses at a right angle to'} $${lineTex(given)}$ and goes through $${pointTex(p)}$.` });
  return { kind, question: start[0].tex, start, steps, answer: lineTex(line), line, points: [p], given, triangle: { from: p, run: Fraction.of(m.d), rise: m.mul(m.d), step: 0 }, interceptStep: cStep, drawStep };
}

/** Put a point into y = mx + c and solve for c. Returns the step index where c is known. */
function findC(steps: Step[], m: Fraction, p: Pt): number {
  const mx = m.mul(p.x);
  const c = p.y.sub(mx);
  const general: Line = [
    { id: 'y', tex: 'y' },
    { id: 'eq', tex: '=' },
    { id: 'mx', tex: m.isZero() ? '0x' : mtermTex(m, { x: 1 }, true) },
    { id: 'c', tex: '+ b' },
  ];
  const subbed: Line = [
    { id: 'y', tex: p.y.toLatex(), tone: 'new' },
    { id: 'eq', tex: '=' },
    { id: 'mx', tex: `${m.toLatex()} \\times ${paren(p.x)}`, tone: 'new' },
    { id: 'c', tex: '+ b' },
  ];
  const worked: Line = [
    { id: 'y', tex: p.y.toLatex() },
    { id: 'eq', tex: '=' },
    { id: 'mx', tex: mx.toLatex(), tone: 'merge' },
    { id: 'c', tex: '+ b' },
  ];
  steps.push({
    title: `Put $${pointTex(p)}$ into $y = mx + b$`,
    frames: [general, subbed, worked],
    latex: lineLatex(worked),
    explanation: `The line goes through $${pointTex(p)}$, so $y = ${p.y.toLatex()}$ when $x = ${p.x.toLatex()}$.`,
    hint: `Write $y = ${m.toLatex()}x + b$, then substitute the point.`,
  });
  const moved: Line = [
    { id: 'c', tex: 'b', tone: 'focus' },
    { id: 'eq', tex: '=' },
    { id: 'y', tex: p.y.toLatex() },
    { id: 'mx', tex: `- ${paren(mx)}`, tone: 'new' },
  ];
  const solved: Line = [
    { id: 'c', tex: 'b' },
    { id: 'eq', tex: '=' },
    { id: 'y', tex: c.toLatex(), tone: 'merge' },
  ];
  const at = steps.length;
  steps.push({
    title: 'Solve for $b$',
    frames: [moved, solved],
    latex: lineLatex(solved),
    explanation: `Subtract $${paren(mx)}$ from both sides: $b = ${minus(p.y, mx)} = ${c.toLatex()}$. That's where the line crosses the $y$-axis.`,
    hint: 'Get $b$ on its own.',
    tone: 'key',
  });
  return at;
}

function gradientWords(m: Fraction): string {
  if (m.isZero()) return 'it is flat';
  const dir = m.isNegative() ? 'down' : 'up';
  if (m.isInteger()) return `for every $1$ along, it goes ${dir} $${m.abs().toLatex()}$`;
  return `for every $${m.d}$ along, it goes ${dir} $${m.abs().n}$`;
}

/** x values for the table: −2 to 3, or multiples of the gradient's denominator so the y values come out whole. */
function tableXs(m: Fraction): Fraction[] {
  const d = Number(m.d);
  const base = d === 1 ? [-2, -1, 0, 1, 2, 3] : d <= 4 ? [-2, -1, 0, 1, 2].map((k) => k * d) : [-2, -1, 0, 1, 2, 3];
  return base.map((n) => Fraction.of(n));
}

// ─── Checking ───────────────────────────────────────────────────────────────

const sameLine = (a: StraightLine, b: StraightLine) =>
  'vertical' in a ? 'vertical' in b && a.vertical.eq(b.vertical) : !('vertical' in b) && a.m.eq(b.m) && a.c.eq(b.c);

/** Accepts an equation (y = 2x + 1, 2x − y + 1 = 0), or for "read it off" questions the gradient and intercept. */
export const checkLines = (input: string, sol: LinesSolution): CheckResult => crossing(checked(input, sol));
function checked(input: string, sol: LinesSolution): CheckResult {
  const text = cleanMinus(input).trim();
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  if (/=/.test(text) && !/^\s*(m|b|c|gradient|slope|intercept|y-intercept)\s*=/i.test(text)) {
    let user: StraightLine;
    try {
      const stmt = parseStatement(text);
      const vars = new Set<string>();
      stmt.parts.forEach((p) => variablesIn(p, vars));
      if (stmt.ops.length !== 1 || stmt.ops[0] !== '=' || [...vars].some((v) => v !== 'x' && v !== 'y')) throw new Error();
      user = lineOf(stmt);
    } catch {
      return { status: 'invalid', message: 'Write a line like y = 2x + 1.' };
    }
    if (sameLine(user, sol.line)) return { status: 'correct', message: `Correct! $${sol.answer}$.` };
    if ('vertical' in user || 'vertical' in sol.line) return { status: 'incorrect', message: 'Not quite. Check whether the line is vertical.' };
    if (user.m.eq(sol.line.m)) return { status: 'partial', message: 'The slope is right, but the $y$-intercept isn\'t. Substitute a point to find $b$.' };
    if (user.c.eq(sol.line.c)) return { status: 'partial', message: 'The $y$-intercept is right, but the slope isn\'t.' };
    return { status: 'incorrect', message: 'Not quite. Find the slope first, then $b$.' };
  }
  if ('vertical' in sol.line) return { status: 'invalid', message: `Write the line as an equation, like x = 3.` };
  const { m, c } = sol.line;
  // "m = 2, b = 1", "gradient 2 intercept (0, 1)", or just "2, 1"
  const grab = (re: RegExp) => {
    const g = re.exec(text);
    return g ? num(g[1]) : null;
  };
  let gm = grab(new RegExp(String.raw`\b(?:m|gradient|slope)\s*(?:=|is|:)?\s*(${NUM})`, 'i'));
  let gc = grab(new RegExp(String.raw`\b(?:b|c|intercept)\s*(?:=|is|:|at)?\s*(?:\(\s*0\s*,\s*)?(${NUM})`, 'i'));
  if (gm === null && gc === null) {
    const nums = [...text.matchAll(new RegExp(NUM, 'g'))].map((x) => num(x[0]));
    if (nums.length === 1) gm = nums[0];
    else if (nums.length === 2) [gm, gc] = nums;
    else return { status: 'invalid', message: 'Give the equation (y = …), or the slope and intercept like "m = 2, b = 1".' };
  }
  const okM = gm === null ? null : gm.eq(m);
  const okC = gc === null ? null : gc.eq(c);
  if (okM === false && okC === false) return { status: 'incorrect', message: 'Neither is right yet. Compare with $y = mx + b$.' };
  if (okM === false) return { status: 'incorrect', message: `The slope isn't $${gm!.toLatex()}$. It's the number in front of $x$.` };
  if (okC === false) return { status: 'incorrect', message: `The $y$-intercept isn't $${gc!.toLatex()}$. It's the number on its own.` };
  if (okM && okC) return { status: 'correct', message: 'Correct! Slope and $y$-intercept both right.' };
  return { status: 'correct', message: okM ? `Correct, the slope is $${m.toLatex()}$.` : `Correct, it crosses the $y$-axis at $(0, ${c.toLatex()})$.` };
}
