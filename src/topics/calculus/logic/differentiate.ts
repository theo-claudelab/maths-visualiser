import { Fraction } from '@/core/math/fraction';
import type { Step } from '@/core/steps/types';
import { EULER, ONE, TWO, ZERO, add, div, fn, has, is, isNum, key, mul, neat, neg, num, poly, pow, same, split, sub, tex, v } from './expr';
import type { E, Fn } from './expr';
import { rawTex, toE } from './read';
import type { R } from './read';

const OUTER: Record<Fn, (a: E) => E> = {
  sin: (a) => fn('cos', a),
  cos: (a) => neg(fn('sin', a)),
  tan: (a) => pow(fn('sec', a), TWO),
  sec: (a) => mul(fn('sec', a), fn('tan', a)),
  csc: (a) => neg(mul(fn('csc', a), fn('cot', a))),
  cot: (a) => neg(pow(fn('csc', a), TWO)),
  asin: (a) => pow(sub(ONE, pow(a, TWO)), num(Fraction.of(-1, 2))),
  acos: (a) => neg(pow(sub(ONE, pow(a, TWO)), num(Fraction.of(-1, 2)))),
  atan: (a) => pow(add(pow(a, TWO), ONE), num(-1)),
  ln: (a) => pow(a, num(-1)),
  abs: (a) => div(a, fn('abs', a)),
};

/** The derivative, with no explanation. */
export function derive(e: E, x: string): E {
  if (!has(e, x)) return ZERO;
  switch (e.t) {
    case 'n': return ZERO;
    case 'v': return ONE;
    case '+': return add(...e.a.map((k) => derive(k, x)));
    case '*': return add(...e.a.map((k, i) => mul(derive(k, x), ...e.a.filter((_, j) => j !== i))));
    case 'f': return mul(OUTER[e.f](e.a), derive(e.a, x));
    case '^':
      if (!has(e.p, x)) return mul(e.p, pow(e.b, sub(e.p, ONE)), derive(e.b, x));
      if (!has(e.b, x)) return mul(e, fn('ln', e.b), derive(e.p, x));
      return mul(e, derive(mul(e.p, fn('ln', e.b)), x));
  }
}

/** Takes out whatever every term has: 2x eˣ − x² eˣ is eˣ(2x − x²). Makes quotient-rule answers cancel. */
export function common(e: E): E {
  if (e.t !== '+') return e;
  const parts = e.a.map((k) => { const [, rest] = split(k); return rest.t === '*' ? rest.a : [rest]; });
  const powerOf = (k: E): [E, E] => (k.t === '^' ? [k.b, k.p] : [k, ONE]);
  const out: E[] = [];
  for (const k of parts[0]) {
    if (is(k, 1)) continue;
    const [b, p] = powerOf(k);
    let least: E = p;
    const all = parts.every((ks) => {
      const mine = ks.map(powerOf).find(([c]) => same(c, b));
      if (!mine) return false;
      if (isNum(mine[1]) && isNum(least)) { if (mine[1].v.lt(least.v)) least = mine[1]; return true; }
      return same(mine[1], least);
    });
    if (all) out.push(pow(b, least));
  }
  if (!out.length) return e;
  const front = mul(...out);
  return mul(front, add(...e.a.map((k) => div(k, front))));
}
/** The neatest way to write a derivative. */
export function finish(e: E, x: string): E {
  const n = neat(e, x);
  if (n.t !== '+') return n;
  // Only worth it when something cancels or it gets shorter
  const c = common(n);
  return tex(c).length < tex(n).length ? c : n;
}

const D = (x: string) => `\\frac{d}{d${x}}`;
const NAMED: Partial<Record<Fn, string>> = { sin: 'sine', cos: 'cosine', tan: 'tangent', ln: 'the natural log' };

/** Everything multiplied together, with the constants pulled to one side. */
function factors(r: R, x: string): { front: E; rest: R[] } {
  const all = r.r === '*' ? r.a : r.r === 'neg' ? [{ r: 'leaf', e: num(-1), raw: '-1' } as R, ...(r.a.r === '*' ? r.a.a : [r.a])] : [r];
  return { front: mul(...all.filter((k) => !has(toE(k), x)).map(toE)), rest: all.filter((k) => has(toE(k), x)) };
}
/** A number times a power of x. */
export const isPower = (e: E, x: string): boolean => {
  const [, rest] = split(e);
  return !has(e, x) || (rest.t === 'v' && rest.name === x) || (rest.t === '^' && rest.b.t === 'v' && rest.b.name === x && !has(rest.p, x)) || (rest.t === '*' && rest.a.filter((k) => has(k, x)).length === 1 && isPower(rest.a.find((k) => has(k, x))!, x));
};
const isX = (e: E, x: string) => e.t === 'v' && e.name === x;

/** The steps for one derivative, and what it comes to. */
export function explain(r: R, x: string): { steps: Step[]; answer: E } {
  const e = toE(r);
  const raw = rawTex(r);
  const wrapped = `${D(x)}\\left(${raw}\\right)`;
  const show = (a: E) => `${wrapped} = ${tex(a)}`;
  if (!has(e, x)) return { answer: ZERO, steps: [{ title: "A constant doesn't change", latex: show(ZERO), explanation: 'There is no $' + x + '$ in it, so its derivative is $0$.', hint: 'How fast does a plain number change?' }] };

  if (r.r === '+') {
    const answer = finish(add(...r.a.map((k) => derive(toE(k), x))), x);
    if (r.a.every((k) => isPower(toE(k), x))) {
      const rows = r.a.filter((k) => has(toE(k), x)).map((k) => `${rawTex(k.r === 'neg' ? k.a : k)} &\\rightarrow ${tex(derive(toE(k.r === 'neg' ? k.a : k), x))}`);
      const constants = r.a.filter((k) => !has(toE(k), x)).map((k) => `${rawTex(k.r === 'neg' ? k.a : k)} &\\rightarrow 0`);
      return { answer, steps: [
        ...rootStep(r.a, x),
        { title: 'Use the power rule on each term', latex: `\\begin{aligned} ${[...rows, ...constants].join(' \\\\ ')} \\end{aligned}`, explanation: `Multiply by the power, then take one off the power: $${x}^n$ becomes $n${x}^{n-1}$.${constants.length ? ' A number on its own goes to $0$.' : ''}`, hint: 'Bring the power down in front, then make it one less.', tone: 'key' },
      ] };
    }
    const steps: Step[] = [{ title: 'Take it one term at a time', latex: r.a.map((k, i) => { const s = `${D(x)}\\left(${rawTex(k.r === 'neg' ? k.a : k)}\\right)`; return k.r === 'neg' ? ` - ${s}` : `${i ? ' + ' : ''}${s}`; }).join(''), explanation: 'The derivative of a sum is the sum of the derivatives.', hint: 'Can you do each part separately?' }];
    for (const k of r.a) steps.push(...explain(k.r === 'neg' ? k.a : k, x).steps);
    return { answer, steps };
  }

  const { front, rest } = factors(r, x);
  const outside = is(front, 1) ? '' : ` The $${tex(front)}$ in front just stays there.`;
  if (isPower(e, x) && r.r !== '/') {
    const answer = derive(e, x);
    return { answer, steps: [...rootStep([r], x), { title: 'Use the power rule', latex: show(answer), explanation: `Multiply by the power, then take one off the power: $${x}^n$ becomes $n${x}^{n-1}$.`, hint: 'Bring the power down in front, then make it one less.', tone: 'key' }] };
  }
  if (rest.length > 1) {
    const [u, w]: [R, R] = [rest[0], rest.length === 2 ? rest[1] : { r: '*', a: rest.slice(1) }];
    const [du, dw] = [u, w].map((k) => explain(k, x));
    const answer = finish(mul(front, add(mul(du.answer, toE(w)), mul(toE(u), dw.answer))), x);
    return { answer, steps: [
      { title: 'Two things multiplied: use the product rule', latex: `(uv)' = u'v + uv'`, explanation: `Call them $u = ${rawTex(u)}$ and $v = ${rawTex(w)}$.${outside}`, hint: 'It is one thing with an $' + x + '$ in it times another. Which rule is that?', tone: 'key' },
      ...hard(u, x, du.steps), ...hard(w, x, dw.steps),
      { title: 'Differentiate each one', latex: `u' = ${tex(du.answer)}, \\qquad v' = ${tex(dw.answer)}`, explanation: `Do $u$ and $v$ separately first.`, hint: 'Find the derivative of each on its own.' },
      { title: "Put them together: $u'v + uv'$", latex: `${is(front, 1) ? '' : `${tex(front)}\\left[`}${group(du.answer)} \\cdot ${group(toE(w), rawTex(w))} + ${group(toE(u), rawTex(u))} \\cdot ${group(dw.answer)}${is(front, 1) ? '' : '\\right]'}`, explanation: 'Each one takes a turn at being differentiated.', hint: "First times second, plus first times second's derivative…" },
    ] };
  }
  const one = rest[0];
  // A constant times something, or minus something: do the something
  if (one !== r) {
    const inner = explain(one, x);
    return { answer: finish(mul(front, inner.answer), x), steps: [...inner.steps, { title: `Multiply by the $${tex(front)}$ in front`, latex: show(finish(mul(front, inner.answer), x)), explanation: 'A number multiplying the whole thing stays where it is.', hint: 'What was in front of it?' }] };
  }
  if (r.r === '/') {
    const [u, w] = [toE(r.a), toE(r.b)];
    if (!has(w, x)) {
      const top = explain(r.a, x);
      return { answer: finish(div(top.answer, w), x), steps: [...top.steps, { title: `Divide by $${tex(w)}$`, latex: show(finish(div(top.answer, w), x)), explanation: `The bottom has no $${x}$, so it just stays underneath.`, hint: "Is there anything to differentiate on the bottom?" }] };
    }
    if (isPower(e, x) || (!has(u, x) && isPower(w, x))) {
      const answer = derive(e, x);
      const [n, bare] = split(e);
      const up = bare.t === '^' && isNum(bare.p) ? `${n.eq(1) ? '' : n.eq(-1) ? '-' : n.toLatex()}${x}^{${bare.p.v.toString()}}` : tex(e);
      return { answer, steps: [{ title: 'Write it as a power', latex: `${raw} = ${up}`, explanation: 'Dividing by a power is the same as a negative power.', hint: 'Can you write it without a fraction?' }, { title: 'Use the power rule', latex: show(answer), explanation: `Multiply by the power, then take one off it: $${x}^n$ becomes $n${x}^{n-1}$.`, hint: 'Taking one off a negative power makes it more negative.', tone: 'key' }] };
    }
    const [du, dw] = [explain(r.a, x), explain(r.b, x)];
    const top = common(neat(sub(mul(du.answer, w), mul(u, dw.answer)), x));
    const answer = finish(div(top, pow(w, TWO)), x);
    return { answer, steps: [
      { title: 'One thing over another: use the quotient rule', latex: `\\left(\\frac{u}{v}\\right)' = \\frac{u'v - uv'}{v^2}`, explanation: `Call the top $u = ${rawTex(r.a)}$ and the bottom $v = ${rawTex(r.b)}$.`, hint: "It's a fraction with an $" + x + '$ on the bottom. Which rule is that?', tone: 'key' },
      ...hard(r.a, x, du.steps), ...hard(r.b, x, dw.steps),
      { title: 'Differentiate each one', latex: `u' = ${tex(du.answer)}, \\qquad v' = ${tex(dw.answer)}`, explanation: 'Do the top and the bottom separately first.', hint: 'Find the derivative of each on its own.' },
      { title: 'Put them in the rule', latex: `\\frac{${group(du.answer)} \\cdot ${group(w, rawTex(r.b))} - ${group(u, rawTex(r.a))} \\cdot ${group(dw.answer)}}{${`\\left(${rawTex(r.b)}\\right)`}^2}`, explanation: 'Watch the order on top: the minus sign goes with $uv\'$.', hint: 'Bottom times derivative of the top, minus top times derivative of the bottom, over the bottom squared.' },
    ] };
  }
  // What's left is one function of something
  const [inside, name, outerTex, outerD]: [R | null, string, string, string] =
    r.r === 'f' ? [r.a, NAMED[r.f] ?? 'the function', tex(fn(r.f, v('u'))), tex(OUTER[r.f](v('u')))]
    : r.r === 'log' ? [r.a, 'the log', `\\log${r.plain ? '' : `_{${rawTex(r.base)}}`} u`, `\\frac{1}{u ${tex(fn('ln', toE(r.base)))}}`]
    : r.r === '^' && !has(toE(r.p), x) ? [r.b, r.root ? 'the square root' : 'the power', r.root ? '\\sqrt{u}' : `u^{${rawTex(r.p)}}`, tex(derive(pow(v('u'), toE(r.p)), 'u'))]
    : r.r === '^' && !has(toE(r.b), x) ? [r.p, 'the power', `${rawTex(r.b)}^{u}`, tex(derive(pow(toE(r.b), v('u')), 'u'))]
    : [null, '', '', ''];
  if (!inside) {
    // x^x: both the base and the power change
    const answer = finish(derive(e, x), x);
    const [b, p] = r.r === '^' ? [rawTex(r.b), rawTex(r.p)] : ['', ''];
    return { answer, steps: [
      { title: 'Take logs first', latex: `\\ln y = ${p} \\ln ${b}`, explanation: `There is an $${x}$ in the base and in the power, so neither the power rule nor the exponential rule works. Taking logs brings the power down.`, hint: 'What brings a power down in front?', tone: 'key' },
      { title: 'Differentiate both sides', latex: `\\frac{1}{y}\\,\\frac{dy}{d${x}} = ${tex(finish(derive(fn('ln', e.t === '^' ? e.b : e), x), x)) && tex(finish(derive(e.t === '^' ? mul(e.p, fn('ln', e.b)) : e, x), x))}`, explanation: 'The product rule on the right.', hint: 'The left side is the chain rule.' },
      { title: 'Multiply by $y$', latex: show(answer), explanation: `And $y$ is $${raw}$.`, hint: 'Get $\\frac{dy}{d' + x + '}$ on its own.' },
    ] };
  }
  const answer = finish(derive(e, x), x);
  if (isX(toE(inside), x)) {
    const why = r.r === '^' && r.b.r === 'leaf' && same(r.b.e, EULER) ? `$e^${x}$ is its own derivative. That's what makes $e$ special.` : r.r === '^' ? `$a^${x}$ becomes $a^${x} \\ln a$.` : 'This is one of the standard ones, worth knowing by heart.';
    return { answer, steps: [{ title: `The derivative of $${raw}$`, latex: show(answer), explanation: why, hint: 'This is one of the standard derivatives.', tone: 'key' }] };
  }
  const di = explain(inside, x);
  return { answer, steps: [
    { title: 'Something inside something: use the chain rule', latex: `y = ${outerTex}, \\qquad u = ${rawTex(inside)}`, explanation: `The outside is ${name}, and the inside is $u = ${rawTex(inside)}$. Differentiate the outside, then multiply by the derivative of the inside.`, hint: 'What would you do last if you were working it out with a number? That is the outside.', tone: 'key' },
    ...hard(inside, x, di.steps),
    { title: 'Differentiate the outside and the inside', latex: `\\frac{dy}{du} = ${outerD}, \\qquad \\frac{du}{d${x}} = ${tex(di.answer)}`, explanation: 'Leave the inside alone while you do the outside.', hint: 'Do them one at a time.' },
    { title: 'Multiply them', latex: `${wrapped} = ${tex(derive(e, x).t === '*' ? answer : answer)}`, explanation: `Then put $${rawTex(inside)}$ back in for $u$.`, hint: 'Outside times inside.' },
  ] };
}
const group = (e: E, raw?: string) => (e.t === '+' || (isNum(e) && e.v.lt(0)) || (split(e)[0].lt(0)) ? `\\left(${raw ?? tex(e)}\\right)` : (raw ?? tex(e)));
/** Steps for a part are worth showing only when it needed a rule of its own. */
const hard = (_r: R, _x: string, steps: Step[]) => (steps.some((s) => /product|quotient|chain|logs/.test(s.title)) ? steps : []);
function rootStep(terms: R[], x: string): Step[] {
  const odd = terms.map((k) => (k.r === 'neg' ? k.a : k)).filter((k) => has(toE(k), x) && /\\sqrt|\\frac/.test(rawTex(k)) && !/\^\{-|^x$/.test(key(toE(k))));
  if (!odd.length) return [];
  const written = (e: E) => { const [n, b] = split(e); return b.t === '^' && isNum(b.p) ? `${n.eq(1) ? '' : n.eq(-1) ? '-' : n.toLatex()}${tex(b.b)}^{${b.p.v.toString()}}` : null; };
  const rows = odd.flatMap((k) => { const w = written(toE(k)); return w ? [`${rawTex(k)} = ${w}`] : []; });
  return rows.length ? [{ title: 'Write roots and fractions as powers', latex: rows.join(', \\quad '), explanation: 'Then the power rule works on them too: a square root is a power of a half, and one over something is a negative power.', hint: 'What power is a square root?' }] : [];
}
export { poly };
