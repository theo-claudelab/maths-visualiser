import type { Node } from './ast';
import { Fraction } from './fraction';
import { NonLinearError } from './linear';

/** One term c·v^deg of a single-variable polynomial. */
export interface PTerm {
  coef: Fraction;
  deg: number;
}

const MAX_DEGREE = 4;

const constOf = (terms: PTerm[]) => (terms.every((t) => t.deg === 0) ? terms.reduce((a, t) => a.add(t.coef), Fraction.ZERO) : null);

/**
 * Expand an expression in one variable into a flat list of terms *without*
 * collecting like terms, so (x + 2)(x + 3) becomes x² + 3x + 2x + 6.
 */
export function polyTerms(node: Node, v: string): PTerm[] {
  switch (node.type) {
    case 'num':
      return [{ coef: node.value, deg: 0 }];
    case 'var':
      if (node.name !== v) throw new NonLinearError(`This uses more than one letter (${v} and ${node.name}).`);
      return [{ coef: Fraction.ONE, deg: 1 }];
    case 'group':
      return polyTerms(node.inner, v);
    case 'neg':
      return polyTerms(node.arg, v).map((t) => ({ coef: t.coef.neg(), deg: t.deg }));
    case 'add':
      return [...polyTerms(node.left, v), ...polyTerms(node.right, v)];
    case 'sub':
      return [...polyTerms(node.left, v), ...polyTerms(node.right, v).map((t) => ({ coef: t.coef.neg(), deg: t.deg }))];
    case 'mul':
      return multiply(polyTerms(node.left, v), polyTerms(node.right, v));
    case 'div': {
      const d = constOf(polyTerms(node.right, v));
      if (d === null) throw new NonLinearError('Dividing by an expression containing a letter is not supported.');
      if (d.isZero()) throw new NonLinearError('This divides by zero.');
      return polyTerms(node.left, v).map((t) => ({ coef: t.coef.div(d), deg: t.deg }));
    }
    case 'pow': {
      const e = constOf(polyTerms(node.exp, v));
      if (e === null || !e.isInteger() || e.isNegative()) throw new NonLinearError('Only whole-number powers are supported.');
      const n = Number(e.n);
      const base = polyTerms(node.base, v);
      const c = constOf(base);
      if (c !== null) {
        if (c.isZero() && n === 0) throw new NonLinearError('0 to the power 0 is undefined.');
        return [{ coef: c.pow(n), deg: 0 }];
      }
      if (n > MAX_DEGREE) throw new NonLinearError('That power is too high.');
      let out: PTerm[] = [{ coef: Fraction.ONE, deg: 0 }];
      for (let i = 0; i < n; i++) out = multiply(out, base);
      return out;
    }
  }
}

function multiply(l: PTerm[], r: PTerm[]): PTerm[] {
  // A constant times a list keeps the list's order: 2(x + 1) → 2x + 2
  const lc = constOf(l);
  if (lc !== null) return r.map((t) => ({ coef: t.coef.mul(lc), deg: t.deg }));
  const rc = constOf(r);
  if (rc !== null) return l.map((t) => ({ coef: t.coef.mul(rc), deg: t.deg }));
  const out: PTerm[] = [];
  for (const a of l) for (const b of r) out.push({ coef: a.coef.mul(b.coef), deg: a.deg + b.deg });
  if (out.some((t) => t.deg > MAX_DEGREE)) throw new NonLinearError('That power is too high.');
  return out;
}

/** A collected polynomial: coefs[d] is the coefficient of v^d. */
export class Poly {
  private constructor(readonly coefs: Fraction[]) {}

  static fromTerms(terms: PTerm[]): Poly {
    const coefs: Fraction[] = [];
    for (const t of terms) coefs[t.deg] = (coefs[t.deg] ?? Fraction.ZERO).add(t.coef);
    for (let i = 0; i < coefs.length; i++) coefs[i] ??= Fraction.ZERO;
    while (coefs.length && coefs[coefs.length - 1].isZero()) coefs.pop();
    return new Poly(coefs);
  }

  static fromNode(node: Node, v: string): Poly {
    return Poly.fromTerms(polyTerms(node, v));
  }

  get degree(): number {
    return this.coefs.length - 1; // −1 for the zero polynomial
  }

  coef(d: number): Fraction {
    return this.coefs[d] ?? Fraction.ZERO;
  }

  sub(o: Poly): Poly {
    return Poly.fromTerms([...this.toTerms(), ...o.toTerms().map((t) => ({ coef: t.coef.neg(), deg: t.deg }))]);
  }

  eq(o: Poly): boolean {
    return this.sub(o).degree === -1;
  }

  evaluate(x: Fraction): Fraction {
    return this.coefs.reduceRight((acc, c) => acc.mul(x).add(c), Fraction.ZERO);
  }

  /** Non-zero terms, highest power first. */
  toTerms(): PTerm[] {
    const out: PTerm[] = [];
    for (let d = this.coefs.length - 1; d >= 0; d--) if (!this.coefs[d].isZero()) out.push({ coef: this.coefs[d], deg: d });
    return out;
  }

  toLatex(v: string, opts: { decimals?: boolean } = {}): string {
    const terms = this.toTerms();
    if (!terms.length) return '0';
    return terms.map((t, i) => termTex(t.coef, t.deg, v, i === 0, opts)).join(' ');
  }
}

/** "3x^{2}", "- x", "+ 5" — a term as it appears in a line, with its sign. */
export function termTex(coef: Fraction, deg: number, v: string, first: boolean, opts: { decimals?: boolean } = {}): string {
  const mag = coef.abs();
  const power = deg === 0 ? '' : deg === 1 ? v : `${v}^{${deg}}`;
  const body = deg === 0 ? mag.toLatex(opts) : mag.eq(1) ? power : mag.toLatex(opts) + power;
  if (first) return (coef.isNegative() ? '-' : '') + body;
  return (coef.isNegative() ? '- ' : '+ ') + body;
}
