import type { Node } from './ast';
import { Fraction } from './fraction';

export class NonLinearError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NonLinearError';
  }
}

/** One signed term: `coef·v`, or a constant when `v` is null. */
export interface Term {
  coef: Fraction;
  v: string | null;
}

const scaleTerms = (terms: Term[], k: Fraction): Term[] => terms.map((t) => ({ coef: t.coef.mul(k), v: t.v }));
const isConstantTerms = (terms: Term[]) => terms.every((t) => t.v === null);
const constantValue = (terms: Term[]) => terms.reduce((acc, t) => acc.add(t.coef), Fraction.ZERO);

/**
 * Expand an expression into a flat list of terms *without* collecting like
 * terms, so "2(x + 1) + 3x" becomes [2x, 2, 3x]. This lets the solver show
 * "expand" and "collect like terms" as separate steps.
 */
export function expandTerms(node: Node): Term[] {
  switch (node.type) {
    case 'num':
      return [{ coef: node.value, v: null }];
    case 'var':
      return [{ coef: Fraction.ONE, v: node.name }];
    case 'group':
      return expandTerms(node.inner);
    case 'neg':
      return scaleTerms(expandTerms(node.arg), Fraction.ONE.neg());
    case 'add':
      return [...expandTerms(node.left), ...expandTerms(node.right)];
    case 'sub':
      return [...expandTerms(node.left), ...scaleTerms(expandTerms(node.right), Fraction.ONE.neg())];
    case 'mul': {
      const l = expandTerms(node.left);
      const r = expandTerms(node.right);
      if (isConstantTerms(l)) return scaleTerms(r, constantValue(l));
      if (isConstantTerms(r)) return scaleTerms(l, constantValue(r));
      throw new NonLinearError('This has a letter multiplied by a letter (like x² or xy), so it is not linear.');
    }
    case 'div': {
      const r = expandTerms(node.right);
      if (!isConstantTerms(r)) throw new NonLinearError('Dividing by an expression containing a letter is not supported.');
      const d = constantValue(r);
      if (d.isZero()) throw new NonLinearError('This divides by zero.');
      return scaleTerms(expandTerms(node.left), d.inv());
    }
    case 'pow': {
      const e = expandTerms(node.exp);
      if (!isConstantTerms(e)) throw new NonLinearError('Powers containing letters are not supported.');
      const exp = constantValue(e);
      if (!exp.isInteger()) throw new NonLinearError('Only whole-number powers are supported.');
      const base = expandTerms(node.base);
      if (isConstantTerms(base)) {
        const b = constantValue(base);
        if (b.isZero() && exp.sign() <= 0) throw new NonLinearError('0 to that power is undefined.');
        return [{ coef: b.pow(Number(exp.n)), v: null }];
      }
      if (exp.eq(1)) return base;
      throw new NonLinearError('This has a power of a letter (like x²), so it is not linear.');
    }
  }
}

/** A collected linear expression: Σ coeffs[v]·v + constant. */
export class LinearExpr {
  private constructor(
    readonly coeffs: ReadonlyMap<string, Fraction>,
    readonly constant: Fraction,
  ) {}

  static fromTerms(terms: Term[]): LinearExpr {
    const coeffs = new Map<string, Fraction>();
    let constant = Fraction.ZERO;
    for (const t of terms) {
      if (t.v === null) constant = constant.add(t.coef);
      else coeffs.set(t.v, (coeffs.get(t.v) ?? Fraction.ZERO).add(t.coef));
    }
    for (const [v, c] of coeffs) if (c.isZero()) coeffs.delete(v);
    return new LinearExpr(coeffs, constant);
  }

  static fromNode(node: Node): LinearExpr {
    return LinearExpr.fromTerms(expandTerms(node));
  }

  static constant(c: Fraction): LinearExpr {
    return new LinearExpr(new Map(), c);
  }

  coef(v: string): Fraction {
    return this.coeffs.get(v) ?? Fraction.ZERO;
  }

  isConstant(): boolean {
    return this.coeffs.size === 0;
  }

  variables(): string[] {
    return [...this.coeffs.keys()].sort();
  }

  add(o: LinearExpr): LinearExpr {
    return LinearExpr.fromTerms([...this.toTerms(), ...o.toTerms()]);
  }

  sub(o: LinearExpr): LinearExpr {
    return this.add(o.scale(Fraction.ONE.neg()));
  }

  scale(k: Fraction): LinearExpr {
    return LinearExpr.fromTerms(scaleTerms(this.toTerms(), k));
  }

  evaluate(env: Record<string, Fraction>): Fraction {
    let total = this.constant;
    for (const [v, c] of this.coeffs) {
      const value = env[v];
      if (!value) throw new Error(`No value for ${v}`);
      total = total.add(c.mul(value));
    }
    return total;
  }

  /** Terms in the conventional order: letters alphabetically, then the constant. */
  toTerms(): Term[] {
    const terms: Term[] = this.variables().map((v) => ({ coef: this.coef(v), v }));
    if (!this.constant.isZero() || terms.length === 0) terms.push({ coef: this.constant, v: null });
    return terms;
  }

  toLatex(opts: { decimals?: boolean } = {}): string {
    return termsToLatex(this.toTerms(), opts);
  }
}

/** Render a term list such as "3x - 5" or "\frac{1}{2}x + 2". */
export function termsToLatex(terms: Term[], opts: { decimals?: boolean } = {}): string {
  if (terms.length === 0) return '0';
  return terms
    .map((t, i) => {
      const negative = t.coef.isNegative();
      const mag = t.coef.abs();
      let body: string;
      if (t.v === null) body = mag.toLatex(opts);
      else if (mag.eq(1)) body = t.v;
      else body = mag.toLatex(opts) + t.v;
      if (i === 0) return (negative ? '-' : '') + body;
      return (negative ? ' - ' : ' + ') + body;
    })
    .join('');
}

/** Format `k·v` as a single term, e.g. "3x", "-x", "\frac{1}{2}x". */
export function termLatex(coef: Fraction, v: string | null, opts: { decimals?: boolean } = {}): string {
  return termsToLatex([{ coef, v }], opts);
}

/** Convert a term list back into an AST (used when rewriting one side of an inequality). */
export function termsToNode(terms: Term[]): Node {
  const termNode = (t: Term): Node => {
    const mag = t.coef.abs();
    const num: Node = { type: 'num', value: mag, raw: mag.toString() };
    if (t.v === null) return mag.isInteger() ? num : { type: 'div', left: numNode(mag.n), right: numNode(mag.d) };
    const v: Node = { type: 'var', name: t.v };
    if (mag.eq(1)) return v;
    if (mag.isInteger()) return { type: 'mul', left: num, right: v, implicit: true };
    return { type: 'div', left: mag.n === 1n ? v : { type: 'mul', left: numNode(mag.n), right: v, implicit: true }, right: numNode(mag.d) };
  };
  if (terms.length === 0) return numNode(0n);
  let node: Node = terms[0].coef.isNegative() ? { type: 'neg', arg: termNode(terms[0]) } : termNode(terms[0]);
  for (const t of terms.slice(1)) {
    node = { type: t.coef.isNegative() ? 'sub' : 'add', left: node, right: termNode(t) };
  }
  return node;
}

function numNode(n: bigint): Node {
  return { type: 'num', value: Fraction.of(n), raw: n.toString() };
}

/** Evaluate an expression exactly. */
export function evaluate(node: Node, env: Record<string, Fraction>): Fraction {
  switch (node.type) {
    case 'num':
      return node.value;
    case 'var': {
      const v = env[node.name];
      if (!v) throw new Error(`No value for ${node.name}`);
      return v;
    }
    case 'group':
      return evaluate(node.inner, env);
    case 'neg':
      return evaluate(node.arg, env).neg();
    case 'add':
      return evaluate(node.left, env).add(evaluate(node.right, env));
    case 'sub':
      return evaluate(node.left, env).sub(evaluate(node.right, env));
    case 'mul':
      return evaluate(node.left, env).mul(evaluate(node.right, env));
    case 'div':
      return evaluate(node.left, env).div(evaluate(node.right, env));
    case 'pow': {
      const e = evaluate(node.exp, env);
      if (!e.isInteger()) throw new Error('Only whole-number powers are supported');
      return evaluate(node.base, env).pow(Number(e.n));
    }
  }
}
