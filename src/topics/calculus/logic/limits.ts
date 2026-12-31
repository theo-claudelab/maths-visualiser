import { Fraction } from '@/core/math/fraction';
import type { Step } from '@/core/steps/types';
import { ONE, add, div, fromPoly, has, mul, neat, neg, num, poly, pow, put, tex, v, value } from './expr';
import type { E } from './expr';
import { derive } from './differentiate';
import { CalculusError, rawTex, toE } from './read';
import type { R } from './read';

export type Limit = E | 'inf' | '-inf' | null;
export interface LimitFound { answer: Limit; steps: Step[] }

export const limitTex = (l: Limit) => (l === null ? '\\text{does not exist}' : l === 'inf' ? '\\infty' : l === '-inf' ? '-\\infty' : tex(l));
/** Divide by (x − a): only when it goes exactly. */
function divide(p: Fraction[], a: Fraction): Fraction[] {
  const out: Fraction[] = [];
  let carry = Fraction.ZERO;
  for (let i = p.length - 1; i > 0; i--) {
    carry = p[i].add(carry.mul(a));
    out[i - 1] = carry;
  }
  return out;
}
const at = (p: Fraction[], a: Fraction) => p.reduceRight((s, c) => s.mul(a).add(c), Fraction.ZERO);
const less = (x: string, a: Fraction) => (a.isZero() ? x : `(${x} ${a.gt(0) ? '-' : '+'} ${a.abs().toLatex()})`);

/** Where it's heading from one side, by looking very close: ∞, −∞, a number or nowhere. */
function near(e: E, x: string, a: number, side: 1 | -1): number {
  const vs = [1e-3, 1e-5, 1e-7].map((h) => value(e, x, a + side * h));
  if (vs.some((k) => !Number.isFinite(k))) return NaN;
  if (Math.abs(vs[2]) > 1e2 && Math.abs(vs[2]) > Math.abs(vs[1]) * 1.5 && Math.abs(vs[1]) > Math.abs(vs[0]) * 1.5) return vs[2] > 0 ? Infinity : -Infinity;
  return Math.abs(vs[2] - vs[1]) < 1e-3 * (1 + Math.abs(vs[2])) ? vs[2] : NaN;
}

export function findLimit(r: R, x: string, to: E | 'inf' | '-inf', side: 1 | -1 | 0): LimitFound {
  const e = toE(r);
  const X = v(x);
  const arrow = `${x} \\to ${limitTex(to)}${side ? `^${side > 0 ? '+' : '-'}` : ''}`;
  const lim = (s: string) => `\\lim_{${arrow}} ${s}`;
  const steps: Step[] = [];
  const [top, bottom]: [E, E] = r.r === '/' ? [toE(r.a), toE(r.b)] : [e, ONE];

  if (to === 'inf' || to === '-inf') {
    const [p, q] = [poly(top, x), poly(bottom, x)];
    const down = to === '-inf';
    if (p && q) {
      const [m, n] = [p.length - 1, q.length - 1];
      const [a, b] = [p[m], q[n]];
      if (n === 0) {
        const grows = a.div(b).gt(0) !== (down && m % 2 === 1);
        const answer: Limit = m === 0 ? num(a.div(b)) : grows ? 'inf' : '-inf';
        return { answer, steps: [{ title: 'Look at the biggest power', latex: lim(rawTex(r)), explanation: m === 0 ? "It's a constant, so it stays the same." : `Far out, $${tex(mul(num(a), pow(X, num(m))))}$ is far bigger than everything else, so it decides.`, hint: 'Which term grows fastest?', tone: 'key' }] };
      }
      const by = pow(X, num(-n));
      const shared = (k: E) => add(...(k.t === '+' ? k.a : [k]).map((t) => mul(t, by)));
      steps.push({ title: `Divide everything by $${tex(pow(X, num(n)))}$`, latex: lim(`\\frac{${tex(shared(fromPoly(p, x)))}}{${tex(shared(fromPoly(q, x)))}}`), explanation: `That's the highest power on the bottom. It doesn't change the fraction.`, hint: 'What is the highest power of $' + x + '$ on the bottom?', tone: 'key' });
      const answer: Limit = m < n ? num(0) : m === n ? num(a.div(b)) : a.div(b).gt(0) !== (down && (m - n) % 2 === 1) ? 'inf' : '-inf';
      steps.push({ title: 'Anything over $' + x + '$ goes to 0', latex: `${lim(rawTex(r))} = ${m === n ? `\\frac{${a.toLatex()}}{${b.toLatex()}}` : m < n ? `\\frac{0}{${b.toLatex()}}` : limitTex(answer)}`, explanation: m === n ? 'The top and bottom have the same highest power, so the numbers in front of it are all that is left.' : m < n ? 'The bottom grows faster than the top, so the whole thing shrinks to nothing.' : 'The top grows faster than the bottom, so it never settles.', hint: `What happens to $\\frac{1}{${x}}$ when $${x}$ is enormous?` });
      return { answer, steps };
    }
    // Swap in 1/t and look near 0
    const far = (k: number) => value(e, x, down ? -k : k);
    const vs = [20, 60, 200].map(far);
    if (r.r === '/' && [top, bottom].every((k) => Math.abs(value(k, x, down ? -300 : 300)) > 100 || !Number.isFinite(value(k, x, down ? -300 : 300)))) return hospital(top, bottom, to);
    const settled = Math.abs(vs[2] - vs[1]) < 1e-2 * (1 + Math.abs(vs[2]));
    if (!settled && Math.abs(vs[2]) > Math.abs(vs[1]) * 1.2 && Math.abs(vs[1]) > Math.abs(vs[0]) * 1.2) return { answer: vs[2] > 0 ? 'inf' : '-inf', steps: [{ title: `Think about a huge $${x}$`, latex: lim(rawTex(r)), explanation: 'It keeps on growing and never settles.', hint: 'Try a few big numbers.', tone: 'key' }] };
    const simple = [0, 1, -1, 2, 3, Math.E, Math.PI / 2, -Math.PI / 2].find((k) => Math.abs(far(1e6) - k) < 1e-4);
    if (simple === undefined && !settled) return { answer: null, steps: [{ title: `Think about a huge $${x}$`, latex: lim(rawTex(r)), explanation: 'It never settles near one number, so there is no limit.', hint: 'Try a few big numbers.', tone: 'key' }] };
    const exact = simple === undefined ? num(Number(far(1e6).toPrecision(5))) : simple === Math.E ? v('e') : Math.abs(simple) === Math.PI / 2 ? mul(num(Fraction.of(simple > 0 ? 1 : -1, 2)), v('π')) : num(simple);
    return { answer: exact, steps: [{ title: `Think about a huge $${x}$`, latex: lim(rawTex(r)), explanation: `Work it out for $${x} = ${down ? '-' : ''}10$, $${down ? '-' : ''}100$ and $${down ? '-' : ''}1000$: it gets closer and closer to $${tex(exact)}$.`, hint: 'Try a few big numbers.', tone: 'key' }] };
  }

  const a = to;
  const where = value(a, x, 0);
  const [t0, b0] = [value(top, x, where), value(bottom, x, where)];
  const zero = (k: number) => Math.abs(k) < 1e-9;
  if (!zero(b0) && Number.isFinite(t0 / b0) && Number.isFinite(value(e, x, where))) {
    const answer = neat(put(e, x, a), x);
    // From one side of a square root's edge there may be nothing there
    return { answer, steps: [{ title: `Put $${x} = ${tex(a)}$ in`, latex: `${lim(rawTex(r))} = ${tex(answer)}`, explanation: 'Nothing goes wrong there (no dividing by 0), so the limit is just its value.', hint: `Try putting $${x} = ${tex(a)}$ straight in.`, tone: 'key' }] };
  }
  if (zero(b0) && zero(t0)) {
    steps.push({ title: `Try putting $${x} = ${tex(a)}$ in`, latex: `\\frac{0}{0}`, explanation: "$\\frac{0}{0}$ doesn't mean anything yet. It means there's something to cancel first.", hint: `What do the top and bottom come to at $${x} = ${tex(a)}$?` });
    const [p, q] = [poly(top, x), poly(bottom, x)];
    if (p && q && a.t === 'n') {
      let [P, Q] = [p, q];
      let times = 0;
      while (P.length > 1 && Q.length > 1 && at(P, a.v).isZero() && at(Q, a.v).isZero()) [P, Q, times] = [divide(P, a.v), divide(Q, a.v), times + 1];
      const f = less(x, a.v) + (times > 1 ? `^${times}` : '');
      const side1 = (k: Fraction[]) => (k.length === 1 ? (k[0].eq(1) ? '' : k[0].toLatex()) : k.length === 2 && k[0].isZero() ? tex(fromPoly(k, x)) : `(${tex(fromPoly(k, x))})`);
      steps.push({ title: 'Factor the top and the bottom', latex: `\\frac{${f}${side1(P)}}{${f}${side1(Q)}}`, explanation: `Both are 0 at $${x} = ${tex(a)}$, so both have $${less(x, a.v)}$ as a factor.`, hint: `If it's 0 when $${x} = ${tex(a)}$, what must be a factor?`, tone: 'key' });
      const [pp, qq] = [fromPoly(P, x), fromPoly(Q, x)];
      steps.push({ title: `Cancel the $${f}$`, latex: lim(Q.length === 1 && Q[0].eq(1) ? (P.length > 1 ? `\\left(${tex(pp)}\\right)` : tex(pp)) : `\\frac{${tex(pp)}}{${tex(qq)}}`), explanation: `That's allowed because $${x}$ only gets close to $${tex(a)}$. It never gets there.`, hint: 'What is on both the top and the bottom?' });
      const low = at(Q, a.v);
      if (!low.isZero()) {
        const answer = num(at(P, a.v).div(low));
        steps.push({ title: `Now put $${x} = ${tex(a)}$ in`, latex: `${lim(rawTex(r))} = ${tex(answer)}`, explanation: "This time there's nothing wrong with it.", hint: 'Try it again now.' });
        return { answer, steps };
      }
      return blowsUp(div(pp, qq));
    }
    return hospital(top, bottom, a);
  }
  return blowsUp(e);

  function blowsUp(f: E): LimitFound {
    const [l, h] = [near(f, x, where, -1), near(f, x, where, 1)];
    const word = (k: number) => (k === Infinity ? '\\infty' : k === -Infinity ? '-\\infty' : Number.isNaN(k) ? '?' : String(Number(k.toPrecision(4))));
    const pick = (k: number): Limit => (k === Infinity ? 'inf' : k === -Infinity ? '-inf' : Number.isNaN(k) ? null : num(Number(k.toPrecision(6))));
    const answer = side > 0 ? pick(h) : side < 0 ? pick(l) : l === h || Math.abs(l - h) < 1e-3 * (1 + Math.abs(l)) ? pick(h) : null;
    return { answer, steps: [...steps, { title: side ? 'Look very close, on that side' : 'Look at each side', latex: side ? `${lim(rawTex(r))} = ${limitTex(answer)}` : `${x} \\to ${tex(a)}^-: \\ ${word(l)} \\qquad ${x} \\to ${tex(a)}^+: \\ ${word(h)}`, explanation: answer === null ? (Number.isNaN(l) || Number.isNaN(h) ? "It isn't settling on anything, so there is no limit." : 'The two sides go different ways, so there is no single limit.') : 'The bottom gets tiny while the top does not, so the whole thing gets enormous.', hint: `Try numbers just below and just above $${tex(a)}$.`, tone: 'key' }] };
  }
  function hospital(t: E, b: E, target: E | 'inf' | '-inf'): LimitFound {
    let [u, w] = [t, b];
    for (let i = 0; i < 4; i++) {
      [u, w] = [neat(derive(u, x), x), neat(derive(w, x), x)];
      steps.push({ title: i ? "Still stuck, so do it again" : "Use L'Hôpital's rule", latex: lim(`\\frac{${tex(u)}}{${tex(w)}}`), explanation: i ? 'Differentiate the top and the bottom once more.' : `When it's $\\frac{0}{0}$ or $\\frac{\\infty}{\\infty}$, you can differentiate the top and the bottom separately, and the limit stays the same.`, hint: 'Differentiate the top, and differentiate the bottom. (Not the quotient rule.)', tone: 'key' });
      if (target === 'inf' || target === '-inf') {
        const s = target === 'inf' ? 1 : -1;
        const f = div(u, w);
        const vs = [50, 150, 400].map((k) => value(f, x, s * k));
        if (!has(f, x)) return done(f);
        if (Math.abs(vs[1]) < 1e-3 * 5 && Math.abs(vs[2]) <= Math.abs(vs[1])) return done(num(0));
        if (!Number.isFinite(vs[2]) || (Math.abs(vs[2]) > 1e3 && Math.abs(vs[2]) > Math.abs(vs[1]) * 2)) return { answer: (Number.isNaN(vs[2]) ? vs[1] : vs[2]) > 0 ? 'inf' : '-inf', steps };
        if (Math.abs(vs[2]) < Math.abs(vs[1]) && Math.abs(vs[2]) < 0.05) return done(num(0));
        continue;
      }
      const [p, q] = [value(u, x, where), value(w, x, where)];
      if (!zero(q)) return done(neat(put(div(u, w), x, target), x));
      if (!zero(p)) return blowsUp(div(u, w));
    }
    throw new CalculusError("I can't work that limit out yet.");
    function done(k: E): LimitFound {
      steps.push({ title: target === 'inf' || target === '-inf' ? `Think about a huge $${x}$` : `Put $${x} = ${tex(target)}$ in`, latex: `${lim(rawTex(r))} = ${tex(k)}`, explanation: "Now there's nothing in the way.", hint: 'Try it again now.' });
      return { answer: k, steps };
    }
  }
}
export { neg };
