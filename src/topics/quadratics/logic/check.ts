import type { Node } from '@/core/math/ast';
import { containsNode } from '@/core/math/ast';
import { Fraction, gcd } from '@/core/math/fraction';
import { evaluate } from '@/core/math/linear';
import { Poly } from '@/core/math/poly';
import { parseExpression } from '@/core/math/parser';
import { calculate } from '@/topics/calculator/logic/calculate';
import type { CheckResult } from '@/core/steps/types';
import type { QuadraticSolution, Root } from './solve';
import { isRational, rootValue } from './solve';

const NONE = /^(none|no( real)? (solutions?|roots?)|no solution)$/i;

/** The value of an answer with a square root in it, near enough to compare. */
function withRoots(s: string): Fraction | null {
  try {
    const c = /√|sqrt/.test(s) ? calculate(s) : null;
    return c && !c.partial && Number.isFinite(c.value) ? Fraction.parse(c.value.toFixed(6)) : null;
  } catch {
    return null;
  }
}

/** Check answers like "x = -2, x = 3", "-2 or 3" or "x = 2.35 or x = -0.85". */
export function checkQuadraticAnswer(input: string, sol: QuadraticSolution): CheckResult {
  const text = input.trim();
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  if (sol.kind !== 'equation') return checkExpression(text, sol);
  if (NONE.test(text)) {
    return sol.roots.length === 0
      ? { status: 'correct', message: 'Correct! There are no real solutions.' }
      : { status: 'incorrect', message: 'There are real solutions. Try again.' };
  }
  const v = sol.variable;
  const chunks = text
    .replace(new RegExp(`\\b${v}\\s*=`, 'g'), '')
    .replace(/^([^,;]*)±([^,;]*)$/, '$1+$2, $1-$2')
    .split(/,|;|\bor\b|\band\b/)
    .map((c) => c.trim())
    .filter(Boolean);
  const values: Fraction[] = [];
  for (const c of chunks) {
    try {
      values.push(evaluate(parseExpression(c), {}));
    } catch {
      const surd = withRoots(c);
      if (surd) {
        values.push(surd);
        continue;
      }
      return { status: 'invalid', message: `I couldn't read "${c}" as a number.` };
    }
  }
  const matches = (r: Root, f: Fraction) => (isRational(r) ? Fraction.of(r.p, r.r).eq(f) : Math.abs(rootValue(r) - f.toNumber()) < 0.006);
  const hit = sol.roots.filter((r) => values.some((f) => matches(r, f)));
  const wrong = values.filter((f) => !sol.roots.some((r) => matches(r, f)));
  if (!wrong.length && hit.length === sol.roots.length) {
    return { status: 'correct', message: sol.roots.length === 1 ? 'Correct! There is just the one solution.' : 'Correct! Both solutions.' };
  }
  const negated = wrong.length > 0 && wrong.every((f) => sol.roots.some((r) => matches(r, f.neg())));
  if (negated) return { status: 'incorrect', message: `Check the signs. The bracket $(${v} + 3)$ gives $${v} = -3$, not $3$.` };
  if (!wrong.length) return { status: 'partial', message: 'That one is right, but there is another solution.' };
  const close = wrong.some((f) => sol.roots.some((r) => Math.abs(rootValue(r) - f.toNumber()) < 0.06));
  if (close) return { status: 'partial', message: 'Close! Give your answers to 2 decimal places.' };
  return { status: 'incorrect', message: `${wrong.map((f) => f.toString()).join(', ')} ${wrong.length === 1 ? "isn't a solution" : "aren't solutions"}. Try putting it back into the equation.` };
}

const POINT = /^\(\s*([^,]+?)\s*,\s*([^)]+?)\s*\)$/;

/** The turning point of the solution's quadratic, exactly. */
export function vertexOf(sol: QuadraticSolution): [Fraction, Fraction] | null {
  if (!sol.poly) return null;
  const x = sol.poly.coef(1).neg().div(sol.poly.coef(2).mul(2));
  return [x, sol.poly.evaluate(x)];
}

function checkExpression(text: string, sol: QuadraticSolution): CheckResult {
  const pt = sol.kind === 'square' ? POINT.exec(text.replace(/[−–]/g, '-')) : null;
  if (pt) {
    const v = vertexOf(sol)!;
    let got: Fraction[];
    try {
      got = [pt[1], pt[2]].map((c) => evaluate(parseExpression(c), {}));
    } catch {
      return { status: 'invalid', message: "I couldn't read that point." };
    }
    if (got[0].eq(v[0]) && got[1].eq(v[1])) return { status: 'correct', message: 'Correct! That is the turning point.' };
    if (got[0].eq(v[0].neg()) && got[1].eq(v[1])) return { status: 'incorrect', message: `Check the sign of the $${sol.variable}$ value: $(${sol.variable} + 3)^2$ is zero when $${sol.variable} = -3$.` };
    return { status: 'incorrect', message: 'That isn\'t the turning point. Complete the square first.' };
  }
  let node;
  let poly: Poly;
  try {
    node = parseExpression(text);
    poly = Poly.fromNode(node, sol.variable);
  } catch {
    return { status: 'invalid', message: "I couldn't read that expression." };
  }
  const target = sol.poly ?? Poly.fromNode(parseExpression(sol.answer.replace(/\\left|\\right/g, '').replace(/\^\{(\d)\}/g, '^$1')), sol.variable);
  if (!poly.eq(target)) return { status: 'incorrect', message: "That isn't equal to the original. Expand it to check." };
  const hasBrackets = containsNode(node, (n) => n.type === 'group');
  if (sol.kind === 'square') {
    const squared = containsNode(node, (n) => n.type === 'pow' && n.base.type === 'group');
    return squared
      ? { status: 'correct', message: 'Correct! That is the completed square.' }
      : { status: 'partial', message: `That is equal, but write it with a squared bracket, like $(${sol.variable} + a)^2 + b$.` };
  }
  if (sol.kind === 'expand') {
    return hasBrackets
      ? { status: 'partial', message: 'That is equal, but it still has brackets. Multiply them out.' }
      : { status: 'correct', message: 'Correct! Fully expanded.' };
  }
  if (!hasBrackets) return { status: 'partial', message: 'That is equal, but it is not factorised. Write it with brackets.' };
  // Fully factorised: no bracket still has a common factor or a squared term inside
  const factors: Node[] = [];
  const walk = (n: Node): void => {
    if (n.type === 'mul') {
      walk(n.left);
      walk(n.right);
    } else factors.push(n);
  };
  walk(node);
  const notDone = factors.some((f) => {
    if (f.type !== 'group' && f.type !== 'pow') return false;
    const p = Poly.fromNode(f.type === 'pow' ? f.base : f, sol.variable);
    const ints = p.toTerms().map((t) => t.coef);
    return p.degree > 1 || (ints.every((c) => c.isInteger()) && ints.reduce((g, c) => gcd(g, c.n), 0n) > 1n);
  });
  if (notDone) return { status: 'partial', message: 'Nearly. It can be factorised further: look for a common factor or a bracket that splits.' };
  return { status: 'correct', message: 'Correct! Fully factorised.' };
}
