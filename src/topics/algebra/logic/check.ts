import { containsNode, variablesIn } from '@/core/math/ast';
import { Fraction } from '@/core/math/fraction';
import { evaluate } from '@/core/math/linear';
import { collectTerms, multiTerms } from '@/core/math/multi';
import { parseExpression } from '@/core/math/parser';
import type { CheckResult } from '@/core/steps/types';
import type { AlgebraSolution } from './algebra';
import { hcfOf, termsKey } from './algebra';
import { isSimplified, sameRational, toRational } from './fractions';

const read = (text: string) => {
  try {
    return parseExpression(text);
  } catch {
    return null;
  }
};

export function checkAlgebraAnswer(input: string, sol: AlgebraSolution): CheckResult {
  const text = input.trim().replace(/^[a-z]\s*=\s*/i, '');
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  const node = read(text);
  if (!node) return { status: 'invalid', message: "I couldn't read that." };

  if (sol.fraction) {
    let fn;
    try {
      fn = toRational(node, sol.fraction.v);
    } catch {
      return { status: 'invalid', message: "I couldn't read that expression." };
    }
    if (!sameRational(fn, sol.fraction.fn)) return { status: 'incorrect', message: "That isn't equal to the original. Check the factorising." };
    if (!isSimplified(fn)) return { status: 'partial', message: 'That is equal, but it can be simplified further: cancel the common factors.' };
    return { status: 'correct', message: 'Correct! Fully simplified.' };
  }

  if (sol.kind === 'substitute') {
    let v: Fraction;
    try {
      v = evaluate(node, {});
    } catch {
      return { status: 'invalid', message: 'Give a number.' };
    }
    if (v.eq(sol.value!)) return { status: 'correct', message: 'Correct!' };
    if (v.eq(sol.value!.neg())) return { status: 'incorrect', message: 'Check your signs, especially with negative numbers.' };
    if (Math.abs(v.toNumber() - sol.value!.toNumber()) < 0.01) return { status: 'partial', message: 'Very close. Give the exact value.' };
    return { status: 'incorrect', message: 'Not quite. Check your BIDMAS: powers, then multiplying, then adding.' };
  }

  if (sol.kind === 'subject') return checkSubject(node, sol);

  let terms;
  try {
    terms = collectTerms(multiTerms(node));
  } catch {
    return { status: 'invalid', message: "I couldn't read that expression." };
  }
  if (termsKey(terms) !== termsKey(sol.terms!)) return { status: 'incorrect', message: "That isn't equal to the original. Check your signs and multiplying." };
  const hasBrackets = containsNode(node, (n) => n.type === 'group');

  if (sol.kind === 'factorise') {
    if (!hasBrackets) return { status: 'partial', message: "That's equal, but it isn't factorised. Take a common factor outside a bracket." };
    // The bracket shouldn't still have a common factor
    const groups: ReturnType<typeof collectTerms>[] = [];
    const walk = (n: typeof node): void => {
      if (n.type === 'group') groups.push(collectTerms(multiTerms(n.inner)));
      else if (n.type === 'mul') {
        walk(n.left);
        walk(n.right);
      }
    };
    walk(node);
    const notDone = groups.some((g) => g.length > 1 && g.every((t) => t.coef.isInteger()) && (hcfOf(g).coef.abs().gt(1) || Object.keys(hcfOf(g).mono).length > 0));
    if (notDone) return { status: 'partial', message: 'Nearly. Something still divides into every term in the bracket. Factorise fully.' };
    return { status: 'correct', message: 'Correct! Fully factorised.' };
  }

  if (hasBrackets) return { status: 'partial', message: "That's equal, but there are still brackets to multiply out." };
  if (multiTerms(node).length !== terms.length) return { status: 'partial', message: "That's equal, but there are still like terms to collect." };
  return { status: 'correct', message: 'Correct!' };
}

/** Put the answer back into the original formula with a few sets of values: both sides should match every time. */
function checkSubject(node: ReturnType<typeof parseExpression>, sol: AlgebraSolution): CheckResult {
  const { letter, equation, squared } = sol.subject!;
  if (squared) return { status: 'invalid', message: 'Checking square-root answers is not supported yet. Compare yours with the steps.' };
  if (variablesIn(node).has(letter)) return { status: 'incorrect', message: `$${letter}$ should only be on one side. Your answer still contains $${letter}$.` };
  const others = new Set<string>();
  equation.parts.forEach((p) => variablesIn(p, others));
  others.delete(letter);
  const pool = [2, 3, 5, 7, 11, 13, 17, 19, 23];
  let tested = 0;
  for (let attempt = 0; attempt < 8 && tested < 3; attempt++) {
    const env: Record<string, Fraction> = {};
    [...others].sort().forEach((v, i) => (env[v] = Fraction.of(pool[(i * 3 + attempt * 2) % pool.length] + attempt)));
    try {
      env[letter] = evaluate(node, env);
      if (!evaluate(equation.parts[0], env).eq(evaluate(equation.parts[1], env))) {
        return { status: 'incorrect', message: 'Not quite. Put your answer back into the formula: the two sides do not match.' };
      }
      tested++;
    } catch {
      /* division by zero for these values: try others */
    }
  }
  return tested ? { status: 'correct', message: 'Correct! (Any equivalent form counts.)' } : { status: 'invalid', message: "I couldn't check that one." };
}
