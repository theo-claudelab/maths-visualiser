import { Fraction, lcm } from '@/core/math/fraction';
import type { CheckResult, Line, Step } from '@/core/steps/types';

export class SurdError extends Error {
  name = 'SurdError';
}

// ─── Exact surd values: a sum of (fraction) × √(square-free whole number) ──

/** radicand → coefficient. Radicand 1 is the plain number part. */
export type Surd = Map<bigint, Fraction>;

/** n = k² × m with m square-free. */
export function squareOut(n: bigint): [bigint, bigint] {
  let k = 1n;
  let m = n;
  for (let f = 2n; f * f <= m; f++) {
    while (m % (f * f) === 0n) {
      m /= f * f;
      k *= f;
    }
  }
  return [k, m];
}

const clean = (s: Surd): Surd => new Map([...s].filter(([, c]) => !c.isZero()).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const rational = (f: Fraction): Surd => clean(new Map([[1n, f]]));
function rootOf(f: Fraction): Surd {
  if (f.isNegative()) throw new SurdError("You can't square root a negative number.");
  // √(p/q) = √(pq) / q
  const [k, m] = squareOut(f.n * f.d);
  return clean(new Map([[m, Fraction.of(k, f.d)]]));
}
function add(a: Surd, b: Surd, sign = 1): Surd {
  const out = new Map(a);
  for (const [r, c] of b) out.set(r, (out.get(r) ?? Fraction.ZERO).add(sign > 0 ? c : c.neg()));
  return clean(out);
}
function mul(a: Surd, b: Surd): Surd {
  let out: Surd = new Map();
  for (const [r1, c1] of a)
    for (const [r2, c2] of b) {
      const [k, m] = squareOut(r1 * r2);
      out = add(out, new Map([[m, c1.mul(c2).mul(k)]]));
    }
  return out;
}
const conjugate = (s: Surd): Surd => new Map([...s].map(([r, c]) => [r, r === 1n ? c : c.neg()]));
function div(a: Surd, b: Surd): Surd {
  const terms = [...b];
  if (!terms.length) throw new SurdError("You can't divide by 0.");
  if (terms.length === 1) {
    const [r, c] = terms[0];
    // a / (c√r) = a√r / (c r)
    return mul(a, new Map([[r, Fraction.ONE.div(c.mul(Fraction.of(r)))]]));
  }
  const irr = terms.filter(([r]) => r !== 1n);
  if (terms.length === 2 && irr.length === 1) {
    const bottom = mul(b, conjugate(b)); // a plain number: p² − q²r
    return div(mul(a, conjugate(b)), bottom);
  }
  throw new SurdError('Dividing by something with more than two parts is not supported.');
}
export const sameSurd = (a: Surd, b: Surd) => add(a, b, -1).size === 0;

// ─── Writing surds ──────────────────────────────────────────────────────────

const root = (r: bigint) => `\\sqrt{${r}}`;
/** One term with its sign: "+ 3\sqrt{2}", "- \sqrt{5}", "+ 7". */
function termTex(r: bigint, c: Fraction, first: boolean): string {
  const mag = c.abs();
  const sign = c.isNegative() ? '-' : first ? '' : '+';
  let body: string;
  if (r === 1n) body = mag.d === 1n ? `${mag.n}` : `\\frac{${mag.n}}{${mag.d}}`;
  else if (mag.d === 1n) body = `${mag.n === 1n ? '' : mag.n}${root(r)}`;
  else body = `\\frac{${mag.n === 1n ? '' : mag.n}${root(r)}}{${mag.d}}`;
  return first ? `${sign}${body}` : `${sign} ${body}`;
}
export function surdTex(s: Surd): string {
  const terms = [...s];
  if (!terms.length) return '0';
  // A shared denominator reads better as one fraction: (3 + √5)/2
  const den = terms.reduce((a, [, c]) => lcm(a, c.d), 1n);
  if (den > 1n && terms.length > 1) {
    const top = new Map(terms.map(([r, c]) => [r, c.mul(den)]));
    return `\\frac{${surdTex(top)}}{${den}}`;
  }
  return terms.map(([r, c], i) => termTex(r, c, i === 0)).join(' ');
}

// ─── Reading ────────────────────────────────────────────────────────────────

type Node =
  | { t: 'num'; v: Fraction }
  | { t: 'root'; arg: Node }
  | { t: 'add' | 'sub' | 'mul' | 'div'; l: Node; r: Node }
  | { t: 'pow'; base: Node; n: number }
  | { t: 'neg'; arg: Node }
  | { t: 'group'; inner: Node };

/** √72, 2√3 + √12, (2 + √3)(1 − √3), 5/√2, sqrt(8), root 50 … */
export function parseSurd(input: string): Node {
  const s = input
    .replace(/[−–]/g, '-')
    .replace(/sqrt\s*/gi, '√')
    .replace(/\broot\s*(?:of\s*)?/gi, '√')
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/(\d|\))\s*x\s*(?=[\d√(])/gi, '$1*');
  let i = 0;
  const peek = () => {
    while (s[i] === ' ') i++;
    return s[i];
  };
  const num = (): Node => {
    const m = /^\d+(?:\.\d+)?/.exec(s.slice(i));
    if (!m) throw new SurdError(`I couldn't read "${s.slice(i, i + 6) || input}".`);
    i += m[0].length;
    return { t: 'num', v: Fraction.parse(m[0]) };
  };
  const primary = (): Node => {
    const c = peek();
    if (c === '(') {
      i++;
      const inner = expr();
      if (peek() !== ')') throw new SurdError('A parenthesis is missing a ")".');
      i++;
      return { t: 'group', inner };
    }
    if (c === '√') {
      i++;
      // √72, √(72), √(3/4)
      const arg = peek() === '(' ? primary() : num();
      // √(72) is just √72
      return { t: 'root', arg: arg.t === 'group' && arg.inner.t === 'num' ? arg.inner : arg };
    }
    if (c && /\d/.test(c)) return num();
    throw new SurdError(c ? `I don't understand "${c}" here.` : 'Something is missing at the end.');
  };
  const power = (): Node => {
    let base = primary();
    while (peek() === '^') {
      i++;
      const m = /^\d+/.exec(s.slice(i));
      if (!m) throw new SurdError('Powers must be whole numbers.');
      i += m[0].length;
      base = { t: 'pow', base, n: Number(m[0]) };
    }
    return base;
  };
  const unary = (): Node => {
    if (peek() === '-') {
      i++;
      return { t: 'neg', arg: unary() };
    }
    if (peek() === '+') {
      i++;
      return unary();
    }
    return power();
  };
  const term = (): Node => {
    let l = unary();
    for (;;) {
      const c = peek();
      if (c === '*' || c === '/') {
        i++;
        l = { t: c === '*' ? 'mul' : 'div', l, r: unary() };
      } else if (c === '√' || c === '(' || (c && /\d/.test(c) && l.t !== 'num')) {
        l = { t: 'mul', l, r: power() }; // 2√3, 3(2 + √5), √2√3
      } else return l;
    }
  };
  const expr = (): Node => {
    let l = term();
    for (let c = peek(); c === '+' || c === '-'; c = peek()) {
      i++;
      l = { t: c === '+' ? 'add' : 'sub', l, r: term() };
    }
    return l;
  };
  const tree = expr();
  if (peek() !== undefined) throw new SurdError(`I don't understand "${s.slice(i)}".`);
  return tree;
}

export function value(n: Node): Surd {
  switch (n.t) {
    case 'num':
      return rational(n.v);
    case 'root': {
      const inner = value(n.arg);
      const terms = [...inner];
      if (terms.length > 1 || (terms.length === 1 && terms[0][0] !== 1n)) throw new SurdError('Only square roots of numbers are supported, like √72.');
      return rootOf(terms[0]?.[1] ?? Fraction.ZERO);
    }
    case 'group':
      return value(n.inner);
    case 'neg':
      return mul(value(n.arg), rational(Fraction.of(-1)));
    case 'add':
      return add(value(n.l), value(n.r));
    case 'sub':
      return add(value(n.l), value(n.r), -1);
    case 'mul':
      return mul(value(n.l), value(n.r));
    case 'div':
      return div(value(n.l), value(n.r));
    case 'pow': {
      if (n.n > 12) throw new SurdError('That power is too high.');
      let out = rational(Fraction.ONE);
      for (let k = 0; k < n.n; k++) out = mul(out, value(n.base));
      return out;
    }
  }
}

const hasRoot = (n: Node): boolean =>
  n.t === 'root' || (n.t === 'group' && hasRoot(n.inner)) || (n.t === 'neg' && hasRoot(n.arg)) || (n.t === 'pow' && hasRoot(n.base)) || ('l' in n && (hasRoot(n.l) || hasRoot(n.r)));

/** A simple term k√n (or a number): returns [k, n] with n possibly not simplified. */
function simpleTerm(n: Node): [Fraction, bigint] | null {
  if (n.t === 'num') return [n.v, 1n];
  if (n.t === 'root' && n.arg.t === 'num' && n.arg.v.d === 1n) return [Fraction.ONE, n.arg.v.n];
  if (n.t === 'neg') {
    const s = simpleTerm(n.arg);
    return s && [s[0].neg(), s[1]];
  }
  if (n.t === 'mul') {
    const a = simpleTerm(n.l);
    const b = simpleTerm(n.r);
    if (a && b && (a[1] === 1n || b[1] === 1n)) return [a[0].mul(b[0]), a[1] * b[1]];
  }
  return null;
}
/** The signed simple terms of a sum, or null. */
function sumTerms(n: Node, sign = 1): [Fraction, bigint][] | null {
  if (n.t === 'add' || n.t === 'sub') {
    const a = sumTerms(n.l, sign);
    const b = sumTerms(n.r, n.t === 'sub' ? -sign : sign);
    return a && b ? [...a, ...b] : null;
  }
  if (n.t === 'group') return sumTerms(n.inner, sign);
  const t = simpleTerm(n);
  return t ? [[sign < 0 ? t[0].neg() : t[0], t[1]]] : null;
}
const tTex = (c: Fraction, r: bigint, first: boolean) => termTex(r, c, first);
const sumTex = (ts: [Fraction, bigint][]) => ts.map(([c, r], i) => tTex(c, r, i === 0)).join(' ');

export type SurdKind = 'simplify' | 'collect' | 'multiply' | 'divide' | 'expand' | 'rationalise';

export interface SurdSolution {
  kind: SurdKind;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  value: Surd;
  /** Square numbers that divide the radicand, and the largest, for the simplify picture. */
  squares?: { n: bigint; all: bigint[]; best: bigint; step: number };
  /** The multiplication grid for expanding brackets. */
  grid?: { rows: string[]; cols: string[]; cells: string[][]; step: number };
  /** Like surds grouped by colour. */
  groups?: { tex: string; radicand: bigint }[];
}

export function readSurds(input: string): Node | null {
  const t = input.trim();
  if (!/√|\bsqrt\b|\broot\b|\bsurds?\b|\brationali[sz]e\b/i.test(t)) return null;
  const text = t.replace(/^\s*(simplify|expand(?: and simplify)?|rationali[sz]e(?: the denominator(?: of)?)?|work out|calculate|evaluate|write|express)\b\s*:?\s*/i, '').replace(/\s+(?:in (?:its )?simplest (?:surd )?form|as a surd|fully)\s*$/i, '');
  if (/[a-wyz]/i.test(text.replace(/sqrt|root|x/gi, ''))) return null;
  try {
    return parseSurd(text);
  } catch (e) {
    if (e instanceof SurdError) throw e;
    throw e;
  }
}

export function solveSurds(input: string): SurdSolution {
  const node = readSurds(input);
  if (!node) throw new SurdError('Try "simplify √72" or "(2 + √3)(1 − √3)".');
  if (!hasRoot(node)) throw new SurdError('There is no square root in that.');
  const v = value(node);
  if (node.t === 'div') {
    const [a, b] = [simpleTerm(node.l), simpleTerm(node.r)];
    // √72 ÷ √2: just divide under one root
    if (a && b && a[1] !== 1n && b[1] !== 1n) return multiplyDivide(node, v);
    if (hasRoot(node.r)) return rationalise(node, v);
  }
  const terms = sumTerms(node);
  if (terms && terms.length === 1) return simplifyOne(terms[0], v);
  if (terms) return collect(terms, v);
  if ((node.t === 'mul' || node.t === 'pow') && containsGroup(node)) return expand(node, v);
  if (node.t === 'mul' || node.t === 'div') return multiplyDivide(node, v);
  return generic(node, v);
}
const containsGroup = (n: Node): boolean => n.t === 'group' || (n.t === 'pow' && containsGroup(n.base)) || (n.t === 'neg' && containsGroup(n.arg)) || ('l' in n && (containsGroup(n.l) || containsGroup(n.r)));

function nodeTex(n: Node): string {
  switch (n.t) {
    case 'num':
      return n.v.toLatex({ decimals: true });
    case 'root':
      return `\\sqrt{${n.arg.t === 'group' ? nodeTex(n.arg.inner) : nodeTex(n.arg)}}`;
    case 'group':
      return `\\left(${nodeTex(n.inner)}\\right)`;
    case 'neg':
      return `-${nodeTex(n.arg)}`;
    case 'add':
      return `${nodeTex(n.l)} + ${nodeTex(n.r)}`;
    case 'sub':
      return `${nodeTex(n.l)} - ${nodeTex(n.r)}`;
    case 'mul':
      return n.l.t === 'num' && n.r.t !== 'num' ? `${nodeTex(n.l)}${nodeTex(n.r)}` : `${nodeTex(n.l)} \\times ${nodeTex(n.r)}`;
    case 'div':
      return `\\frac{${nodeTex(n.l)}}{${n.r.t === 'group' ? nodeTex(n.r.inner) : nodeTex(n.r)}}`;
    case 'pow':
      return `${nodeTex(n.base)}^{${n.n}}`;
  }
}

const SQUARES = (n: bigint) => {
  const out: bigint[] = [];
  for (let k = 2n; k * k <= n; k++) if (n % (k * k) === 0n) out.push(k * k);
  return out;
};

/** The working for √n = √(a × b) = √a × √b = k√b. */
function simplifyLines(n: bigint): string[] {
  const [k, m] = squareOut(n);
  if (k === 1n) return [];
  if (m === 1n) return [`\\sqrt{${n}} = ${k}`];
  return [`\\sqrt{${n}} = \\sqrt{${k * k} \\times ${m}}`, `= \\sqrt{${k * k}} \\times \\sqrt{${m}}`, `= ${k}\\sqrt{${m}}`];
}

function simplifyOne([c, n]: [Fraction, bigint], v: Surd): SurdSolution {
  const q = tTex(c, n, true);
  const start: Line = [{ id: 'q', tex: q }];
  const steps: Step[] = [];
  const [k, m] = squareOut(n);
  const all = SQUARES(n);
  if (k === 1n) {
    steps.push({ title: 'No square number divides it', latex: q, explanation: `None of $4, 9, 16, 25, \\ldots$ go into $${n}$, so $\\sqrt{${n}}$ is already as simple as it gets.`, tone: 'key' });
  } else {
    steps.push({
      title: `Find the biggest square number that goes into $${n}$: $${k * k}$`,
      frames: [[{ id: 'q', tex: `${c.eq(1) ? '' : c.toLatex()}\\sqrt{${k * k} \\times ${m}}`, tone: 'focus' }]],
      latex: `${n} = ${k * k} \\times ${m}`,
      explanation: `Square numbers that go into $${n}$: ${all.map((x) => `$${x}$`).join(', ')}. Use the biggest, $${k * k}$, so it simplifies in one go.`,
      hint: `Which square numbers (4, 9, 16, 25, 36…) divide ${n}?`,
      tone: 'key',
    });
    const lines = simplifyLines(n);
    steps.push({
      title: `Split the root: $\\sqrt{${k * k}} = ${k}$`,
      frames: lines.map((l) => [{ id: 'q', tex: c.eq(1) ? l : `${c.toLatex()} \\times ${l.replace(/^= /, '')}`, tone: 'new' as const }]),
      latex: `\\sqrt{${n}} = ${k}\\sqrt{${m}}`,
      explanation: `$\\sqrt{ab} = \\sqrt{a} \\times \\sqrt{b}$, and $\\sqrt{${k * k}} = ${k}$.${c.eq(1) ? '' : ` Then multiply by the $${c.toLatex()}$ in front.`}`,
      hint: 'Square root the square number.',
    });
  }
  const answer = surdTex(v);
  steps.push({ title: 'Answer', latex: `${q} = ${answer}`, tone: 'result' });
  return { kind: 'simplify', question: q, start, steps, answer, value: v, squares: { n, all, best: k * k, step: 0 } };
}

function collect(terms: [Fraction, bigint][], v: Surd): SurdSolution {
  const q = sumTex(terms);
  const start: Line = [{ id: 'q', tex: q }];
  const steps: Step[] = [];
  const simplified = terms.map(([c, n]) => {
    const [k, m] = squareOut(n);
    return [c.mul(k), m] as [Fraction, bigint];
  });
  if (simplified.some(([, m], i) => m !== terms[i][1])) {
    const which = terms.filter(([, n]) => squareOut(n)[0] > 1n).map(([, n]) => `$${simplifyLines(n).join(' ').replace(/= /g, '= ')}$`);
    steps.push({
      title: 'Simplify each radical first',
      frames: [[{ id: 'q', tex: sumTex(simplified), tone: 'new' }]],
      latex: sumTex(simplified),
      explanation: `${which.join('; ')}. Now you can see which ones are alike.`,
      hint: 'Can any of the roots be simplified?',
      tone: 'key',
    });
  }
  const answer = surdTex(v);
  steps.push({
    title: 'Collect like radicals',
    frames: [[{ id: 'q', tex: answer, tone: 'merge' }]],
    latex: answer,
    explanation: `Like radicals have the same number under the root, and add like like terms in algebra: $2\\sqrt{3} + 5\\sqrt{3} = 7\\sqrt{3}$, just like $2x + 5x = 7x$. Different roots can't be combined.`,
    hint: 'Add the numbers in front of matching roots.',
  });
  steps.push({ title: 'Answer', latex: `${q} = ${answer}`, tone: 'result' });
  return { kind: 'collect', question: q, start, steps, answer, value: v, groups: simplified.map(([c, m], i) => ({ tex: tTex(c, m, i === 0), radicand: m })) };
}

type Bin = Extract<Node, { l: Node }>;

function multiplyDivide(node: Bin, v: Surd): SurdSolution {
  const a = simpleTerm(node.l);
  const b = simpleTerm(node.r);
  const q = nodeTex(node);
  const start: Line = [{ id: 'q', tex: q }];
  if (!a || !b) return generic(node, v);
  const steps: Step[] = [];
  const [ca, ra] = a;
  const [cb, rb] = b;
  const times = node.t === 'mul';
  const coef = times ? ca.mul(cb) : ca.div(cb);
  const inner = times ? Fraction.of(ra * rb) : Fraction.of(ra, rb);
  const innerTex = inner.d === 1n ? `${inner.n}` : `\\frac{${inner.n}}{${inner.d}}`;
  const together = `${coef.eq(1) ? '' : coef.toLatex()}\\sqrt{${innerTex}}`;
  steps.push({
    title: times ? 'Multiply the numbers, then multiply the roots' : 'Divide the numbers, then divide the roots',
    frames: [[{ id: 'q', tex: together, tone: 'new' }]],
    latex: together,
    explanation: times ? `$\\sqrt{a} \\times \\sqrt{b} = \\sqrt{ab}$: $\\sqrt{${ra}} \\times \\sqrt{${rb}} = \\sqrt{${ra * rb}}$.${coef.eq(1) ? '' : ` The numbers in front multiply: $${ca.toLatex()} \\times ${cb.toLatex()} = ${coef.toLatex()}$.`}` : `$\\dfrac{\\sqrt{a}}{\\sqrt{b}} = \\sqrt{\\dfrac{a}{b}}$.`,
    hint: times ? '√a × √b = √(ab).' : '√a ÷ √b = √(a ÷ b).',
    tone: 'key',
  });
  const answer = surdTex(v);
  if (answer !== together) {
    steps.push({
      title: 'Simplify',
      frames: [[{ id: 'q', tex: answer, tone: 'merge' }]],
      latex: answer,
      explanation: inner.d === 1n && squareOut(inner.n)[0] > 1n ? `$${simplifyLines(inner.n).join(' ')}$${coef.eq(1) ? '' : `, then multiply by $${coef.toLatex()}$`}.` : 'Tidy it into its simplest form (no square numbers under the root, no root on the bottom).',
      hint: 'Is there a square number under the root?',
    });
  }
  steps.push({ title: 'Answer', latex: `${q} = ${answer}`, tone: 'result' });
  return { kind: times ? 'multiply' : 'divide', question: q, start, steps, answer, value: v };
}

function expand(node: Node, v: Surd): SurdSolution {
  const q = nodeTex(node);
  const start: Line = [{ id: 'q', tex: q }];
  // Two brackets (or a bracket squared, or a number times a bracket)
  let L: Node;
  let R: Node;
  if (node.t === 'pow' && node.n === 2) [L, R] = [node.base, node.base];
  else if (node.t === 'mul') [L, R] = [node.l, node.r];
  else return generic(node, v);
  const lt = sumTerms(L);
  const rt = sumTerms(R);
  if (!lt || !rt) return generic(node, v);
  const steps: Step[] = [];
  const products = lt.map(([c1, r1]) => rt.map(([c2, r2]) => [c1.mul(c2), r1 * r2] as [Fraction, bigint]));
  const flat = products.flat();
  const raw = sumTex(flat);
  steps.push({
    title: node.t === 'pow' ? 'Write it as two sets of parentheses and multiply out' : lt.length > 1 && rt.length > 1 ? 'Multiply every term by every term' : 'Multiply out the parentheses',
    frames: [[{ id: 'q', tex: raw, tone: 'new' }]],
    latex: raw,
    explanation: `${node.t === 'pow' ? `Squaring parentheses means multiplying it by itself. ` : ''}Like expanding $(a + b)(c + d)$: each term in the first parentheses times each term in the second. $\\sqrt{a} \\times \\sqrt{b} = \\sqrt{ab}$.`,
    hint: 'First × first, first × second, second × first, second × second.',
    tone: 'key',
  });
  const gridStep = 0;
  // √a × √a = a and other simplifications
  const tidy = flat.map(([c, r]) => {
    const [k, m] = squareOut(r);
    return [c.mul(k), m] as [Fraction, bigint];
  });
  if (tidy.some(([, m], i) => m !== flat[i][1])) {
    steps.push({
      title: 'Simplify each term',
      frames: [[{ id: 'q', tex: sumTex(tidy), tone: 'new' }]],
      latex: sumTex(tidy),
      explanation: 'A root times itself is just the number: $\\sqrt{3} \\times \\sqrt{3} = 3$. Simplify any other roots too.',
      hint: 'What is √3 × √3?',
    });
  }
  const answer = surdTex(v);
  steps.push({ title: 'Collect like terms', frames: [[{ id: 'q', tex: answer, tone: 'merge' }]], latex: answer, explanation: 'Add the plain numbers together, and the matching radicals together.', hint: 'Which terms are alike?' });
  steps.push({ title: 'Answer', latex: `${q} = ${answer}`, tone: 'result' });
  return {
    kind: 'expand',
    question: q,
    start,
    steps,
    answer,
    value: v,
    grid: { rows: lt.map(([c, r]) => tTex(c, r, true)), cols: rt.map(([c, r]) => tTex(c, r, true)), cells: products.map((row) => row.map(([c, r]) => tTex(c, r, true))), step: gridStep },
  };
}

function rationalise(node: Bin, v: Surd): SurdSolution {
  const q = nodeTex(node);
  const start: Line = [{ id: 'q', tex: q }];
  const steps: Step[] = [];
  const top = value(node.l);
  const bottom = value(node.r);
  const bt = [...bottom];
  let by: Surd;
  if (bt.length === 1) {
    by = new Map([[bt[0][0], Fraction.ONE]]);
    steps.push({
      title: `Multiply top and bottom by $\\sqrt{${bt[0][0]}}$`,
      frames: [[{ id: 'q', tex: `${q} \\times \\frac{\\sqrt{${bt[0][0]}}}{\\sqrt{${bt[0][0]}}}`, tone: 'focus' }]],
      latex: `${q} \\times \\frac{\\sqrt{${bt[0][0]}}}{\\sqrt{${bt[0][0]}}}`,
      explanation: `$\\sqrt{${bt[0][0]}} \\times \\sqrt{${bt[0][0]}} = ${bt[0][0]}$, which gets rid of the root on the bottom. Multiplying by $\\frac{\\sqrt{${bt[0][0]}}}{\\sqrt{${bt[0][0]}}} = 1$ doesn't change the value.`,
      hint: 'What can you multiply a root by to make it a whole number?',
      tone: 'key',
    });
  } else {
    // Flip the sign in the middle, keeping the order it was written in: (√5 − 2) → (√5 + 2)
    const written = sumTerms(node.r);
    by = written && written.length === 2 ? add(rational(Fraction.ZERO), new Map([[written[0][1], written[0][0]]])) : conjugate(bottom);
    if (written && written.length === 2) by = add(by, new Map([[written[1][1], written[1][0].neg()]]));
    const byTex = written && written.length === 2 ? sumTex([written[0], [written[1][0].neg(), written[1][1]]]) : surdTex(by);
    steps.push({
      title: `Multiply top and bottom by $${byTex}$`,
      frames: [[{ id: 'q', tex: `${q} \\times \\frac{${byTex}}{${byTex}}`, tone: 'focus' }]],
      latex: `${q} \\times \\frac{${byTex}}{${byTex}}`,
      explanation: `Change the sign in the middle of the bottom. Then the bottom is a difference of two squares, $(a + b)(a - b) = a^2 - b^2$, and the roots cancel out.`,
      hint: 'Use the same two terms with the sign in the middle flipped.',
      tone: 'key',
    });
  }
  const newTop = mul(top, by);
  const newBottom = mul(bottom, by);
  const frac = `\\frac{${surdTex(newTop)}}{${surdTex(newBottom)}}`;
  steps.push({
    title: 'Multiply out the top and the bottom',
    frames: [[{ id: 'q', tex: frac, tone: 'new' }]],
    latex: frac,
    explanation: `The bottom is now a whole number: $${surdTex(newBottom)}$.`,
    hint: 'Multiply out both.',
  });
  const answer = surdTex(v);
  if (answer !== frac) steps.push({ title: 'Simplify', frames: [[{ id: 'q', tex: answer, tone: 'merge' }]], latex: answer, explanation: 'Cancel any common factor, and simplify any roots.', hint: 'Does anything cancel?' });
  steps.push({ title: 'Answer', latex: `${q} = ${answer}`, tone: 'result' });
  return { kind: 'rationalise', question: q, start, steps, answer, value: v };
}

function generic(node: Node, v: Surd): SurdSolution {
  const q = nodeTex(node);
  const answer = surdTex(v);
  return {
    kind: 'simplify',
    question: q,
    start: [{ id: 'q', tex: q }],
    steps: [
      { title: 'Work it out', frames: [[{ id: 'q', tex: answer, tone: 'new' }]], latex: answer, explanation: 'Multiply out any parentheses, simplify each root, and collect like radicals.', tone: 'key' },
      { title: 'Answer', latex: `${q} = ${answer}`, tone: 'result' },
    ],
    answer,
    value: v,
  };
}

// ─── Checking ───────────────────────────────────────────────────────────────

/** In simplest form: no square factor under any root, no root on the bottom, like surds collected. */
function simplest(n: Node): boolean {
  if (n.t === 'root') return n.arg.t === 'num' && n.arg.v.d === 1n && squareOut(n.arg.v.n)[0] === 1n;
  if (n.t === 'div') return !hasRoot(n.r) && simplest(n.l);
  if (n.t === 'group') return simplest(n.inner);
  if (n.t === 'neg') return simplest(n.arg);
  if (n.t === 'pow') return !hasRoot(n.base);
  if ('l' in n) return simplest(n.l) && simplest(n.r);
  return true;
}

export function checkSurds(input: string, sol: SurdSolution): CheckResult {
  const text = input.trim();
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  let node: Node;
  let v: Surd;
  try {
    node = parseSurd(text);
    v = value(node);
  } catch {
    return { status: 'invalid', message: 'Write it like 6√2 or 3 + 2√5 (√ is in the symbols drawer, or type sqrt).' };
  }
  if (!sameSurd(v, sol.value)) return { status: 'incorrect', message: 'Not quite. Check each step.' };
  if (!simplest(node)) {
    return { status: 'partial', message: hasRoot(node) && node.t === 'div' && hasRoot(node.r) ? 'Right value, but there is still a root on the bottom.' : 'Right value, but it can be simplified further.' };
  }
  const terms = sumTerms(node);
  if (terms && new Set(terms.map(([, r]) => squareOut(r)[1])).size < terms.length) return { status: 'partial', message: 'Right value. Now collect the like radicals.' };
  return { status: 'correct', message: 'Correct!' };
}
