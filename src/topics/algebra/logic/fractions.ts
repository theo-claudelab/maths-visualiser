import type { Node } from '@/core/math/ast';
import { containsNode, variablesIn } from '@/core/math/ast';
import { Fraction, gcd, lcm } from '@/core/math/fraction';
import { nodeToLatex } from '@/core/math/latex';
import { NonLinearError } from '@/core/math/linear';
import { collectTerms, multiTerms } from '@/core/math/multi';
import type { Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';
import { degreeOf, factorInt, factoredTex, polyTex } from '@/topics/polynomials/logic/polynomial';
import type { Factored } from '@/topics/polynomials/logic/polynomial';

/**
 * Algebraic fractions in one letter: a top polynomial over a bottom one.
 * This is what lets (x + 1)⁻¹ become 1/(x + 1), and (x² + 5x + 6) ÷ (x + 2) cancel to x + 3.
 */
type P = Fraction[]; // coefficients by power, lowest first

export interface RationalFn {
  num: P;
  den: P;
}

const MAX_DEGREE = 12;

const trim = (p: P): P => {
  const out = [...p];
  while (out.length && out[out.length - 1].isZero()) out.pop();
  return out;
};
const deg = (p: P) => trim(p).length - 1;
const add = (a: P, b: P): P => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] ?? Fraction.ZERO).add(b[i] ?? Fraction.ZERO)));
const scale = (a: P, k: Fraction): P => trim(a.map((c) => c.mul(k)));
function mul(a: P, b: P): P {
  if (!a.length || !b.length) return [];
  const out: P = Array.from({ length: a.length + b.length - 1 }, () => Fraction.ZERO);
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] = out[i + j].add(x.mul(y)))));
  if (out.length - 1 > MAX_DEGREE) throw new NonLinearError('That power is too high.');
  return trim(out);
}
function divmod(a: P, b: P): [P, P] {
  let r = trim(a);
  const d = trim(b);
  const q: P = Array.from({ length: Math.max(0, r.length - d.length + 1) }, () => Fraction.ZERO);
  while (r.length >= d.length && r.length) {
    const k = r[r.length - 1].div(d[d.length - 1]);
    const shift = r.length - d.length;
    q[shift] = k;
    r = trim(r.map((c, i) => (i >= shift && i - shift < d.length ? c.sub(k.mul(d[i - shift])) : c)));
  }
  return [trim(q), r];
}
/** Highest common factor of two polynomials (monic). */
function polyGcd(a: P, b: P): P {
  let [x, y] = [trim(a), trim(b)];
  while (y.length) [x, y] = [y, divmod(x, y)[1]];
  return x.length ? scale(x, x[x.length - 1].inv()) : [Fraction.ONE];
}

/** Turn an expression in one letter into top/bottom, without cancelling anything. */
export function toRational(node: Node, v: string): RationalFn {
  switch (node.type) {
    case 'num':
      return { num: trim([node.value]), den: [Fraction.ONE] };
    case 'var':
      if (node.name !== v) throw new NonLinearError(`Algebraic fractions with more than one letter (${v} and ${node.name}) aren't supported yet.`);
      return { num: [Fraction.ZERO, Fraction.ONE], den: [Fraction.ONE] };
    case 'group':
      return toRational(node.inner, v);
    case 'neg': {
      const a = toRational(node.arg, v);
      return { num: scale(a.num, Fraction.of(-1)), den: a.den };
    }
    case 'add':
    case 'sub': {
      const a = toRational(node.left, v);
      const b = toRational(node.right, v);
      const bn = node.type === 'sub' ? scale(b.num, Fraction.of(-1)) : b.num;
      // Same bottom: just add the tops
      if (sameP(a.den, b.den)) return { num: add(a.num, bn), den: a.den };
      return { num: add(mul(a.num, b.den), mul(bn, a.den)), den: mul(a.den, b.den) };
    }
    case 'mul': {
      const a = toRational(node.left, v);
      const b = toRational(node.right, v);
      return { num: mul(a.num, b.num), den: mul(a.den, b.den) };
    }
    case 'div': {
      const a = toRational(node.left, v);
      const b = toRational(node.right, v);
      if (!b.num.length) throw new NonLinearError('This divides by zero.');
      return { num: mul(a.num, b.den), den: mul(a.den, b.num) };
    }
    case 'pow': {
      const e = toRational(node.exp, v);
      if (deg(e.num) > 0 || deg(e.den) > 0) throw new NonLinearError('Powers containing letters are not supported.');
      const n = (e.num[0] ?? Fraction.ZERO).div(e.den[0]);
      if (!n.isInteger()) throw new NonLinearError('Only whole-number powers are supported.');
      const k = Number(n.n);
      if (Math.abs(k) > MAX_DEGREE) throw new NonLinearError('That power is too high.');
      const base = toRational(node.base, v);
      if (k < 0 && !base.num.length) throw new NonLinearError('0 to a negative power would divide by zero.');
      let out: RationalFn = { num: [Fraction.ONE], den: [Fraction.ONE] };
      for (let i = 0; i < Math.abs(k); i++) out = { num: mul(out.num, base.num), den: mul(out.den, base.den) };
      return k < 0 ? { num: out.den, den: out.num } : out;
    }
  }
}

const sameP = (a: P, b: P) => a.length === b.length && a.every((c, i) => c.eq(b[i]));

/** Cancel common factors and tidy to whole numbers, with a positive leading term on the bottom. */
export function simplifyRational(r: RationalFn): RationalFn {
  if (!r.num.length) return { num: [], den: [Fraction.ONE] };
  const g = polyGcd(r.num, r.den);
  return tidy({ num: divmod(r.num, g)[0], den: divmod(r.den, g)[0] });
}

function tidy(r: RationalFn): RationalFn {
  const all = [...r.num, ...r.den];
  const m = all.reduce((a, c) => lcm(a, c.d), 1n);
  let num = r.num.map((c) => c.mul(m));
  let den = r.den.map((c) => c.mul(m));
  const g = [...num, ...den].reduce((a, c) => gcd(a, c.n), 0n) || 1n;
  const sign = den[den.length - 1].isNegative() ? -1n : 1n;
  num = num.map((c) => c.div(Fraction.of(g * sign)));
  den = den.map((c) => c.div(Fraction.of(g * sign)));
  return { num, den };
}

export const sameRational = (a: RationalFn, b: RationalFn) => {
  const l = mul(a.num, b.den);
  const r = mul(b.num, a.den);
  return sameP(l, r);
};

export const isSimplified = (r: RationalFn) => deg(polyGcd(r.num, r.den)) === 0;

const ints = (p: P): bigint[] => p.map((c) => c.n);

/** Is this expression one the fractions path should handle: one letter, and a letter on the bottom or a negative power of a bracket? */
export function needsFractions(node: Node): boolean {
  // Dividing by a single term like 3a⁴, or (2x)⁻², is just the index laws
  const severalTerms = (n: Node) => {
    try {
      return collectTerms(multiTerms(n)).length > 1;
    } catch {
      return true;
    }
  };
  const negative = (n: Node) => n.type === 'neg' || (n.type === 'num' && n.value.isNegative());
  return (
    variablesIn(node).size === 1 &&
    containsNode(node, (n) => (n.type === 'div' && variablesIn(n.right).size > 0 && severalTerms(n.right)) || (n.type === 'pow' && negative(n.exp) && variablesIn(n.base).size > 0 && severalTerms(n.base)))
  );
}

/** A polynomial as LaTeX, factorised when that's clearer (more than one factor). */
function nice(p: P, v: string, f?: Factored): string {
  const c = ints(p);
  const fac = f ?? factorInt(c);
  const pieces = fac.factors.reduce((a, x) => a + x.power, 0) + (degreeOf(fac.rest) > 0 ? 1 : 0);
  return pieces > 1 ? factoredTex(fac, v) : polyTex(c, v);
}

function fracTex(top: string, bottom: string): string {
  return bottom === '1' ? top : `\\frac{${top}}{${bottom}}`;
}

/** The working for simplifying an algebraic fraction. */
export function fractionSteps(node: Node, v: string): { start: Line; steps: Step[]; answer: string; result: RationalFn } {
  const start: Line = [{ id: 'e', tex: nodeToLatex(node) }];
  const steps: Step[] = [];
  const raw = tidy(toRational(node, v));
  const result = simplifyRational(raw);

  const hasNegative = containsNode(node, (n) => n.type === 'pow' && (n.exp.type === 'neg' || (n.exp.type === 'num' && n.exp.value.isNegative())));
  const hasSum = containsNode(node, (n) => (n.type === 'add' || n.type === 'sub') && (containsNode(n.left, (x) => x.type === 'div') || containsNode(n.right, (x) => x.type === 'div')));
  const alreadyOne = node.type === 'div' && !hasNegative && !containsNode(node, (n) => n.type === 'div' && n !== node);
  if (!alreadyOne) {
    const one: Line = [{ id: 'e', tex: fracTex(nice(raw.num, v), nice(raw.den, v)), tone: 'new' }];
    steps.push({
      title: hasNegative ? 'A negative power means one over' : hasSum ? 'Write it as one fraction' : 'Multiply the fractions together',
      frames: [one],
      latex: lineLatex(one),
      explanation: hasNegative
        ? `A power of $-n$ means $1$ over the power $n$: $(${v} + 1)^{-1} = \\dfrac{1}{${v} + 1}$. Then use the index laws as usual.`
        : hasSum
          ? 'To add or subtract fractions, give them the same bottom (multiply the bottoms together), then add the tops.'
          : 'Multiply the tops together and the bottoms together. Dividing by a fraction is multiplying by it upside down.',
      hint: hasNegative ? 'What does a negative power mean?' : 'Make it a single fraction: one top over one bottom.',
    });
  }

  if (!isSimplified(raw)) {
    const fn = factorInt(ints(raw.num));
    const fd = factorInt(ints(raw.den));
    const factored: Line = [{ id: 'e', tex: fracTex(factoredTex(fn, v), factoredTex(fd, v)) }];
    steps.push({
      title: 'Factorise the top and the bottom',
      frames: [factored],
      latex: lineLatex(factored),
      explanation: 'Only whole brackets (factors) can be cancelled, never single terms, so factorise first.',
      hint: 'Factorise the top and the bottom fully.',
    });
    // Strike through what's in both
    const cancelled = cancelTex(fn, fd, v);
    const after: Line = [{ id: 'e', tex: fracTex(nice(result.num, v), nice(result.den, v)), tone: 'merge' }];
    steps.push({
      title: 'Cancel the common factors',
      frames: [[{ id: 'e', tex: cancelled, tone: 'focus' }], after],
      latex: lineLatex(after),
      explanation: 'A factor on the top and the same factor on the bottom divide to make $1$.',
      hint: 'Which brackets appear on both the top and the bottom?',
      tone: 'key',
    });
  }
  const answer = fracTex(nice(result.num, v), nice(result.den, v));
  return { start, steps, answer, result };
}

/** The factorised fraction with the shared factors struck through. */
function cancelTex(n: Factored, d: Factored, v: string): string {
  const key = (c: bigint[]) => c.join(',');
  const dMap = new Map(d.factors.map((f) => [key(f.coefs), f.power]));
  const nMap = new Map(n.factors.map((f) => [key(f.coefs), f.power]));
  const restSame = degreeOf(n.rest) > 0 && n.rest.length === d.rest.length && n.rest.every((k, i) => k === d.rest[i]);
  const g = gcd(n.content, d.content);
  const side = (f: Factored, other: Map<string, number>) => {
    const parts: string[] = [];
    const c = f.content / g;
    if (g !== 1n) parts.push(`\\cancel{${f.content}}${c === 1n ? '' : `^{\\,${c}}`}`);
    else if (f.content !== 1n) parts.push(f.content === -1n ? '-' : `${f.content}`);
    for (const { coefs, power } of f.factors) {
      const common = Math.min(power, other.get(key(coefs)) ?? 0);
      const body = coefs[0] === 0n ? v : `\\left(${polyTex(coefs, v)}\\right)`;
      for (let i = 0; i < power; i++) parts.push(i < common ? `\\cancel{${body}}` : body);
    }
    if (degreeOf(f.rest) > 0) {
      const body = `\\left(${polyTex(f.rest, v)}\\right)`;
      parts.push(restSame ? `\\cancel{${body}}` : body);
    }
    return parts.join('') || '1';
  };
  return `\\frac{${side(n, dMap)}}{${side(d, nMap)}}`;
}
