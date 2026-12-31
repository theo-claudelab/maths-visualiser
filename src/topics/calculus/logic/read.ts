import { Fraction } from '@/core/math/fraction';
import { ONE, add, div, fn, has, isNum, mul, neg, num, pow, sqrt, tex, v } from './expr';
import type { E, Fn } from './expr';

/** As typed, before tidying: calculus rules are chosen by how something was written, not what it simplifies to. */
export type R =
  | { r: 'leaf'; e: E; raw: string }
  | { r: 'neg'; a: R }
  | { r: '+'; a: R[] }
  | { r: '*'; a: R[] }
  | { r: '/'; a: R; b: R }
  | { r: '^'; b: R; p: R; root?: boolean }
  | { r: 'f'; f: Fn; a: R }
  | { r: 'log'; base: R; a: R; plain?: boolean };

export class CalculusError extends Error {}

export function toE(r: R): E {
  switch (r.r) {
    case 'leaf': return r.e;
    case 'neg': return neg(toE(r.a));
    case '+': return add(...r.a.map(toE));
    case '*': return mul(...r.a.map(toE));
    case '/': {
      const b = toE(r.b);
      if (isNum(b) && b.v.isZero()) throw new CalculusError("You can't divide by 0.");
      return div(toE(r.a), b);
    }
    case '^': return r.root ? sqrt(toE(r.b)) : pow(toE(r.b), toE(r.p));
    case 'f': return fn(r.f, toE(r.a));
    case 'log': return div(fn('ln', toE(r.a)), fn('ln', toE(r.base)));
  }
}
const wrap = (s: string) => `\\left(${s}\\right)`;
const NAMES: Record<Fn, string> = { sin: '\\sin', cos: '\\cos', tan: '\\tan', sec: '\\sec', csc: '\\csc', cot: '\\cot', asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan', ln: '\\ln', abs: '' };
const simple = (r: R): boolean => r.r === 'leaf' || (r.r === '*' && r.a.every((k) => k.r === 'leaf'));
export function rawTex(r: R): string {
  switch (r.r) {
    case 'leaf': return r.raw;
    case 'neg': return `-${r.a.r === '+' ? wrap(rawTex(r.a)) : rawTex(r.a)}`;
    case '+': return r.a.map((k, i) => { const s = k.r === '+' ? wrap(rawTex(k)) : rawTex(k); return !i ? s : s.startsWith('-') ? ` - ${s.slice(1)}` : ` + ${s}`; }).join('');
    case '*': return r.a.map((k, i) => { const s = k.r === '+' || (k.r === 'neg' && i) ? wrap(rawTex(k)) : rawTex(k); return i && /^\d/.test(s) ? ` \\times ${s}` : (i ? ' ' : '') + s; }).join('');
    case '/': return `\\frac{${rawTex(r.a)}}{${rawTex(r.b)}}`;
    case '^':
      if (r.root) return `\\sqrt{${rawTex(r.b)}}`;
      if (r.b.r === 'f' && r.b.f !== 'abs') return `${NAMES[r.b.f]}^{${rawTex(r.p)}}${arg(r.b.a)}`;
      return `${r.b.r === 'leaf' ? rawTex(r.b) : wrap(rawTex(r.b))}^{${rawTex(r.p)}}`;
    case 'f': return r.f === 'abs' ? `\\left|${rawTex(r.a)}\\right|` : NAMES[r.f] + arg(r.a);
    case 'log': return `\\log${r.plain ? '' : `_{${rawTex(r.base)}}`}${arg(r.a)}`;
  }
}
const arg = (r: R) => (simple(r) ? ` ${rawTex(r)}` : wrap(rawTex(r)));

const FUNCTIONS: Record<string, Fn> = { sin: 'sin', cos: 'cos', tan: 'tan', sec: 'sec', csc: 'csc', cosec: 'csc', cot: 'cot', arcsin: 'asin', arccos: 'acos', arctan: 'atan', asin: 'asin', acos: 'acos', atan: 'atan', ln: 'ln', abs: 'abs' };
const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const TOKEN = /\s*(\d+(?:\.\d+)?|\.\d+|arcsin|arccos|arctan|cosec|asin|acos|atan|sqrt|sin|cos|tan|sec|csc|cot|abs|log|ln|exp|pi|infinity|[πa-zA-Z√∛∞]|[-+*/^()|_]|\S)/y;

/** Reads "x^2 sin(3x)" and so on. Null when it isn't one. */
export function parse(input: string): R | null {
  const s = input
    .replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/\*\*/g, '^').replace(/[[{]/g, '(').replace(/[\]}]/g, ')').replace(/θ/g, 't')
    .replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹ˣ]+/g, (d) => `^(${[...d].map((c) => (c === '⁻' ? '-' : c === 'ˣ' ? 'x' : SUPER.indexOf(c))).join('')})`)
    .replace(/[₀₁₂₃₄₅₆₇₈₉]+/g, (d) => `_${[...d].map((c) => SUB.indexOf(c)).join('')}`)
    // e^2x is always meant as e^(2x)
    .replace(/\be\^(-?\d*[a-z])(?![a-z(^])/g, 'e^($1)');
  const tokens: string[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < s.trimEnd().length) {
    const m = TOKEN.exec(s);
    if (!m) return null;
    // "xsinx" and "sinx" are split by the pattern; other runs of letters are separate letters
    tokens.push(m[1]);
  }
  let i = 0;
  let bars = 0;
  const fail = (): never => { throw new Error('unreadable'); };
  const leaf = (e: E, raw = tex(e)): R => ({ r: 'leaf', e, raw });
  const sum = (): R => {
    const parts = [product()];
    while (tokens[i] === '+' || tokens[i] === '-') {
      const minus = tokens[i++] === '-';
      const t = product();
      parts.push(minus ? { r: 'neg', a: t } : t);
    }
    return parts.length === 1 ? parts[0] : { r: '+', a: parts };
  };
  const joined = () => i < tokens.length && !/^[-+*/^)_]$/.test(tokens[i]) && !(tokens[i] === '|' && bars > 0);
  const product = (): R => {
    let a = signed();
    for (;;) {
      if (tokens[i] === '/') {
        i++;
        a = { r: '/', a, b: signed() };
      } else if (tokens[i] === '*' || joined()) {
        if (tokens[i] === '*') i++;
        const b = signed();
        a = { r: '*', a: [...(a.r === '*' ? a.a : [a]), b] };
      } else return a;
    }
  };
  const signed = (): R => {
    if (tokens[i] === '+') i++;
    if (tokens[i] !== '-') return power();
    i++;
    const a = signed();
    return a.r === 'leaf' && isNum(a.e) ? leaf(num(a.e.v.neg())) : { r: 'neg', a };
  };
  const power = (): R => {
    const b = atom();
    if (tokens[i] !== '^') return b;
    i++;
    return { r: '^', b, p: signed() };
  };
  const inside = (): R => {
    if (tokens[i] !== '(') return fail();
    i++;
    const outer = bars;
    bars = 0;
    const a = sum();
    bars = outer;
    if (tokens[i++] !== ')') fail();
    return a;
  };
  /** What a function without parentheses applies to: the 3x in sin 3x. */
  const applied = (): R => {
    if (tokens[i] === '(') return inside();
    let a = power();
    while (joined() && !(tokens[i] in FUNCTIONS) && !['log', 'exp', 'sqrt', '√', '(', 'e'].includes(tokens[i])) {
      const b = power();
      a = { r: '*', a: [...(a.r === '*' ? a.a : [a]), b] };
    }
    return a;
  };
  const atom = (): R => {
    const t = tokens[i];
    if (t === undefined) return fail();
    if (t === '(') return inside();
    i++;
    if (/\d/.test(t)) return leaf(num(Fraction.parse(t)), t);
    if (t === 'pi' || t === 'π') return leaf(v('π'));
    if (t === '|') {
      bars++;
      const a = sum();
      bars--;
      if (tokens[i++] !== '|') fail();
      return { r: 'f', f: 'abs', a };
    }
    if (t === 'sqrt' || t === '√') return { r: '^', b: tokens[i] === '(' ? inside() : power(), p: leaf(num(Fraction.of(1, 2))), root: true };
    if (t === '∛') return { r: '^', b: tokens[i] === '(' ? inside() : power(), p: leaf(num(Fraction.of(1, 3))) };
    if (t === 'exp') return { r: '^', b: leaf(v('e')), p: inside() };
    if (t in FUNCTIONS || t === 'log') {
      let base: R | null = null;
      let p: R | null = null;
      if (t === 'log' && tokens[i] === '_') {
        i++;
        base = atom();
      }
      if (tokens[i] === '^') {
        i++;
        p = atom();
      }
      const a = applied();
      const f: R = t === 'log' ? { r: 'log', base: base ?? leaf(num(10)), a, plain: !base } : { r: 'f', f: FUNCTIONS[t], a };
      return p ? { r: '^', b: f, p } : f;
    }
    if (/^[a-zA-Z]$/.test(t)) return leaf(v(t));
    return fail();
  };
  try {
    const out = sum();
    return i === tokens.length ? out : null;
  } catch (e) {
    if (e instanceof CalculusError) throw e;
    return null;
  }
}
/** The letter it's in terms of: x if it's there, otherwise the only one there is. */
export function variable(e: E): string {
  if (has(e, 'x')) return 'x';
  const all = new Set<string>();
  const look = (k: E): void => { if (k.t === 'v') { if (k.name !== 'e' && k.name !== 'π') all.add(k.name); } else if (k.t === '^') (look(k.b), look(k.p)); else if (k.t === 'f') look(k.a); else if (k.t !== 'n') k.a.forEach(look); };
  look(e);
  return [...all][0] ?? 'x';
}
export { ONE };
