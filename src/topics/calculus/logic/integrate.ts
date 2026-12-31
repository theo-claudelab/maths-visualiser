import { Fraction } from '@/core/math/fraction';
import type { Step } from '@/core/steps/types';
import { EULER, ONE, TWO, ZERO, add, div, fn, fromPoly, has, is, isNum, mul, neat, neg, num, poly, pow, put, same, split, sub, tex, v } from './expr';
import type { E } from './expr';
import { derive, isPower } from './differentiate';

/** An integral, and how it was found. `null` means this can't do it. */
export interface Found { answer: E; steps: Step[] }

const sign = (e: E, x: string) => `\\int ${e.t === '+' ? `\\left(${tex(e)}\\right)` : tex(e)}\\,d${x}`;
const over = (a: E, f: Fraction) => mul(num(f.inv()), a);
/** a x + b, as [a, b]. */
function line(e: E, x: string): [E, E] | null {
  if (e.t === 'v' && e.name === x) return [ONE, ZERO];
  const parts = e.t === '+' ? e.a : [e];
  const slope = parts.filter((k) => has(k, x)).map((k) => div(k, v(x)));
  if (!slope.length || slope.some((s) => has(s, x))) return null;
  return [add(...slope), add(...parts.filter((k) => !has(k, x)))];
}
const half = Fraction.of(-1, 2);

/** The ones known by heart, of u. */
function standard(e: E, u: string): E | null {
  const U = v(u);
  if (!has(e, u)) return mul(e, U);
  if (same(e, U)) return mul(num(Fraction.of(1, 2)), pow(U, TWO));
  if (e.t === '^' && same(e.b, U) && !has(e.p, u)) return is(e.p, -1) ? fn('ln', fn('abs', U)) : div(pow(U, add(e.p, ONE)), add(e.p, ONE));
  if (e.t === '^' && !has(e.b, u) && same(e.p, U)) return div(e, fn('ln', e.b));
  if (e.t === 'f' && same(e.a, U)) {
    if (e.f === 'sin') return neg(fn('cos', U));
    if (e.f === 'cos') return fn('sin', U);
    if (e.f === 'tan') return neg(fn('ln', fn('abs', fn('cos', U))));
    if (e.f === 'cot') return fn('ln', fn('abs', fn('sin', U)));
    if (e.f === 'sec') return fn('ln', fn('abs', add(fn('sec', U), fn('tan', U))));
  }
  if (e.t === '^' && is(e.p, 2) && e.b.t === 'f' && same(e.b.a, U)) {
    if (e.b.f === 'sec') return fn('tan', U);
    if (e.b.f === 'csc') return neg(fn('cot', U));
  }
  if (same(e, mul(fn('sec', U), fn('tan', U)))) return fn('sec', U);
  if (same(e, pow(add(pow(U, TWO), ONE), num(-1)))) return fn('atan', U);
  if (same(e, pow(sub(ONE, pow(U, TWO)), num(half)))) return fn('asin', U);
  return null;
}

export function integrate(e: E, x: string, depth = 0): Found | null {
  if (depth > 5) return null;
  const X = v(x);
  const [n, bare] = split(e);
  // Letters that stand for numbers come out too
  const constants = bare.t === '*' ? bare.a.filter((k) => !has(k, x)) : [];
  if (constants.length && has(e, x)) {
    const front = mul(num(n), ...constants);
    const inner = integrate(div(e, front), x, depth);
    return inner && { answer: mul(front, inner.answer), steps: [{ title: `Bring the $${tex(front)}$ outside`, latex: `${tex(front)} ${sign(div(e, front), x)}`, explanation: 'A constant can wait outside the integral.', hint: 'Is anything not changing with $' + x + '$?' }, ...inner.steps] };
  }

  const p = poly(e, x);
  const big = e.t === '^' || (bare.t === '^' && isNum(bare.p) && bare.p.v.gt(3) && bare.b.t === '+');
  if (p && !(big && bare.t === '^' && isNum(bare.p) && bare.p.v.gt(3) && bare.b.t === '+')) {
    const open = fromPoly(p, x);
    const answer = fromPoly([Fraction.ZERO, ...p.map((c, i) => c.div(i + 1))], x);
    const steps: Step[] = [];
    if (!same(open, e)) steps.push({ title: 'Multiply it out', latex: `${sign(e, x)} = ${sign(open, x)}`, explanation: 'Then every term is just a power of $' + x + '$.', hint: 'Can you turn it into separate powers?' });
    steps.push(powerStep(open.t === '+' ? open.a : [open], x));
    return { answer, steps };
  }
  if (e.t === '+') {
    if (e.a.every((k) => isPower(k, x))) {
      const parts = e.a.map((k) => { const [m, b] = split(k); return mul(num(m), standard(b, x)!); });
      return { answer: add(...parts), steps: [powerStep(e.a, x)] };
    }
    const parts = e.a.map((k) => integrate(k, x, depth + 1));
    if (parts.some((q) => !q)) return null;
    return { answer: add(...parts.map((q) => q!.answer)), steps: [{ title: 'Take it one term at a time', latex: e.a.map((k, i) => `${i ? ' + ' : ''}${sign(k, x)}`).join(''), explanation: 'The integral of a sum is the sum of the integrals.', hint: 'Can you do each part separately?' }, ...parts.flatMap((q) => q!.steps)] };
  }
  if (isPower(e, x)) {
    const s = standard(bare, x);
    return s && { answer: mul(num(n), s), steps: [powerStep([e], x)] };
  }
  const known = standard(bare, x);
  if (known) return { answer: mul(num(n), known), steps: [{ title: 'Use a standard integral', latex: `${sign(e, x)} = ${tex(mul(num(n), known))}`, explanation: `Work backwards: which function has the derivative $${tex(bare)}$?`, hint: 'What differentiates to give this?', tone: 'key' }] };

  // Multiply out x(…) and split a sum over a power: (x² + 1)/x is x + 1/x
  if (bare.t === '*') {
    const sum = bare.a.find((k) => k.t === '+');
    if (sum?.t === '+') {
      const rest = mul(num(n), ...bare.a.filter((k) => k !== sum));
      const open = add(...sum.a.map((k) => mul(k, rest)));
      if (isPower(rest, x) && open.t === '+' && open.a.every((k) => isPower(k, x))) {
        const inner = integrate(open, x, depth + 1);
        return inner && { answer: inner.answer, steps: [{ title: 'Split it up', latex: `${sign(e, x)} = ${sign(open, x)}`, explanation: 'Do the multiplying or dividing on each term first. Then they are all powers.', hint: 'Can you turn it into separate powers?' }, ...inner.steps] };
      }
    }
  }
  return linear(e, x) ?? substitute(e, x, depth) ?? parts(e, x, depth) ?? squares(e, x, depth);

  function powerStep(terms: E[], letter: string): Step {
    const logs = terms.some((k) => { const [, b] = split(k); return b.t === '^' && is(b.p, -1); });
    const rows = terms.map((k) => { const [m, b] = split(k); return `${tex(k)} &\\rightarrow ${tex(mul(num(m), standard(b, letter)!))}`; });
    return { title: terms.length > 1 ? 'Add one to each power, and divide by it' : 'Add one to the power, and divide by it', latex: terms.length > 1 ? `\\begin{aligned} ${rows.join(' \\\\ ')} \\end{aligned}` : `${sign(terms[0], letter)} = ${tex(mul(num(split(terms[0])[0]), standard(split(terms[0])[1], letter)!))}`, explanation: `It's the power rule backwards: $${letter}^n$ becomes $\\frac{${letter}^{n+1}}{n+1}$.${logs ? ` The exception is $\\frac{1}{${letter}}$, which becomes $\\ln|${letter}|$.` : ''}`, hint: 'Undo the power rule: what would differentiate to give this?', tone: 'key' };
  }
  /** A standard one with ax + b where the x would be. */
  function linear(f: E, letter: string): Found | null {
    const [m, b] = split(f);
    const inside = b.t === 'f' ? b.a : b.t === '^' ? (has(b.p, letter) ? b.p : b.b.t === 'f' ? b.b.a : b.b) : null;
    const l = inside && line(inside, letter);
    if (!inside || !l || same(inside, X)) return null;
    const u = v('u');
    const outer = b.t === 'f' ? fn(b.f, u) : b.t === '^' ? (has(b.p, letter) ? pow(b.b, u) : b.b.t === 'f' ? pow(fn(b.b.f, u), b.p) : pow(u, b.p)) : null;
    const s = outer && !has(outer, letter) && standard(outer, 'u');
    if (!s) return null;
    const answer = mul(num(m), div(put(s, 'u', inside), l[0]));
    return { answer, steps: [
      { title: `Think of $${tex(inside)}$ as one thing`, latex: `\\int ${tex(outer)}\\,du = ${tex(s)}`, explanation: `If it were just $u$, this would be a standard integral.`, hint: `What if the $${tex(inside)}$ were a plain letter?` },
      { title: `Divide by $${tex(l[0])}$`, latex: `${sign(f, letter)} = ${tex(answer)}`, explanation: `Differentiating this would multiply by $${tex(l[0])}$ (the chain rule), so divide by it to undo that.`, hint: 'What extra number would the chain rule bring in? Cancel it.', tone: 'key' },
    ] };
  }
}

/** Pull the number out of a sum, so 2x + 2 and x + 1 count as the same thing. */
function primitive(e: E): E {
  if (e.t !== '+') return e;
  const lead = split(e.a.find((k) => has(k, 'x')) ?? e.a[0])[0];
  return lead.eq(1) ? e : mul(num(lead), add(...e.a.map((k) => over(k, lead))));
}
const tidy = (e: E): E => (e.t === '*' ? mul(...e.a.map((k) => (k.t === '^' ? pow(primitive(k.b), k.p) : primitive(k)))) : e.t === '^' ? pow(primitive(e.b), e.p) : primitive(e));

/** Finds an inside whose derivative is sitting there too. */
function substitute(e: E, x: string, depth: number): Found | null {
  const u = x === 'u' ? 'w' : 'u';
  const tries: E[] = [];
  const look = (k: E) => {
    if (k.t === '^') {
      if (has(k.p, x)) tries.push(k.p);
      if (has(k.b, x)) (tries.push(k.b), look(k.b));
    } else if (k.t === 'f') (tries.push(k.a, k), look(k.a));
    else if (k.t === '*') k.a.forEach(look);
    else if (k.t === '+') tries.push(k);
  };
  look(e);
  const seen = tries.filter((g, i) => has(g, x) && !(g.t === 'v') && tries.findIndex((h) => same(h, g)) === i).sort((a, b) => tex(b).length - tex(a).length);
  for (const g of seen) {
    const dg = tidy(neat(derive(g, x), x));
    // Swap g for u first, then cancel what is left of the x's with du
    const swapped = swap(e, g, v(u));
    const left = div(tidy(swapped), dg);
    if (has(left, x)) continue;
    const inner = integrate(left, u, depth + 1);
    if (!inner) continue;
    const answer = put(inner.answer, u, g);
    return { answer, steps: [
      { title: `Substitute $${u} = ${tex(g)}$`, latex: `${u} = ${tex(g)}, \\qquad d${u} = ${group(neat(derive(g, x), x))}\\,d${x}`, explanation: `Its derivative, $${tex(neat(derive(g, x), x))}$, is in the question too${is(split(left)[1], 1) || !split(left)[0].eq(1) ? ' (give or take a number)' : ''}. That is the sign to substitute.`, hint: 'Is there something whose derivative is also there?', tone: 'key' },
      { title: `Write it all in terms of $${u}$`, latex: `${sign(e, x)} = ${sign(left, u)}`, explanation: `Every $${x}$ has gone.`, hint: `Swap the $${x}$ parts for $${u}$ and $d${u}$.` },
      ...inner.steps,
      { title: `Put $${x}$ back`, latex: tex(answer), explanation: `Swap $${u}$ for $${tex(g)}$.`, hint: `What was $${u}$?` },
    ] };
  }
  return null;
}
function swap(e: E, from: E, to: E): E {
  if (same(e, from)) return to;
  switch (e.t) {
    case '+': return add(...e.a.map((k) => swap(k, from, to)));
    case '*': return mul(...e.a.map((k) => swap(k, from, to)));
    case '^': return pow(swap(e.b, from, to), swap(e.p, from, to));
    case 'f': return fn(e.f, swap(e.a, from, to));
    default: return e;
  }
}
const group = (e: E) => (e.t === '+' ? `\\left(${tex(e)}\\right)` : tex(e));

/** Integration by parts: a power of x times a sine, cosine, exponential or log. */
function parts(e: E, x: string, depth: number): Found | null {
  const [n, bare] = split(e);
  const all = bare.t === '*' ? bare.a : [bare];
  const log = all.find((k) => k.t === 'f' && ['ln', 'atan', 'asin'].includes(k.f));
  const u = log ?? all.find((k) => { const p = poly(k, x); return p && p.length > 1 && p.length <= 5; });
  if (!u) return null;
  const dv = mul(...all.filter((k) => k !== u));
  if (!log && (is(dv, 1) || poly(dv, x))) return null;
  const w = is(dv, 1) ? { answer: v(x), steps: [] } : integrate(dv, x, depth + 1);
  if (!w || (log && !poly(w.answer, x) && !isPower(w.answer, x))) return null;
  const du = neat(derive(u, x), x);
  const next = mul(du, w.answer);
  const rest = integrate(next, x, depth + 1);
  if (!rest) return null;
  const answer = mul(num(n), sub(mul(u, w.answer), rest.answer));
  const inner = mul(num(n), ONE);
  const front = is(inner, 1) ? '' : `${tex(inner)}\\left(`;
  return { answer, steps: [
    { title: 'Use integration by parts', latex: `\\int u\\,\\frac{dv}{d${x}}\\,d${x} = uv - \\int v\\,\\frac{du}{d${x}}\\,d${x}`, explanation: `It's two things multiplied, and one gets simpler when you differentiate it. Take $u = ${tex(u)}$ and $\\frac{dv}{d${x}} = ${tex(dv)}$.`, hint: 'Two different kinds of thing multiplied. Which one gets simpler when differentiated?', tone: 'key' },
    { title: 'Find the other two', latex: `\\frac{du}{d${x}} = ${tex(du)}, \\qquad v = ${tex(w.answer)}`, explanation: 'Differentiate $u$, and integrate the other.', hint: 'One down, one up.' },
    { title: 'Put them in', latex: `${front}${tex(mul(u, w.answer))} - ${sign(next, x)}${front && '\\right)'}`, explanation: 'The new integral is easier than the one you started with.', hint: '$uv$ minus the integral of the other two.' },
    ...rest.steps,
  ] };
}

/** sin² and cos² through the double angle. */
function squares(e: E, x: string, depth: number): Found | null {
  const [n, b] = split(e);
  if (b.t !== '^' || !is(b.p, 2) || b.b.t !== 'f' || !['sin', 'cos', 'tan'].includes(b.b.f)) return null;
  const a = b.b.a;
  const as = b.b.f === 'tan' ? sub(pow(fn('sec', a), TWO), ONE) : mul(num(Fraction.of(1, 2)), ONE);
  const open = b.b.f === 'tan' ? as : add(as, mul(num(Fraction.of(b.b.f === 'sin' ? -1 : 1, 2)), fn('cos', mul(TWO, a))));
  const inner = integrate(open, x, depth + 1);
  return inner && { answer: mul(num(n), inner.answer), steps: [{ title: 'Use a trig identity', latex: `${tex(b)} = ${tex(open)}`, explanation: b.b.f === 'tan' ? 'From $\\tan^2 + 1 = \\sec^2$.' : `From the double angle formula for cosine. It gets rid of the square.`, hint: 'Which identity gets rid of the square?', tone: 'key' }, ...inner.steps] };
}
export { EULER };
