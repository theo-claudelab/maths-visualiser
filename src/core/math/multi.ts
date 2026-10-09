import type { Node } from './ast';
import { Fraction } from './fraction';
import { NonLinearError } from './linear';

/** A monomial's letters and powers, e.g. {x: 2, y: 1} for x²y. Constants are {}. */
export type Mono = Readonly<Record<string, number>>;

/** One term c·(monomial). */
export interface MTerm {
  coef: Fraction;
  mono: Mono;
}

const MAX_POWER = 20;
/** Expanding something like (a + b + c)^9 would give hundreds of terms: too many to show. */
const MAX_TERMS = 60;

export function monoKey(m: Mono): string {
  return Object.keys(m)
    .sort()
    .map((v) => (m[v] === 1 ? v : `${v}^${m[v]}`))
    .join('');
}

export function monoDegree(m: Mono): number {
  return Object.values(m).reduce((a, b) => a + b, 0);
}

export function monoMul(a: Mono, b: Mono): Mono {
  const out: Record<string, number> = { ...a };
  for (const [v, p] of Object.entries(b)) out[v] = (out[v] ?? 0) + p;
  return out;
}

export const sameMono = (a: Mono, b: Mono) => monoKey(a) === monoKey(b);

/**
 * Conventional order: higher total degree first, then alphabetical with
 * higher powers first (x² before xy before y²), constants last.
 */
export function monoCompare(a: Mono, b: Mono): number {
  const d = monoDegree(b) - monoDegree(a);
  if (d) return d;
  const vars = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  for (const v of vars) {
    const diff = (b[v] ?? 0) - (a[v] ?? 0);
    if (diff) return diff;
  }
  return 0;
}

/** "x^{2}y" */
export function monoTex(m: Mono): string {
  return Object.keys(m)
    .sort()
    .map((v) => (m[v] === 1 ? v : `${v}^{${m[v]}}`))
    .join('');
}

/** A term as it appears in a line: "3x^{2}", "- ab", "+ 5". */
export function mtermTex(coef: Fraction, mono: Mono, first: boolean, opts: { decimals?: boolean } = {}): string {
  const mag = coef.abs();
  const letters = monoTex(mono);
  const body = !letters ? mag.toLatex(opts) : mag.eq(1) ? letters : mag.toLatex(opts) + letters;
  if (first) return (coef.isNegative() ? '-' : '') + body;
  return (coef.isNegative() ? '- ' : '+ ') + body;
}

export function mtermsTex(terms: MTerm[], opts: { decimals?: boolean } = {}): string {
  return terms.length ? terms.map((t, i) => mtermTex(t.coef, t.mono, i === 0, opts)).join(' ') : '0';
}

const isConst = (ts: MTerm[]) => ts.every((t) => monoDegree(t.mono) === 0);
const constValue = (ts: MTerm[]) => ts.reduce((a, t) => a.add(t.coef), Fraction.ZERO);

/**
 * Expand an expression in any letters into a flat list of terms *without*
 * collecting, so 2(a + b) + 3a becomes 2a + 2b + 3a.
 */
export function multiTerms(node: Node): MTerm[] {
  switch (node.type) {
    case 'num':
      return [{ coef: node.value, mono: {} }];
    case 'var':
      return [{ coef: Fraction.ONE, mono: { [node.name]: 1 } }];
    case 'group':
      return multiTerms(node.inner);
    case 'neg':
      return multiTerms(node.arg).map((t) => ({ ...t, coef: t.coef.neg() }));
    case 'add':
      return [...multiTerms(node.left), ...multiTerms(node.right)];
    case 'sub':
      return [...multiTerms(node.left), ...multiTerms(node.right).map((t) => ({ ...t, coef: t.coef.neg() }))];
    case 'mul':
      return mulTerms(multiTerms(node.left), multiTerms(node.right));
    case 'div': {
      const r = multiTerms(node.right);
      // Dividing by a single term like 2x² uses the index laws: x⁵ ÷ x² = x³
      if (!isConst(r) && collectTerms(r).length === 1) return divideByTerm(multiTerms(node.left), collectTerms(r)[0]);
      if (!isConst(r)) throw new NonLinearError('Dividing by an expression containing a letter is not supported.');
      const d = constValue(r);
      if (d.isZero()) throw new NonLinearError('This divides by zero.');
      return multiTerms(node.left).map((t) => ({ ...t, coef: t.coef.div(d) }));
    }
    case 'pow': {
      const e = multiTerms(node.exp);
      if (!isConst(e)) throw new NonLinearError('Powers containing letters are not supported.');
      const n = constValue(e);
      if (!n.isInteger() || n.isNegative()) throw new NonLinearError('Only whole-number powers are supported.');
      const base = multiTerms(node.base);
      if (isConst(base)) {
        const b = constValue(base);
        if (b.isZero() && n.isZero()) throw new NonLinearError('0 to the power 0 is undefined.');
        return [{ coef: b.pow(Number(n.n)), mono: {} }];
      }
      if (Number(n.n) > MAX_POWER) throw new NonLinearError('That power is too high.');
      let out: MTerm[] = [{ coef: Fraction.ONE, mono: {} }];
      for (let i = 0; i < Number(n.n); i++) out = collectTerms(mulTerms(out, base));
      return out;
    }
  }
}

function mulTerms(l: MTerm[], r: MTerm[]): MTerm[] {
  // A constant times a list keeps the list's order: 2(x + 1) → 2x + 2
  if (isConst(l)) {
    const c = constValue(l);
    return r.map((t) => ({ ...t, coef: t.coef.mul(c) }));
  }
  if (isConst(r)) {
    const c = constValue(r);
    return l.map((t) => ({ ...t, coef: t.coef.mul(c) }));
  }
  const out: MTerm[] = [];
  for (const a of l) for (const b of r) out.push({ coef: a.coef.mul(b.coef), mono: monoMul(a.mono, b.mono) });
  if (out.some((t) => Object.values(t.mono).some((p) => p > MAX_POWER))) throw new NonLinearError('That power is too high.');
  if (out.length > MAX_TERMS) throw new NonLinearError('That expands to too many terms to show.');
  return out;
}

function divideByTerm(terms: MTerm[], by: MTerm): MTerm[] {
  return terms.map((t) => {
    const mono: Record<string, number> = { ...t.mono };
    for (const [v, p] of Object.entries(by.mono)) {
      const left = (mono[v] ?? 0) - p;
      if (left < 0) throw new NonLinearError("That leaves a letter on the bottom of a fraction (a negative power), which isn't supported yet.");
      if (left === 0) delete mono[v];
      else mono[v] = left;
    }
    return { coef: t.coef.div(by.coef), mono };
  });
}

/** Combine like terms, drop zeros, and sort conventionally. */
export function collectTerms(terms: MTerm[]): MTerm[] {
  const map = new Map<string, MTerm>();
  for (const t of terms) {
    const k = monoKey(t.mono);
    const prev = map.get(k);
    map.set(k, prev ? { mono: prev.mono, coef: prev.coef.add(t.coef) } : { ...t });
  }
  return [...map.values()].filter((t) => !t.coef.isZero()).sort((a, b) => monoCompare(a.mono, b.mono));
}

export function evaluateTerms(terms: MTerm[], env: Record<string, Fraction>): Fraction {
  return terms.reduce((acc, t) => {
    let v = t.coef;
    for (const [name, p] of Object.entries(t.mono)) {
      const x = env[name];
      if (!x) throw new Error(`No value for ${name}`);
      v = v.mul(x.pow(p));
    }
    return acc.add(v);
  }, Fraction.ZERO);
}

/** Build an expression tree from terms (used when a piece is rescaled). */
export function mtermsToNode(terms: MTerm[]): Node {
  const num = (f: Fraction): Node => ({ type: 'num', value: f, raw: f.toString() });
  const letters = (m: Mono): Node | null => {
    let out: Node | null = null;
    for (const v of Object.keys(m).sort()) {
      const p = m[v];
      const piece: Node = p === 1 ? { type: 'var', name: v } : { type: 'pow', base: { type: 'var', name: v }, exp: num(Fraction.of(p)) };
      out = out ? { type: 'mul', left: out, right: piece, implicit: true } : piece;
    }
    return out;
  };
  const one = (t: MTerm): Node => {
    const mag = t.coef.abs();
    const l = letters(t.mono);
    const intPart = (n: bigint) => num(Fraction.of(n));
    if (!l) return mag.isInteger() ? num(mag) : { type: 'div', left: intPart(mag.n), right: intPart(mag.d) };
    if (mag.eq(1)) return l;
    if (mag.isInteger()) return { type: 'mul', left: num(mag), right: l, implicit: true };
    return { type: 'div', left: mag.n === 1n ? l : { type: 'mul', left: intPart(mag.n), right: l, implicit: true }, right: intPart(mag.d) };
  };
  if (!terms.length) return num(Fraction.ZERO);
  let node: Node = terms[0].coef.isNegative() ? { type: 'neg', arg: one(terms[0]) } : one(terms[0]);
  for (const t of terms.slice(1)) node = { type: t.coef.isNegative() ? 'sub' : 'add', left: node, right: one(t) };
  return node;
}
