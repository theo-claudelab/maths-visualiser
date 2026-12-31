import { Fraction } from '@/core/math/fraction';

/**
 * Expressions with functions in, for calculus. Everything is built through the functions below, which tidy up
 * as they go (like terms collected, powers of the same thing joined), so two ways of writing the same simple
 * thing come out the same.
 */
export type Fn = 'sin' | 'cos' | 'tan' | 'sec' | 'csc' | 'cot' | 'asin' | 'acos' | 'atan' | 'ln' | 'abs';
export type E =
  | { t: 'n'; v: Fraction }
  | { t: 'v'; name: string } // the variable, or a letter standing for a number (including e and π)
  | { t: '+'; a: E[] }
  | { t: '*'; a: E[] }
  | { t: '^'; b: E; p: E }
  | { t: 'f'; f: Fn; a: E };

export const num = (v: Fraction | number): E => ({ t: 'n', v: typeof v === 'number' ? Fraction.from(v) : v });
export const frac = (a: number, b: number): E => num(Fraction.of(a, b));
export const [ZERO, ONE, TWO] = [num(0), num(1), num(2)];
export const v = (name: string): E => ({ t: 'v', name });
export const EULER = v('e');
export const PI = v('π');
export const isNum = (e: E): e is { t: 'n'; v: Fraction } => e.t === 'n';
export const is = (e: E, n: number) => e.t === 'n' && e.v.eq(n);

export function key(e: E): string {
  switch (e.t) {
    case 'n': return e.v.toString();
    case 'v': return e.name;
    case '+': return `(${e.a.map(key).sort().join('+')})`;
    case '*': return `(${e.a.map(key).sort().join('*')})`;
    case '^': return `${key(e.b)}^${key(e.p)}`;
    case 'f': return `${e.f}[${key(e.a)}]`;
  }
}
export const same = (a: E, b: E) => key(a) === key(b);
export const has = (e: E, x: string): boolean => (e.t === 'n' ? false : e.t === 'v' ? e.name === x : e.t === '^' ? has(e.b, x) || has(e.p, x) : e.t === 'f' ? has(e.a, x) : e.a.some((k) => has(k, x)));

/** The number in front, and everything else. */
export function split(e: E): [Fraction, E] {
  if (isNum(e)) return [e.v, ONE];
  if (e.t !== '*' || !isNum(e.a[0])) return [Fraction.ONE, e];
  const rest = e.a.slice(1);
  return [e.a[0].v, rest.length === 1 ? rest[0] : { t: '*', a: rest }];
}

export function add(...xs: E[]): E {
  const flat = xs.flatMap((x) => (x.t === '+' ? x.a : [x]));
  const seen = new Map<string, { n: Fraction; e: E }>();
  for (const x of flat) {
    const [n, e] = split(x);
    const k = key(e);
    const was = seen.get(k);
    if (was) was.n = was.n.add(n);
    else seen.set(k, { n, e });
  }
  const out = [...seen.values()].filter((s) => !s.n.isZero()).map((s) => times(s.n, s.e));
  return out.length === 0 ? ZERO : out.length === 1 ? out[0] : { t: '+', a: out };
}
/** A number times something that has no number in front. */
const times = (n: Fraction, e: E): E => (is(e, 1) ? num(n) : n.eq(1) ? e : e.t === '*' ? { t: '*', a: [num(n), ...e.a] } : { t: '*', a: [num(n), e] });
export const neg = (e: E) => mul(num(-1), e);
export const sub = (a: E, b: E) => add(a, neg(b));

export function mul(...xs: E[]): E {
  let n = Fraction.ONE;
  const parts = new Map<string, { b: E; p: E }>();
  const put = (x: E): void => {
    if (isNum(x)) return void (n = n.mul(x.v));
    if (x.t === '*') return x.a.forEach(put);
    const [b, p] = x.t === '^' ? [x.b, x.p] : [x, ONE];
    const k = key(b);
    const was = parts.get(k);
    if (was) was.p = add(was.p, p);
    else parts.set(k, { b, p });
  };
  xs.forEach(put);
  if (n.isZero()) return ZERO;
  const out: E[] = [];
  for (const { b, p } of parts.values()) {
    const e = pow(b, p);
    const [m, rest] = split(e);
    n = n.mul(m);
    if (!is(rest, 1)) out.push(rest);
  }
  // A number times a whole sum is multiplied in only when that's all there is: 2(x + 1) stays, −(x − 1) opens
  if (out.length === 1 && out[0].t === '+' && n.eq(-1)) return add(...out[0].a.map((x) => mul(num(-1), x)));
  if (!out.length) return num(n);
  const flat = out.flatMap((x) => (x.t === '*' ? x.a : [x]));
  return times(n, flat.length === 1 ? flat[0] : { t: '*', a: flat });
}
export const div = (a: E, b: E) => mul(a, pow(b, num(-1)));

export function pow(b: E, p: E): E {
  if (is(p, 0)) return ONE;
  if (is(p, 1)) return b;
  if (is(b, 1)) return ONE;
  if (isNum(b) && isNum(p)) {
    if (b.v.isZero()) return p.v.gt(0) ? ZERO : { t: '^', b, p };
    if (p.v.isInteger() && p.v.abs().lte(60)) return num(b.v.pow(p.v.toNumber()));
    // √12 = 2√3, 8^(2/3) = 4
    const q = Number(p.v.d);
    const whole = p.v.floor();
    const extra = p.v.sub(Fraction.of(whole));
    if (b.v.gt(0) && b.v.isInteger() && q <= 6) {
      const base = b.v.pow(Number(extra.n)).toNumber();
      if (Number.isSafeInteger(base) && base < 1e9) {
        let out = 1;
        let left = base;
        for (let k = Math.floor(base ** (1 / q) + 1e-9); k > 1; k--) if (left % k ** q === 0) [out, left] = [out * k, left / k ** q];
        const front = num(b.v.pow(Number(whole)).mul(out));
        const root: E = left === 1 ? ONE : { t: '^', b: num(left), p: num(Fraction.of(1, q)) };
        return is(root, 1) ? front : is(front, 1) ? root : { t: '*', a: [front, root] };
      }
    }
    if (b.v.gt(0) && !b.v.isInteger() && q <= 6) return mul(pow(num(Fraction.of(b.v.n)), p), pow(num(Fraction.of(b.v.d)), num(p.v.neg())));
  }
  if (b.t === '^' && isNum(p) && (p.v.isInteger() || !isNum(b.p))) return pow(b.b, mul(b.p, p));
  if (b.t === '^' && isNum(b.p) && isNum(p) && !(Number(b.p.v.n) % 2 === 0)) return pow(b.b, mul(b.p, p));
  if (b.t === '*' && isNum(p) && (p.v.isInteger() || split(b)[0].gt(0))) return mul(...b.a.map((x) => pow(x, p)));
  // e^(ln x) = x, e^(2 ln x) = x²
  if (same(b, EULER)) {
    const [n, rest] = split(p);
    if (rest.t === 'f' && rest.f === 'ln') return pow(rest.a, num(n));
  }
  return { t: '^', b, p };
}
export const sqrt = (e: E) => pow(e, frac(1, 2));

/** sin, cos and tan of the angles with exact values, as multiples of π/12. */
function exact(f: Fn, a: E): E | null {
  const [n, rest] = split(a);
  const turn = is(a, 0) ? Fraction.ZERO : same(rest, PI) ? n : null;
  if (!turn) return null;
  const twelfths = turn.mul(12);
  if (!twelfths.isInteger()) return null;
  const at = ((Number(twelfths.n) % 24) + 24) % 24;
  const sin: Record<number, E> = { 0: ZERO, 2: frac(1, 2), 3: mul(frac(1, 2), sqrt(TWO)), 4: mul(frac(1, 2), sqrt(num(3))), 6: ONE };
  const s = (k: number): E | null => { const m = ((k % 24) + 24) % 24; if (m > 12) { const o = s(m - 12); return o && neg(o); } return sin[m > 6 ? 12 - m : m] ?? null; };
  const [sn, cs] = [s(at), s(at + 6)];
  if (!sn || !cs) return null;
  if (f === 'sin') return sn;
  if (f === 'cos') return cs;
  if (f === 'tan' && !is(cs, 0)) return div(sn, cs);
  if (f === 'sec' && !is(cs, 0)) return pow(cs, num(-1));
  if (f === 'csc' && !is(sn, 0)) return pow(sn, num(-1));
  if (f === 'cot' && !is(sn, 0)) return div(cs, sn);
  return null;
}
export function fn(f: Fn, a: E): E {
  const known = exact(f, a);
  if (known) return known;
  if (f === 'ln') {
    if (is(a, 1)) return ZERO;
    if (same(a, EULER)) return ONE;
    if (a.t === '^' && same(a.b, EULER)) return a.p;
  }
  if (f === 'abs' && isNum(a)) return num(a.v.abs());
  if (f === 'abs' && (same(a, EULER) || same(a, PI))) return a;
  if (f === 'atan') {
    if (is(a, 0)) return ZERO;
    if (is(a, 1)) return mul(frac(1, 4), PI);
    if (is(a, -1)) return mul(frac(-1, 4), PI);
  }
  if (f === 'asin' && isNum(a)) for (const [x, y] of [[0, ZERO], [1, mul(frac(1, 2), PI)], [-1, mul(frac(-1, 2), PI)], [0.5, mul(frac(1, 6), PI)]] as const) if (a.v.eq(Fraction.from(x))) return y;
  return { t: 'f', f, a };
}

/** The same with `by` in place of x. */
export function put(e: E, x: string, by: E): E {
  switch (e.t) {
    case 'n': return e;
    case 'v': return e.name === x ? by : e;
    case '+': return add(...e.a.map((k) => put(k, x, by)));
    case '*': return mul(...e.a.map((k) => put(k, x, by)));
    case '^': return pow(put(e.b, x, by), put(e.p, x, by));
    case 'f': return fn(e.f, put(e.a, x, by));
  }
}
const CALC: Record<Fn, (x: number) => number> = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sec: (x) => 1 / Math.cos(x), csc: (x) => 1 / Math.sin(x), cot: (x) => 1 / Math.tan(x), asin: Math.asin, acos: Math.acos, atan: Math.atan, ln: Math.log, abs: Math.abs };
/** What it comes to. Letters other than x that stand for numbers get some value, the same each time. */
export function value(e: E, x: string, at: number): number {
  switch (e.t) {
    case 'n': return e.v.toNumber();
    case 'v': return e.name === x ? at : e.name === 'e' ? Math.E : e.name === 'π' ? Math.PI : 1.37 + (e.name.charCodeAt(0) % 13) * 0.213;
    case '+': return e.a.reduce((s, k) => s + value(k, x, at), 0);
    case '*': return e.a.reduce((s, k) => s * value(k, x, at), 1);
    case '^': {
      const [b, p] = [value(e.b, x, at), value(e.p, x, at)];
      if (b < 0 && isNum(e.p) && Number(e.p.v.d) % 2 === 1) return (Number(e.p.v.n) % 2 === 0 ? 1 : -1) * (-b) ** p;
      return b ** p;
    }
    case 'f': return CALC[e.f](value(e.a, x, at));
  }
}

/** As a polynomial in x with number coefficients (index is the power), or null. */
export function poly(e: E, x: string): Fraction[] | null {
  if (isNum(e)) return [e.v];
  if (e.t === 'v') return e.name === x ? [Fraction.ZERO, Fraction.ONE] : null;
  if (e.t === '+') {
    const out: Fraction[] = [];
    for (const k of e.a) {
      const p = poly(k, x);
      if (!p) return null;
      p.forEach((c, i) => (out[i] = (out[i] ?? Fraction.ZERO).add(c)));
    }
    return trim(out);
  }
  if (e.t === '*') return e.a.reduce<Fraction[] | null>((a, k) => { const p = a && poly(k, x); return a && p ? timesPoly(a, p) : null; }, [Fraction.ONE]);
  if (e.t === '^' && isNum(e.p) && e.p.v.isInteger() && e.p.v.gte(0) && e.p.v.lte(8)) {
    const b = poly(e.b, x);
    if (!b) return null;
    let out = [Fraction.ONE];
    for (let i = 0; i < e.p.v.toNumber(); i++) out = timesPoly(out, b);
    return out.length <= 13 ? out : null;
  }
  return null;
}
const trim = (p: Fraction[]) => { while (p.length > 1 && p[p.length - 1].isZero()) p.pop(); return p; };
function timesPoly(a: Fraction[], b: Fraction[]): Fraction[] {
  const out = Array.from({ length: a.length + b.length - 1 }, () => Fraction.ZERO);
  a.forEach((m, i) => b.forEach((n, j) => (out[i + j] = out[i + j].add(m.mul(n)))));
  return trim(out);
}
export const fromPoly = (p: Fraction[], x: string): E => add(...p.map((c, i) => mul(num(c), pow(v(x), num(i)))).reverse());
/** Multiplied out and collected, when it's a polynomial; otherwise as it is. */
export function neat(e: E, x: string): E {
  // 15(3x + 1)⁴ is better left alone than multiplied out
  const high = (k: E): boolean => (k.t === '^' && k.b.t === '+' && isNum(k.p) && k.p.v.gt(2)) || (k.t === '*' && k.a.some(high));
  if (high(e)) return e;
  const p = poly(e, x);
  if (p) return fromPoly(p, x);
  if (e.t === '+') return add(...e.a.map((k) => neat(k, x)));
  // 3(2x sin x + cos x): the 3 goes in, since there is nothing to gain from leaving it out
  if (e.t === '*' && e.a.length === 2 && isNum(e.a[0]) && e.a[1].t === '+') return add(...e.a[1].a.map((k) => mul(e.a[0], k)));
  return e;
}

// ─── Writing it out ─────────────────────────────────────────────────────────

const NAMES: Record<Fn, string> = { sin: '\\sin', cos: '\\cos', tan: '\\tan', sec: '\\sec', csc: '\\csc', cot: '\\cot', asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan', ln: '\\ln', abs: '' };
const bracket = (s: string) => `\\left(${s}\\right)`;
/** sin 3x needs no parentheses; sin(x + 1) does. */
function argument(a: E): string {
  const s = tex(a);
  if (a.t === 'f' && a.f === 'abs') return s;
  return (a.t === 'v' || (isNum(a) && a.v.gte(0) && a.v.isInteger()) || (a.t === '*' && a.a.every((k) => (isNum(k) && k.v.gt(0) && k.v.isInteger()) || k.t === 'v'))) ? ` ${s}` : bracket(s);
}
const order = (e: E): number => {
  // How high a power a term is, for writing the biggest first
  if (isNum(e)) return -1;
  const p = e.t === '*' ? e.a.map(order).filter((k) => k !== -1) : null;
  if (p) return p.length ? Math.max(...p) : -1;
  if (e.t === 'v') return e.name === 'e' || e.name === 'π' ? -0.5 : 1;
  if (e.t === '^' && e.b.t === 'v' && isNum(e.p) && e.b.name !== 'e') return e.p.v.toNumber();
  return 0.5;
};
export function tex(e: E): string {
  switch (e.t) {
    case 'n': return e.v.toLatex();
    case 'v': return e.name === 'π' ? '\\pi' : e.name;
    case 'f': return e.f === 'abs' ? `\\left|${tex(e.a)}\\right|` : NAMES[e.f] + argument(e.a);
    case '+': {
      const plain = e.a.every((k) => order(k) !== 0.5);
      const terms = plain ? [...e.a].sort((a, b) => order(b) - order(a)) : e.a;
      return terms.map((k, i) => { const s = tex(k); return i === 0 ? s : s.startsWith('-') ? ` - ${s.slice(1)}` : ` + ${s}`; }).join('');
    }
    case '^':
      if (isNum(e.p) && e.p.v.lt(0)) return tex({ t: '*', a: [e] });
      return power(e);
    case '*': {
      const [n, rest] = split(e);
      const all = rest.t === '*' ? rest.a : is(rest, 1) ? [] : [rest];
      const under = all.filter((k) => k.t === '^' && isNum(k.p) && k.p.v.lt(0)).map((k) => (k.t === '^' ? pow(k.b, neg(k.p)) : k));
      const over = all.filter((k) => !(k.t === '^' && isNum(k.p) && k.p.v.lt(0)));
      const top = Fraction.of(n.n < 0n ? -n.n : n.n);
      const bottom = Fraction.of(n.d);
      const sign = n.isNegative() ? '-' : '';
      const above = product([...(top.eq(1) && over.length ? [] : [num(top)]), ...over]);
      const below = product([...(bottom.eq(1) ? [] : [num(bottom)]), ...under]);
      return sign + (below ? `\\frac{${above}}{${below}}` : above);
    }
  }
}
function power(e: { b: E; p: E }): string {
  if (isNum(e.p) && e.p.v.eq(Fraction.of(1, 2))) return `\\sqrt{${tex(e.b)}}`;
  if (isNum(e.p) && e.p.v.n === 1n && e.p.v.d <= 5n) return `\\sqrt[${e.p.v.d}]{${tex(e.b)}}`;
  const p = isNum(e.p) && !e.p.v.isInteger() ? `${e.p.v.n}/${e.p.v.d}` : tex(e.p);
  if (e.b.t === 'f' && e.b.f !== 'abs' && isNum(e.p) && e.p.v.isInteger()) return `${NAMES[e.b.f]}^{${p}}${argument(e.b.a)}`;
  return `${e.b.t === 'v' || (isNum(e.b) && e.b.v.isInteger() && e.b.v.gte(0)) || (e.b.t === 'f' && e.b.f === 'abs') ? tex(e.b) : bracket(tex(e.b))}^{${p}}`;
}
function product(xs: E[]): string {
  // Numbers, letters, parentheses, then functions, so nothing looks like it's inside the sin
  const rank = (k: E): number => (isNum(k) ? 0 : k.t === '^' && isNum(k.b) ? 1 : k.t === 'v' ? (k.name === 'π' ? 2 : 3) : k.t === '^' && k.b.t === 'v' && k.b.name !== 'e' ? 3 : k.t === '^' && same(k.b, EULER) ? 4 : k.t === '+' ? 5 : k.t === '^' && k.b.t === '+' ? 5 : 6);
  const sorted = xs.map((k, i) => ({ k, i })).sort((a, b) => rank(a.k) - rank(b.k) || a.i - b.i).map((s) => s.k);
  if (sorted.length === 1) return tex(sorted[0]);
  return sorted.map((k, i) => {
    const s = k.t === '+' ? bracket(tex(k)) : tex(k);
    return i && /^[\d]/.test(s) ? ` \\times ${s}` : (i ? ' ' : '') + s;
  }).join('');
}
