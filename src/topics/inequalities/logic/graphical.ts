import type { Node } from '@/core/math/ast';
import { variablesIn } from '@/core/math/ast';
import { Fraction } from '@/core/math/fraction';
import { REL_LATEX, nodeToLatex, statementToLatex } from '@/core/math/latex';
import { LinearExpr, NonLinearError, evaluate } from '@/core/math/linear';
import { ParseError, parseStatement } from '@/core/math/parser';
import type { CheckResult, Step } from '@/core/steps/types';
import { InequalityError } from './solve';
import type { Rel } from './types';
import { isStrict } from './types';

export interface Point {
  x: Fraction;
  y: Fraction;
}

export interface Viewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

/** The region `expr rel 0`, where expr = ax + by + c. */
export interface HalfPlane {
  expr: LinearExpr;
  rel: Rel;
  /** As the user typed it. */
  latex: string;
  /** The boundary line, e.g. "y = 2x + 1". */
  boundaryLatex: string;
  left: Node;
  right: Node;
}

const ZERO = Fraction.ZERO;
const ONE = Fraction.ONE;

export function parseHalfPlane(input: string): HalfPlane {
  let stmt;
  try {
    stmt = parseStatement(input);
  } catch (e) {
    if (e instanceof ParseError) throw new InequalityError(e.message, e.position);
    throw e;
  }
  if (stmt.ops.length !== 1) throw new InequalityError('Use exactly one inequality sign, like y > 2x + 1.');
  if (stmt.ops[0] === '=') throw new InequalityError('That is an equation. Use <, >, ≤ or ≥.');
  const vars = new Set<string>();
  stmt.parts.forEach((p) => variablesIn(p, vars));
  const extra = [...vars].filter((v) => v !== 'x' && v !== 'y');
  if (extra.length) throw new InequalityError(`Use only x and y (found ${extra.join(', ')}).`);
  if (vars.size === 0) throw new InequalityError('There is no x or y in that.');
  const [left, right] = stmt.parts;
  let expr: LinearExpr;
  try {
    expr = LinearExpr.fromNode(left).sub(LinearExpr.fromNode(right));
  } catch (e) {
    if (e instanceof NonLinearError) throw new InequalityError(e.message);
    throw e;
  }
  if (expr.isConstant()) throw new InequalityError('The x and y terms cancel out, so there is no line to draw.');
  return {
    expr,
    rel: stmt.ops[0],
    latex: statementToLatex(stmt),
    boundaryLatex: `${nodeToLatex(left)} = ${nodeToLatex(right)}`,
    left,
    right,
  };
}

const coefs = (hp: HalfPlane) => ({ a: hp.expr.coef('x'), b: hp.expr.coef('y'), c: hp.expr.constant });
const valueAt = (hp: HalfPlane, p: Point) => hp.expr.evaluate({ x: p.x, y: p.y });
/** +1 if the region is where expr > 0, −1 if where expr < 0. */
const regionSign = (hp: HalfPlane) => (hp.rel === '>' || hp.rel === '>=' ? 1 : -1);

export function satisfies(hp: HalfPlane, p: Point): boolean {
  const v = valueAt(hp, p).sign() * regionSign(hp);
  return isStrict(hp.rel) ? v > 0 : v >= 0;
}

export const satisfiesAll = (hps: HalfPlane[], p: Point) => hps.every((hp) => satisfies(hp, p));

/** Clip a convex polygon to the closed half-plane (Sutherland–Hodgman, exact arithmetic). */
export function clipPolygon(poly: Point[], hp: HalfPlane): Point[] {
  const s = regionSign(hp);
  const out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i];
    const Q = poly[(i + 1) % poly.length];
    const vp = valueAt(hp, P).mul(s);
    const vq = valueAt(hp, Q).mul(s);
    const inP = vp.sign() >= 0;
    const inQ = vq.sign() >= 0;
    if (inP) out.push(P);
    if (inP !== inQ && !vp.isZero() && !vq.isZero()) {
      const t = vp.div(vp.sub(vq));
      out.push({ x: P.x.add(Q.x.sub(P.x).mul(t)), y: P.y.add(Q.y.sub(P.y).mul(t)) });
    }
  }
  return dedupe(out);
}

function dedupe(poly: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of poly) {
    const last = out[out.length - 1];
    if (!last || !last.x.eq(p.x) || !last.y.eq(p.y)) out.push(p);
  }
  if (out.length > 1 && out[0].x.eq(out[out.length - 1].x) && out[0].y.eq(out[out.length - 1].y)) out.pop();
  return out;
}

export function viewportPolygon(vp: Viewport): Point[] {
  const f = Fraction.of;
  return [
    { x: f(vp.xMin), y: f(vp.yMin) },
    { x: f(vp.xMax), y: f(vp.yMin) },
    { x: f(vp.xMax), y: f(vp.yMax) },
    { x: f(vp.xMin), y: f(vp.yMax) },
  ];
}

/** The part of the viewport satisfying every inequality (boundaries included, for drawing). */
export function regionPolygon(hps: HalfPlane[], vp: Viewport): Point[] {
  return hps.reduce((poly, hp) => (poly.length ? clipPolygon(poly, hp) : poly), viewportPolygon(vp));
}

/** Whether the region would carry on past the edge of the viewport. */
export function isBoundedWithin(poly: Point[], vp: Viewport): boolean {
  return (
    poly.length > 0 &&
    poly.every((p) => p.x.gt(vp.xMin) && p.x.lt(vp.xMax) && p.y.gt(vp.yMin) && p.y.lt(vp.yMax))
  );
}

/** The segment of the boundary line visible in the viewport. */
export function lineInViewport(hp: HalfPlane, vp: Viewport): [Point, Point] | null {
  const { a, b, c } = coefs(hp);
  const f = Fraction.of;
  const pts: Point[] = [];
  if (!b.isZero()) {
    for (const x of [vp.xMin, vp.xMax]) pts.push({ x: f(x), y: a.mul(x).add(c).neg().div(b) });
  }
  if (!a.isZero()) {
    for (const y of [vp.yMin, vp.yMax]) pts.push({ x: b.mul(y).add(c).neg().div(a), y: f(y) });
  }
  const inside = pts.filter((p) => p.x.gte(vp.xMin) && p.x.lte(vp.xMax) && p.y.gte(vp.yMin) && p.y.lte(vp.yMax));
  if (inside.length < 2) return null;
  inside.sort((p, q) => p.x.cmp(q.x) || p.y.cmp(q.y));
  return [inside[0], inside[inside.length - 1]];
}

/** Integer points satisfying all inequalities, within the viewport. */
export function integerPoints(hps: HalfPlane[], vp: Viewport): Point[] {
  const out: Point[] = [];
  for (let x = vp.xMin; x <= vp.xMax; x++) {
    for (let y = vp.yMin; y <= vp.yMax; y++) {
      const p = { x: Fraction.of(x), y: Fraction.of(y) };
      if (satisfiesAll(hps, p)) out.push(p);
    }
  }
  return out;
}

/** A square viewport that comfortably shows every line's key points. */
export function autoViewport(hps: HalfPlane[]): Viewport {
  const xs: number[] = [0];
  const ys: number[] = [0];
  const add = (p: Point) => {
    xs.push(p.x.toNumber());
    ys.push(p.y.toNumber());
  };
  for (const hp of hps) {
    const { a, b, c } = coefs(hp);
    if (!b.isZero()) add({ x: ZERO, y: c.neg().div(b) });
    if (!a.isZero()) add({ x: c.neg().div(a), y: ZERO });
  }
  for (let i = 0; i < hps.length; i++) {
    for (let j = i + 1; j < hps.length; j++) {
      const p = intersection(hps[i], hps[j]);
      if (p) add(p);
    }
  }
  const clamp = (n: number) => Math.max(-30, Math.min(30, n));
  let xMin = clamp(Math.floor(Math.min(...xs)) - 2);
  let xMax = clamp(Math.ceil(Math.max(...xs)) + 2);
  let yMin = clamp(Math.floor(Math.min(...ys)) - 2);
  let yMax = clamp(Math.ceil(Math.max(...ys)) + 2);
  const span = Math.max(8, xMax - xMin, yMax - yMin);
  const grow = (lo: number, hi: number): [number, number] => {
    const extra = span - (hi - lo);
    const l = lo - Math.floor(extra / 2);
    return [l, l + span];
  };
  [xMin, xMax] = grow(xMin, xMax);
  [yMin, yMax] = grow(yMin, yMax);
  return { xMin, xMax, yMin, yMax };
}

export function intersection(h1: HalfPlane, h2: HalfPlane): Point | null {
  const p = coefs(h1);
  const q = coefs(h2);
  const det = p.a.mul(q.b).sub(q.a.mul(p.b));
  if (det.isZero()) return null;
  // a1 x + b1 y = -c1, a2 x + b2 y = -c2
  const x = p.b.mul(q.c).sub(q.b.mul(p.c)).div(det);
  const y = q.a.mul(p.c).sub(p.a.mul(q.c)).div(det);
  return { x, y };
}

export const pointLatex = (p: Point) => `(${p.x.toLatex()}, ${p.y.toLatex()})`;

/** Which side of the boundary the region is, in words. */
export function sideOfLine(hp: HalfPlane): 'above' | 'below' | 'left' | 'right' {
  const { a, b } = coefs(hp);
  const s = regionSign(hp);
  if (!b.isZero()) return b.sign() * s > 0 ? 'above' : 'below';
  return a.sign() * s > 0 ? 'right' : 'left';
}

/** Two easy-to-plot points on the boundary, preferring whole-number coordinates. */
export function plottingPoints(hp: HalfPlane, vp: Viewport): [Point, Point] {
  const { a, b, c } = coefs(hp);
  const f = Fraction.of;
  const found: Point[] = [];
  if (b.isZero()) {
    const x = c.neg().div(a);
    return [
      { x, y: ZERO },
      { x, y: ONE },
    ];
  }
  const order = [...Array(vp.xMax - vp.xMin + 1).keys()].map((i) => vp.xMin + i).sort((p, q) => Math.abs(p) - Math.abs(q));
  for (const x of order) {
    const y = a.mul(x).add(c).neg().div(b);
    if (y.isInteger() && y.gte(vp.yMin) && y.lte(vp.yMax)) found.push({ x: f(x), y });
    if (found.length === 2) break;
  }
  while (found.length < 2) {
    const x = f(found.length === 0 ? 0 : 1);
    found.push({ x, y: a.mul(x).add(c).neg().div(b) });
  }
  return found.sort((p, q) => p.x.cmp(q.x)) as [Point, Point];
}

export interface GraphVisual {
  /** How many boundary lines are drawn. */
  lines: number;
  /** How many regions are shaded. */
  shaded: number;
  overlap: boolean;
  points: boolean;
}

export interface GraphicalSolution {
  steps: Step[];
  /** visuals[i] is the diagram after step i is revealed; visuals[-1] (before any) is `initial`. */
  visuals: GraphVisual[];
  initial: GraphVisual;
  region: Point[];
  bounded: boolean;
  points: Point[];
}

export function solveGraphical(hps: HalfPlane[], vp: Viewport): GraphicalSolution {
  const steps: Step[] = [];
  const visuals: GraphVisual[] = [];
  hps.forEach((hp, i) => {
    const { a, b, c } = coefs(hp);
    const strict = isStrict(hp.rel);
    const [p1, p2] = plottingPoints(hp, vp);
    let how: string;
    if (b.isZero()) how = `It is a vertical line through $x = ${c.neg().div(a).toLatex()}$.`;
    else if (a.isZero()) how = `It is a horizontal line through $y = ${c.neg().div(b).toLatex()}$.`;
    else {
      const m = a.neg().div(b);
      const k = c.neg().div(b);
      how = `Its slope is $${m.toLatex()}$ and it crosses the $y$-axis at $${k.toLatex()}$. It passes through $${pointLatex(p1)}$ and $${pointLatex(p2)}$.`;
    }
    steps.push({
      title: `Draw the line $${hp.boundaryLatex}$`,
      latex: hp.boundaryLatex,
      explanation:
        `${how} ` +
        (strict
          ? `Draw it **dashed** because $${REL_LATEX[hp.rel]}$ is strict, so points on the line are not included.`
          : `Draw it **solid** because $${REL_LATEX[hp.rel]}$ includes points on the line.`),
      hint: `Replace the inequality sign with $=$ to get the boundary line. Should it be solid or dashed?`,
    });
    visuals.push({ lines: i + 1, shaded: i, overlap: false, points: false });

    const test = valueAt(hp, { x: ZERO, y: ZERO }).isZero()
      ? { x: a.isZero() ? ZERO : ONE, y: a.isZero() ? ONE : ZERO }
      : { x: ZERO, y: ZERO };
    const env = { x: test.x, y: test.y };
    const lhs = evaluate(hp.left, env);
    const rhs = evaluate(hp.right, env);
    const truth = satisfies(hp, test);
    const side = { above: 'above', below: 'below', left: 'to the left of', right: 'to the right of' }[sideOfLine(hp)];
    steps.push({
      title: `Shade ${side} the line`,
      latex: `${lhs.toLatex()} ${REL_LATEX[hp.rel]} ${rhs.toLatex()} \\quad ${truth ? '\\checkmark' : '\\times'}`,
      explanation:
        `Test the point $${pointLatex(test)}$ in $${hp.latex}$. This gives $${lhs.toLatex()} ${REL_LATEX[hp.rel]} ${rhs.toLatex()}$, which is ${truth ? 'true' : 'false'}. ` +
        `So $${pointLatex(test)}$ is ${truth ? '' : 'not '}in the region, which means the region is ${side} the line.`,
      hint: 'Pick a point that is not on the line, such as $(0, 0)$, and substitute it. Is the inequality true there?',
      tone: 'key',
    });
    visuals.push({ lines: i + 1, shaded: i + 1, overlap: false, points: false });
  });

  const region = regionPolygon(hps, vp);
  const bounded = isBoundedWithin(region, vp);
  const points = bounded ? integerPoints(hps, vp) : [];
  if (hps.length > 1) {
    steps.push({
      title: region.length >= 3 ? 'Find where the regions overlap' : 'The regions do not overlap',
      explanation:
        region.length >= 3
          ? `The points that satisfy all ${hps.length} inequalities are in the area covered by every shaded region. That's the highlighted region.`
          : 'No point on this grid satisfies all of the inequalities at once.',
      hint: 'Which area is covered by all of the shaded regions?',
      tone: 'result',
    });
    visuals.push({ lines: hps.length, shaded: hps.length, overlap: true, points: false });
  }
  if (bounded && points.length > 0 && points.length <= 40) {
    const onBoundary = points.filter((p) => hps.some((hp) => valueAt(hp, p).isZero()));
    steps.push({
      title: `Integer points in the region (${points.length})`,
      explanation:
        points.map((p) => `$${pointLatex(p)}$`).join(', ') +
        '. These points have whole-number coordinates and satisfy every inequality.' +
        (onBoundary.length
          ? ` Points on a solid line count. Points on a dashed line don't.`
          : ''),
      hint: 'Check each whole-number point inside the region. Be careful with points on the lines.',
      tone: 'result',
    });
    visuals.push({ lines: hps.length, shaded: hps.length, overlap: hps.length > 1, points: true });
  }
  return { steps, visuals, initial: { lines: 0, shaded: 0, overlap: false, points: false }, region, bounded, points };
}

/** Check a list of points like "(1, 2), (2, 3)" against the region. */
export function checkPoints(input: string, hps: HalfPlane[], solution: GraphicalSolution): CheckResult {
  const text = input.replace(/[−–]/g, '-').trim();
  if (!text) return { status: 'invalid', message: 'Type points like (1, 2), (3, 0).' };
  const matches = [...text.matchAll(/\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g)];
  const leftover = text.replace(/\(\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*\)/g, '').replace(/[\s,;]/g, '');
  if (!matches.length || leftover) return { status: 'invalid', message: 'Write each point in parentheses, like (1, 2), (3, 0).' };
  const pts = matches.map((m) => ({ x: Fraction.parse(m[1]), y: Fraction.parse(m[2]) }));
  const bad = pts.filter((p) => !satisfiesAll(hps, p));
  if (bad.length) {
    return { status: 'incorrect', message: `${bad.map((p) => `(${p.x}, ${p.y})`).join(', ')} ${bad.length === 1 ? "isn't" : "aren't"} in the region.` };
  }
  if (!solution.bounded) return { status: 'partial', message: 'Those are all in the region, but the region carries on forever, so there are more.' };
  const key = (p: Point) => `${p.x},${p.y}`;
  const given = new Set(pts.map(key));
  const missing = solution.points.filter((p) => !given.has(key(p)));
  if (missing.length) return { status: 'partial', message: `Those are all in the region, but you're missing ${missing.length} point${missing.length === 1 ? '' : 's'}.` };
  return { status: 'correct', message: 'Correct! You found every integer point.' };
}
