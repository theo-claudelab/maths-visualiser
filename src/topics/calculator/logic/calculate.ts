export interface Calculation {
  value: number;
  /** The sum, set out properly. */
  tex: string;
  /** Whether the end was still being typed and was left off. */
  partial: boolean;
}
export class CalcError extends Error {}

interface Node { v: number; tex: string; /** How tightly it binds: 1 add, 2 multiply, 3 power, 4 a single thing. */ p: number }

const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const FUNCTIONS: Record<string, [(x: number) => number, string]> = {
  sin: [(d) => trig(Math.sin, d), '\\sin'],
  cos: [(d) => trig(Math.cos, d), '\\cos'],
  tan: [(d) => {
    if (Math.abs(d % 180) === 90) throw new CalcError(`tan ${d}° has no value.`);
    return trig(Math.tan, d);
  }, '\\tan'],
  ln: [Math.log, '\\ln'],
  log: [Math.log10, '\\log'],
  abs: [Math.abs, '\\operatorname{abs}'],
};
const trig = (f: (r: number) => number, d: number) => Number(f((d * Math.PI) / 180).toFixed(14));

/** Work out a sum. Null if it isn't one; throws CalcError if it is but has no answer. */
export function calculate(input: string): Calculation | null {
  let s = input
    .toLowerCase()
    .replace(/^(?:what(?:'s| is) |calculate |work out |calc )/, '')
    .replace(/[=?\s]+$/, '')
    .replace(/,(?=\d{3}(?!\d))/g, '')
    .replace(/[−–]/g, '-')
    .replace(/\*\*/g, '^')
    .replace(/[×·*]/g, '*')
    .replace(/÷/g, '/')
    .replace(/\bplus\b/g, '+')
    .replace(/\bminus\b/g, '-')
    .replace(/\btimes\b/g, '*')
    .replace(/\bdivided by\b/g, '/')
    .replace(/\bsquared\b/g, '^2')
    .replace(/\bcubed\b/g, '^3')
    .replace(/(\d|\))\s*x\s*(?=[\d(√])/g, '$1*')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (d) => `^${[...d].map((c) => RAISED.indexOf(c)).join('')}`);
  // Still typing: answer the part that's finished
  const whole = s;
  s = s.replace(/[\s(+\-*/^√]+$|\s+x$/, '');
  const partial = s !== whole;
  const tokens = s.match(/\d+(?:\.\d*)?|\.\d+|[a-zπ]+|[-+*/^()!%√]|\S/g) ?? [];
  if (tokens.some((t) => /^[a-zπ]/.test(t) && !(t in FUNCTIONS) && !['pi', 'π', 'e', 'sqrt', 'mod'].includes(t))) return null;
  if (tokens.some((t) => /^[^\d.a-zπ+\-*/^()!%√]$/.test(t))) return null;
  let i = 0;
  let operations = 0;
  const wrap = (n: Node, min: number) => (n.p < min ? `\\left(${n.tex}\\right)` : n.tex);

  const sum = (): Node => {
    let a = product();
    while (tokens[i] === '+' || tokens[i] === '-') {
      const op = tokens[i++];
      const b = product();
      operations++;
      a = { v: op === '+' ? a.v + b.v : a.v - b.v, tex: `${a.tex} ${op} ${wrap(b, 2)}`, p: 1 };
    }
    return a;
  };
  const product = (): Node => {
    let a = signed();
    for (;;) {
      const t = tokens[i];
      if (t === '*' || t === '/' || t === 'mod') {
        i++;
        const b = signed();
        operations++;
        if (t !== '*' && b.v === 0) throw new CalcError("You can't divide by 0.");
        a = { v: t === '*' ? a.v * b.v : t === '/' ? a.v / b.v : a.v % b.v, tex: `${wrap(a, 2)} ${t === '*' ? '\\times' : t === '/' ? '\\div' : '\\bmod'} ${wrap(b, t === '*' ? 2 : 3)}`, p: 2 };
      } else if (t === '(' || t === '√' || t === 'π' || (t && /^[a-z]/.test(t))) {
        // 2(3 + 4), 2π
        const b = power();
        operations++;
        a = { v: a.v * b.v, tex: `${wrap(a, 2)} ${wrap(b, 3)}`, p: 2 };
      } else return a;
    }
  };
  const signed = (): Node => {
    if (tokens[i] === '-') {
      i++;
      const a = signed();
      return { v: -a.v, tex: `-${wrap(a, 2)}`, p: 2 };
    }
    if (tokens[i] === '+') i++;
    return power();
  };
  const power = (): Node => {
    const a = after();
    if (tokens[i] !== '^') return a;
    i++;
    const b = signed();
    operations++;
    return { v: a.v ** b.v, tex: `${wrap(a, 4)}^{${b.tex}}`, p: 3 };
  };
  const after = (): Node => {
    let a = atom();
    while (tokens[i] === '!' || tokens[i] === '%') {
      const t = tokens[i++];
      operations++;
      if (t === '%') a = { v: a.v / 100, tex: `${wrap(a, 4)}\\%`, p: 4 };
      else {
        if (a.v < 0 || !Number.isInteger(a.v)) throw new CalcError('Factorials only work for whole numbers.');
        let f = 1;
        for (let k = 2; k <= a.v && f < Infinity; k++) f *= k;
        a = { v: f, tex: `${wrap(a, 4)}!`, p: 4 };
      }
    }
    return a;
  };
  const atom = (): Node => {
    const t = tokens[i++];
    if (t === undefined) throw new Unread();
    if (/^[\d.]/.test(t)) return { v: Number(t), tex: t, p: 4 };
    if (t === '(') {
      const a = sum();
      // A bracket that's still open closes itself at the end
      if (tokens[i] === ')') i++;
      else if (i < tokens.length) throw new Unread();
      return { v: a.v, tex: a.p === 4 ? a.tex : `\\left(${a.tex}\\right)`, p: 4 };
    }
    if (t === 'pi' || t === 'π') return { v: Math.PI, tex: '\\pi', p: 4 };
    if (t === 'e') return { v: Math.E, tex: 'e', p: 4 };
    if (t === '√' || t === 'sqrt') {
      const a = after();
      operations++;
      if (a.v < 0) throw new CalcError("A negative number doesn't have a real square root.");
      return { v: Math.sqrt(a.v), tex: `\\sqrt{${a.tex.replace(/^\\left\((.*)\\right\)$/, '$1')}}`, p: 4 };
    }
    if (t in FUNCTIONS) {
      const a = after();
      operations++;
      const [f, name] = FUNCTIONS[t];
      if ((t === 'log' || t === 'ln') && a.v <= 0) throw new CalcError('Logs only work for numbers above 0.');
      return { v: f(a.v), tex: `${name} ${a.tex}${t in { sin: 1, cos: 1, tan: 1 } ? '°' : ''}`, p: 3 };
    }
    throw new Unread();
  };

  try {
    const r = sum();
    if (i < tokens.length || !operations) return null;
    if (Number.isNaN(r.v)) throw new CalcError('That has no real answer.');
    if (!Number.isFinite(r.v)) throw new CalcError("That's too big for me to work out.");
    return { value: Number(r.v.toPrecision(14)), tex: r.tex, partial };
  } catch (e) {
    if (e instanceof Unread) return null;
    throw e;
  }
}
class Unread extends Error {}

/** A decimal as a fraction, if a simple one fits exactly. */
export function asFraction(v: number): [number, number] | null {
  if (Number.isInteger(v) || Math.abs(v) > 1e6) return null;
  for (let d = 2; d <= 1000; d++) {
    const n = Math.round(v * d);
    if (n && Math.abs(n / d - v) < 1e-13 * Math.max(1, Math.abs(v))) return [n, d];
  }
  return null;
}

/** The calculator with its keys out: what's been put in so far, and the answer if there is one yet. */
export interface Desk {
  text: string;
  sum: Calculation | null;
  error: string | null;
}
/** "calculator", or anything after "=": unlike a sum typed on its own, this can be half finished. */
export function readCalculator(input: string): Desk | null {
  const m = /^(?:(?:scientific |online )?calculator|=)\s*(.*)$/i.exec(input.trim());
  if (!m) return null;
  const text = m[1];
  // (Not "calculator watch")
  if (/[a-z]{5,}/i.test(text)) return null;
  try {
    const n = /^-?[\d,]*\.?\d+$/.test(text) ? Number(text.replace(/,/g, '')) : null;
    return { text, sum: n !== null ? { value: n, tex: text, partial: false } : calculate(text), error: null };
  } catch (e) {
    return { text, sum: null, error: e instanceof CalcError ? e.message : "That can't be worked out." };
  }
}
/** What the search bar says after a key: a sum that reads as one by itself, or "= …" until it does. */
export function calculatorQuestion(text: string, reads: (q: string) => boolean): string {
  return !text ? 'calculator' : reads(text) ? text : `= ${text}`;
}
