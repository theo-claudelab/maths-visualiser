import type { Node } from '@/core/math/ast';
import { containsNode } from '@/core/math/ast';
import { evaluate } from '@/core/math/linear';
import { Poly } from '@/core/math/poly';
import { parseExpression } from '@/core/math/parser';
import type { CheckResult } from '@/core/steps/types';
import type { PRoot, PolySolution } from './polynomial';

const NONE = /^(none|no( real)? (solutions?|roots?)|no solution)$/i;

/** Check "x = 1, x = 2 or x = 3", "1, 2, 3", "x ≈ 2.09", or a factorised expression. */
export function checkPolynomial(input: string, sol: PolySolution): CheckResult {
  const text = input.trim().replace(/[−–]/g, '-');
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  if (sol.kind === 'factorise') return checkFactorised(text, sol);
  if (NONE.test(text)) {
    return sol.roots.length ? { status: 'incorrect', message: 'There are real solutions. Try again.' } : { status: 'correct', message: 'Correct! There are no real solutions.' };
  }
  const v = sol.variable;
  const chunks = text
    .replace(new RegExp(`\\b${v}\\s*(=|≈)`, 'g'), '')
    .split(/,|;|\bor\b|\band\b/)
    .map((c) => c.trim())
    .filter(Boolean);
  const values: number[] = [];
  for (const c of chunks) {
    try {
      values.push(evaluate(parseExpression(c), {}).toNumber());
    } catch {
      return { status: 'invalid', message: `I couldn't read "${c}" as a number.` };
    }
  }
  // Whole numbers and fractions must be exact; surds, roots and decimals to 2 d.p.
  const tolerance = (r: PRoot) => (r.exact && !/sqrt/.test(r.tex) ? 1e-9 : 0.006);
  const matches = (r: PRoot, x: number) => Math.abs(r.value - x) <= tolerance(r);
  const hit = sol.roots.filter((r) => values.some((x) => matches(r, x)));
  const wrong = values.filter((x) => !sol.roots.some((r) => matches(r, x)));
  const n = sol.roots.length;
  if (!wrong.length && hit.length === n) return { status: 'correct', message: n === 1 ? 'Correct!' : `Correct! All ${n} solutions.` };
  if (!wrong.length) return { status: 'partial', message: `${hit.length} of ${n} right. There ${n - hit.length === 1 ? 'is another solution' : `are ${n - hit.length} more`}.` };
  if (wrong.some((x) => sol.roots.some((r) => Math.abs(r.value - x) < 0.06))) return { status: 'partial', message: 'Close! Give decimal answers to 2 decimal places.' };
  return { status: 'incorrect', message: `${wrong.map((x) => +x.toFixed(4)).join(', ')} ${wrong.length === 1 ? "isn't a solution" : "aren't solutions"}. Put it back into the equation to check.` };
}

function checkFactorised(text: string, sol: PolySolution): CheckResult {
  let node: Node;
  let poly: Poly;
  try {
    node = parseExpression(text);
    poly = Poly.fromNode(node, sol.variable);
  } catch {
    return { status: 'invalid', message: "I couldn't read that expression." };
  }
  if (!poly.eq(sol.poly)) return { status: 'incorrect', message: "That isn't equal to the original. Expand it to check." };
  if (!containsNode(node, (n) => n.type === 'group') && linearCount(node, sol.variable) < 2) {
    return { status: 'partial', message: 'That is equal, but it is not factorised. Write it with brackets.' };
  }
  if (linearCount(node, sol.variable) < sol.linearFactors) return { status: 'partial', message: 'Nearly. It can be factorised further: try the factor theorem on what is left.' };
  return { status: 'correct', message: 'Correct! Fully factorised.' };
}

/** How many linear factors a product has: x(x − 1)(x + 2)² has 4. */
function linearCount(node: Node, v: string): number {
  if (node.type === 'mul') return linearCount(node.left, v) + linearCount(node.right, v);
  if (node.type === 'neg') return linearCount(node.arg, v);
  if (node.type === 'pow' && node.exp.type === 'num') return linearCount(node.base, v) * Number(node.exp.value.n);
  try {
    return Poly.fromNode(node, v).degree === 1 ? 1 : 0;
  } catch {
    return 0;
  }
}

