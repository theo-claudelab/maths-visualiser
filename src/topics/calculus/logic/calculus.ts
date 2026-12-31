import type { CheckResult, Step } from '@/core/steps/types';
import type { Worked } from '@/core/worked';
import { nearly, pickFrom, right, threeFigures, unclear, wrong } from '@/core/worked';
import { add, div, has, isNum, key, mul, neat, neg, put, sub, tex, value } from './expr';
import type { E } from './expr';
import { common, derive, explain, finish } from './differentiate';
import { integrate } from './integrate';
import { findLimit, limitTex } from './limits';
import type { Limit } from './limits';
import { CalculusError, parse, rawTex, toE, variable } from './read';
import type { R } from './read';

export type Kind = 'derivative' | 'integral' | 'limit';
export interface CalculusProblem extends Worked {
  kind: Kind;
  x: string;
  f: E;
  /** The derivative or the integral, for the picture. */
  result: E | null;
  /** Where the tangent or the limit is, or the ends of a definite integral. */
  at?: number;
  from?: number;
  to?: number;
  limit?: Limit;
}

type Ask =
  | { kind: 'derivative'; text: string; times: number; at: string | null; by: string | null }
  | { kind: 'integral'; text: string; from: string | null; to: string | null; by: string | null }
  | { kind: 'limit'; text: string; x: string; to: string; side: 1 | -1 | 0 };

const ORDER: Record<string, number> = { first: 1, second: 2, third: 3, '1st': 1, '2nd': 2, '3rd': 3 };
const NAME = /^(?:[a-z]\s*\(\s*[a-z]\s*\)|y)\s*=\s*/i;
/** Which question it is, and the part that's an expression. */
export function ask(input: string): Ask | null {
  const s = input.trim().replace(/[?.]+$/, '').replace(/\s+/g, ' ').replace(/^(?:(?:please )?(?:find|calculate|work out|evaluate|what is|what's|solve|do) )?(?:the )?/i, '');
  let m = /^(?:(first|second|third|1st|2nd|3rd) )?(?:derivative|deriv|gradient function)(?: of| for)?:? (.+)$/i.exec(s) ?? /^()(?:differentiate|differentiating|derive) (.+)$/i.exec(s);
  let times = m?.[1] ? ORDER[m[1].toLowerCase()] : 1;
  if (!m) {
    m = /^d(\^?[23²³])?(?:y)?\s*\/\s*d([a-z])(?:\^?[23²³])?\s*(?:of )?(.+)$/i.exec(s);
    if (m) {
      times = m[1] ? Number(m[1].replace('^', '').replace('²', '2').replace('³', '3')) : 1;
      return { kind: 'derivative', text: m[3].replace(NAME, ''), times, at: null, by: m[2] };
    }
  }
  if (m) {
    let text = m[2];
    let at: string | null = null;
    let by: string | null = null;
    text = text.replace(/ twice$/i, () => ((times = 2), '')).replace(/,? (?:with respect to|wrt) ([a-z])\b/i, (_, k: string) => ((by = k), '')).replace(/,? (?:at|when|where) (?:([a-z]) ?= ?)?(\S+)$/i, (_, _k, k: string) => ((at = k), ''));
    return { kind: 'derivative', text: text.replace(NAME, ''), times, at, by };
  }
  m = /^(?:(?:indefinite |definite )?integral|antiderivative|anti-derivative)(?: of| for)? (.+)$/i.exec(s) ?? /^(?:integrate|integrating) (.+)$/i.exec(s) ?? /^∫ ?(.+)$/.exec(s);
  if (m) {
    let text = m[1];
    let [from, to, by]: (string | null)[] = [null, null, null];
    text = text
      .replace(/^from (\S+) to (\S+) (?:of )?/i, (_, a: string, b: string) => (([from, to] = [a, b]), ''))
      .replace(/^_\(?([^\s^()]+)\)?\^\(?([^\s()]+)\)? ?/, (_, a: string, b: string) => (([from, to] = [a, b]), ''))
      .replace(/,? (?:(?:from|between) (?:[a-z] ?= ?)?(\S+) (?:to|and) (?:[a-z] ?= ?)?(\S+))$/i, (_, a: string, b: string) => (([from, to] = [a, b]), ''))
      .replace(/,? (?:with respect to|wrt) ([a-z])$/i, (_, k: string) => ((by = k), ''))
      .replace(/ ?\bd([a-z])$/, (_, k: string) => ((by = k), ''))
      .replace(/(?<=[\d)a-z²³]) ?d([xtyu])$/, (w, k: string) => (by ? w : ((by = k), '')));
    return { kind: 'integral', text: text.replace(NAME, ''), from, to, by };
  }
  const ARROW = '(?:->|-->|→|=>|approaches|goes to|tends to|to|=)';
  m = new RegExp(`^lim(?:it)?(?: of)? (.+?),? (?:as|when) ([a-z]) ?${ARROW} ?(.+)$`, 'i').exec(s);
  if (m) return { kind: 'limit', text: m[1].replace(NAME, ''), x: m[2], ...target(m[3]) };
  m = new RegExp(`^lim(?:it)?_?(?: as)? ?[({]? ?([a-z]) ?${ARROW} ?([^\\s)}]+)[)}]?(?: ?from the (left|right))?,?(?: of)? (.+)$`, 'i').exec(s);
  if (m) return { kind: 'limit', text: m[4].replace(NAME, ''), x: m[1], ...target(m[2] + (m[3] ? ` from the ${m[3]}` : '')) };
  return null;
}
function target(s: string): { to: string; side: 1 | -1 | 0 } {
  const m = /^(.+?)(?: ?from the (left|right|above|below)|\^?([+-]))?$/.exec(s.trim())!;
  return { to: m[1], side: m[2] ? (/right|above/.test(m[2]) ? 1 : -1) : m[3] ? (m[3] === '+' ? 1 : -1) : 0 };
}
const starting = /^(?:(?:find |what is |evaluate )?(?:the )?(?:(?:first|second|third) )?(?:derivative|integral|antiderivative|limit)|differentiate|integrate)(?: of)?$/i;

function number(s: string): E {
  const r = parse(s);
  const e = r && toE(r);
  if (!e || !Number.isFinite(value(e, '', 0)) || /[a-df-zA-Z]/.test(key(e).replace(/\b(?:sin|cos|tan|ln)\b/g, ''))) throw new CalculusError(`I can't read "${s}" as a number.`);
  return e;
}

export function readCalculus(input: string, only?: Kind): CalculusProblem | null {
  if (starting.test(input.trim()) && (!only || only === (/limit/i.test(input) ? 'limit' : /integr|anti/i.test(input) ? 'integral' : 'derivative'))) throw new CalculusError(/limit/i.test(input) ? 'Limit of what? Like "limit of (x^2 - 4)/(x - 2) as x approaches 2".' : `Of what? Like "${/integr|anti/i.test(input) ? 'integral' : 'derivative'} of x^2 + 3x".`);
  const a = ask(input);
  if (!a || (only && a.kind !== only)) return null;
  const r = parse(a.text);
  // "derivative of the word…" is about something else
  if (!r) {
    if (/[=]/.test(a.text)) throw new CalculusError('Give just the expression, like "derivative of x^2 + 3x".');
    return /\d|\^|\b[xt]\b/.test(a.text) ? (() => { throw new CalculusError("I can't read that yet. Write it like x^2 sin(3x)."); })() : null;
  }
  const e = toE(r);
  // A few letters in a row are a word, not an expression
  if (/[a-z]{3,}/i.test(a.text.replace(/arc|sin|cosec|cos|tan|sec|csc|cot|sqrt|log|ln|exp|abs|pi/gi, ' '))) return null;
  const x = a.kind === 'limit' ? a.x : (a.by ?? variable(e));
  return a.kind === 'derivative' ? derivative(r, e, x, a.times, a.at) : a.kind === 'integral' ? integral(r, e, x, a.from, a.to) : limit(r, e, x, a.to, a.side);
}

const final = (latex: string, explanation?: string): Step => ({ title: 'Answer', latex, explanation, tone: 'result' });

function derivative(r: R, e: E, x: string, times: number, where: string | null): CalculusProblem {
  const raw = rawTex(r);
  let { steps, answer } = explain(r, x);
  steps = [...steps];
  const d = (n: number) => (n === 1 ? `\\frac{d}{d${x}}` : `\\frac{d^${n}}{d${x}^${n}}`);
  if (times > 1) {
    steps.push({ title: 'That is the first derivative', latex: `${d(1)}\\left(${raw}\\right) = ${tex(answer)}`, explanation: `Now differentiate it again${times > 2 ? ', and once more after that' : ''}.` });
    for (let i = 2; i <= times; i++) {
      const again = explain(asR(answer), x);
      steps.push(...again.steps);
      answer = again.answer;
    }
  }
  const at = where === null ? null : number(where);
  const start = [{ id: 'd', tex: d(times) }, { id: 'f', tex: `\\left(${raw}\\right)` }];
  const whole = `${d(times)}\\left(${raw}\\right) = ${tex(answer)}`;
  let shown: E = answer;
  if (at) {
    shown = neat(put(answer, x, at), x);
    if (!Number.isFinite(value(shown, x, 0))) throw new CalculusError(`It has no derivative at ${x} = ${where}.`);
    steps.push({ title: `Put $${x} = ${tex(at)}$ in`, latex: `${tex(answer)} \\;\\rightarrow\\; ${tex(shown)}`, explanation: `The derivative is a formula for the slope. At $${x} = ${tex(at)}$ the slope is $${tex(shown)}$.`, hint: 'The derivative gives the slope anywhere. Where do you want it?' });
  }
  steps.push(final(at ? `\\text{Slope} = ${tex(shown)}${approx(shown)}` : whole, at ? undefined : times > 1 ? 'This is how fast the slope is changing.' : 'This is the slope of the graph at any point.'));
  const pos = at ? value(at, x, 0) : undefined;
  return { kind: 'derivative', x, f: e, result: answer, at: pos, steps, start, say: undefined, like: at ? '12' : `3${x}^2 + 2`, check: (s) => checkSame(s, shown, x, at ? undefined : e) };
}
/** A tidied expression, as something with rules to choose from again. */
function asR(e: E): R {
  const leaf = (k: E): R => ({ r: 'leaf', e: k, raw: tex(k) });
  switch (e.t) {
    case '+': return { r: '+', a: e.a.map(asR) };
    case 'f': return { r: 'f', f: e.f, a: asR(e.a) };
    case '^': return isNum(e.p) && e.p.v.isNegative() ? { r: '/', a: leaf({ t: 'n', v: e.p.v.div(e.p.v) }), b: asR(neat({ t: '^', b: e.b, p: { t: 'n', v: e.p.v.neg() } }, 'x')) } : { r: '^', b: asR(e.b), p: asR(e.p), ...(isNum(e.p) && e.p.v.toString() === '1/2' && { root: true }) };
    case '*': {
      const under = e.a.filter((k) => k.t === '^' && isNum(k.p) && k.p.v.isNegative());
      if (!under.length) return isNum(e.a[0]) && e.a[0].v.eq(-1) ? { r: 'neg', a: e.a.length === 2 ? asR(e.a[1]) : { r: '*', a: e.a.slice(1).map(asR) } } : { r: '*', a: e.a.map(asR) };
      const over = e.a.filter((k) => !under.includes(k));
      const bottom = under.map((k) => (k.t === '^' && isNum(k.p) ? asR(k.p.v.eq(-1) ? k.b : { t: '^', b: k.b, p: { t: 'n', v: k.p.v.neg() } }) : asR(k)));
      const join = (k: R[]): R => (k.length === 1 ? k[0] : { r: '*', a: k });
      return { r: '/', a: over.length ? join(over.map(asR)) : leaf({ t: 'n', v: (under[0] as { p: { v: import('@/core/math/fraction').Fraction } }).p.v.div((under[0] as { p: { v: import('@/core/math/fraction').Fraction } }).p.v) }), b: join(bottom) };
    }
    default: return leaf(e);
  }
}
/** " ≈ 2.72", when it isn't a plain number already. */
const approx = (e: E) => (isNum(e) && e.v.isTerminating() ? '' : ` \\approx ${threeFigures(value(e, '', 0)).value}`);

function integral(r: R, e: E, x: string, from: string | null, to: string | null): CalculusProblem {
  const raw = rawTex(r);
  const found = integrate(e, x);
  if (!found) throw new CalculusError(from ? "I can't integrate that one yet." : "I can't integrate that one yet. Many functions have no neat answer.");
  const answer = neatIntegral(found.answer, x);
  const body = r.r === '+' ? `\\left(${raw}\\right)` : raw;
  if (from === null || to === null) {
    return {
      kind: 'integral', x, f: e, result: answer, start: [{ id: 's', tex: '\\int' }, { id: 'f', tex: body }, { id: 'd', tex: `\\,d${x}` }],
      steps: [...found.steps, { title: 'Add $C$', latex: `${tex(answer)} + C`, explanation: 'A constant disappears when you differentiate, so there could have been any number there. $C$ stands for it.', hint: 'What could have been there and vanished?' }, final(`\\int ${body}\\,d${x} = ${tex(answer)} + C`, 'Differentiate it to check: you should get back to the start.')],
      like: `${x}^3 + 2${x} + C`, check: (s) => checkIntegral(s, e, x),
    };
  }
  const [a, b] = [number(from), number(to)];
  const [lo, hi] = [value(a, x, 0), value(b, x, 0)];
  const samples = Array.from({ length: 401 }, (_, i) => value(e, x, lo + ((hi - lo) * i) / 400));
  if (samples.some((k) => !Number.isFinite(k) || Math.abs(k) > 1e12)) throw new CalculusError(`It isn't defined everywhere from ${from} to ${to}, so that integral doesn't work.`);
  const [Fb, Fa] = [neat(put(answer, x, b), x), neat(put(answer, x, a), x)];
  const total = neat(sub(Fb, Fa), x);
  const dips = samples.some((k) => k < -1e-9);
  const g = (k: E) => (k.t === '+' || tex(k).startsWith('-') ? `\\left(${tex(k)}\\right)` : tex(k));
  const s = `\\int_{${tex(a)}}^{${tex(b)}}`;
  return {
    kind: 'integral', x, f: e, result: answer, from: lo, to: hi, start: [{ id: 's', tex: s }, { id: 'f', tex: body }, { id: 'd', tex: `\\,d${x}` }],
    steps: [...found.steps,
      { title: 'Put the limits on', latex: `\\left[${tex(answer)}\\right]_{${tex(a)}}^{${tex(b)}}`, explanation: 'With numbers on the integral there is no need for $+ C$: it would cancel.', hint: 'Do you need $+ C$ this time?' },
      { title: 'Top one minus bottom one', latex: `${g(Fb)} - ${g(Fa)}`, explanation: `Put $${x} = ${tex(b)}$ in, then $${x} = ${tex(a)}$, and subtract.`, hint: `Work it out at $${tex(b)}$ and at $${tex(a)}$.`, tone: 'key' },
      final(`${s} ${body}\\,d${x} = ${tex(total)}${approx(total)}`, dips ? (samples.some((k) => k > 1e-9) ? 'Parts below the axis count as negative, so this is not the total area.' : 'It is negative because the graph is below the axis.') : 'This is the area under the graph between those two.'),
    ],
    like: '12 or 8/3', check: (t) => checkSame(t, total, x),
  };
}
const neatIntegral = (e: E, x: string) => { const n = finish(e, x); return n.t === '*' ? e : common(e).t === '*' ? e : n; };

function limit(r: R, e: E, x: string, to: string, side: 1 | -1 | 0): CalculusProblem {
  const goes = /^\+?(?:∞|inf(?:inity)?)$/i.test(to) ? 'inf' : /^[-−] ?(?:∞|inf(?:inity)?)$/i.test(to) ? '-inf' : number(to);
  if (!has(e, x)) throw new CalculusError(`There is no ${x} in that.`);
  const { answer, steps } = findLimit(r, x, goes, side);
  const arrow = `\\lim_{${x} \\to ${limitTex(goes)}${side ? `^${side > 0 ? '+' : '-'}` : ''}}`;
  const body = r.r === '+' ? `\\left(${rawTex(r)}\\right)` : rawTex(r);
  const spot = goes === 'inf' ? Infinity : goes === '-inf' ? -Infinity : value(goes, x, 0);
  return {
    kind: 'limit', x, f: e, result: null, at: spot, limit: answer, start: [{ id: 'l', tex: arrow }, { id: 'f', tex: body }],
    steps: [...steps, final(answer === null ? `${arrow} ${body} \\ \\text{does not exist}` : `${arrow} ${body} = ${limitTex(answer)}${typeof answer === 'object' ? approx(answer) : ''}`)],
    like: '4, infinity, or none', check: (s) => checkLimit(s, answer, x),
  };
}

// ─── Checking ───────────────────────────────────────────────────────────────

const POINTS = [0.31, 0.74, 1.27, 2.13, 3.4, -0.42, -1.31, -2.6];
/** Whether two expressions agree, by trying numbers in both. */
export function agrees(a: E, b: E, x: string, positive = false): boolean {
  let tried = 0;
  for (const p of positive ? POINTS.filter((k) => k > 0) : POINTS) {
    const [m, n] = [value(a, x, p), value(b, x, p)];
    if (Number.isNaN(m) && Number.isNaN(n)) continue;
    if (!Number.isFinite(m) || !Number.isFinite(n) || Math.abs(m - n) > 1e-6 * (1 + Math.abs(m))) return false;
    tried++;
  }
  return tried > 1;
}
const typed = (s: string): E | null => { const r = parse(s.replace(/^[^=]*=\s*/, '').trim()); try { return r && toE(r); } catch { return null; } };
function checkSame(s: string, want: E, x: string, from?: E): CheckResult {
  if (!s.trim()) return unclear('Type your answer first.');
  const got = typed(s);
  if (!got) return unclear(from ? `Write it like 3${x}^2 + 2.` : 'Write a number, like 12 or 8/3.');
  if (agrees(got, want, x)) return right();
  if (!has(want, x) && !has(got, x)) {
    const [g, w] = [value(got, x, 0), value(want, x, 0)];
    if (Math.abs(g - w) <= Math.abs(w) * 0.006) return right(isNum(want) ? 'Correct!' : `Correct! Exactly, it's $${tex(want)}$.`);
  }
  if (agrees(neg(got), want, x)) return nearly('Right size, wrong sign.');
  if (from) {
    const ratio = div(got, want);
    if (isNum(ratio) || agrees(ratio, putFirst(ratio, x), x)) return nearly('Nearly: the number in front is wrong. Did you multiply by the derivative of the inside?');
    if (agrees(derive(got, x), from, x)) return wrong("That's the integral. This asks for the derivative.");
  }
  return wrong(from ? 'Not quite. Decide which rule it needs, then take it a piece at a time.' : 'Not quite. Check each number you put in.');
}
const putFirst = (e: E, x: string): E => ({ t: 'n', v: numFrac(value(e, x, 0.74)) });
import { Fraction } from '@/core/math/fraction';
const numFrac = (k: number) => (Number.isFinite(k) ? Fraction.from(Number(k.toPrecision(12))) : Fraction.ZERO);
function checkIntegral(s: string, f: E, x: string): CheckResult {
  if (!s.trim()) return unclear('Type your answer first.');
  const plus = /[+-]\s*(?:c|k|constant)\s*$/i;
  const got = typed(s.replace(plus, ''));
  if (!got) return unclear(`Write it like ${x}^3 + 2${x} + C.`);
  const back = derive(got, x);
  if (agrees(back, f, x)) return plus.test(s) ? right() : nearly('Right, but add $+ C$: there could be any constant on the end.');
  if (agrees(neg(back), f, x)) return nearly('Right size, wrong sign.');
  const ratio = div(back, f);
  if (isNum(ratio) || agrees(ratio, putFirst(ratio, x), x)) return nearly('Nearly: the number in front is wrong. Differentiate your answer to see.');
  if (agrees(got, derive(f, x), x)) return wrong("That's the derivative. This asks for the integral.");
  return wrong("Not quite. Differentiate your answer: does it get back to the question?");
}
function checkLimit(s: string, want: Limit, x: string): CheckResult {
  const t = s.trim().toLowerCase().replace(/^[^=]*=\s*/, '');
  if (!t) return unclear('Type your answer first.');
  const got: Limit | undefined = /^(?:dne|none|no limit|(?:it )?(?:does not|doesn't) exist|undefined)$/.test(t) ? null : /^\+?(?:∞|inf(?:inity)?)$/.test(t) ? 'inf' : /^[-−] ?(?:∞|inf(?:inity)?)$/.test(t) ? '-inf' : (typed(t) ?? undefined);
  if (got === undefined) return unclear('Type a number, infinity, or none.');
  if (got === want) return right();
  if (got && want && typeof got === 'object' && typeof want === 'object') return checkSame(t, want, x);
  if (want === null) return wrong('Look at each side separately.');
  return wrong(want === 'inf' || want === '-inf' ? 'Not quite. What does the bottom do as it gets close?' : 'Not quite. There is an ordinary number it gets close to.');
}

// ─── More like it ───────────────────────────────────────────────────────────

const signed = (n: number) => (n < 0 ? `- ${-n}` : `+ ${n}`);
export function similarCalculus(p: CalculusProblem, input: string, rand: () => number): string | null {
  const n = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const s = () => { const k = n(1, 9); return rand() < 0.5 ? -k : k; };
  const { x } = p;
  const titles = p.steps.map((k) => k.title).join('|');
  if (p.kind === 'derivative') {
    const lead = /second|twice/i.test(input) ? 'second derivative of ' : 'derivative of ';
    const f = /quotient/.test(titles) ? pickFrom([`(${n(2, 5)}${x} ${signed(s())})/(${x} ${signed(s())})`, `${x}^2/(${x} ${signed(s())})`, `sin(${x})/${x}`], rand)
      : /product/.test(titles) ? pickFrom([`${x}^${n(2, 4)} sin(${x})`, `${x}^${n(2, 4)} e^${x}`, `${x}^${n(2, 4)} ln(${x})`, `${n(2, 6)}${x} cos(${x})`], rand)
      : /chain/.test(titles) ? pickFrom([`(${n(2, 5)}${x} ${signed(s())})^${n(3, 6)}`, `sin(${n(2, 7)}${x})`, `e^(${n(2, 6)}${x})`, `ln(${x}^2 + ${n(1, 9)})`, `sqrt(${n(2, 6)}${x} + ${n(1, 9)})`], rand)
      : `${n(2, 7)}${x}^${n(3, 5)} ${signed(s())}${x}^2 ${signed(s())}${x}`.replace(/(?<!\d)1(?=[a-z])/g, '');
    return `${lead}${f}${p.at !== undefined ? ` at ${x} = ${n(1, 3)}` : ''}`;
  }
  if (p.kind === 'integral') {
    const f = /by parts/.test(titles) ? pickFrom([`${x} sin(${x})`, `${x} cos(${x})`, `${x} e^${x}`, `${x} e^(${n(2, 4)}${x})`, `${x}^${n(2, 4)} ln(${x})`], rand)
      : /Substitute/.test(titles) ? pickFrom([`2${x}(${x}^2 + ${n(1, 9)})^${n(4, 6)}`, `${x} e^(${x}^2)`, `cos(${x}) sin(${x})^${n(2, 5)}`, `${n(2, 6)}${x}/(${x}^2 + ${n(1, 9)})`], rand)
      : /as one thing/.test(titles) ? pickFrom([`sin(${n(2, 7)}${x})`, `cos(${n(2, 7)}${x})`, `e^(${n(2, 7)}${x})`, `(${n(2, 5)}${x} ${signed(s())})^${n(4, 6)}`], rand)
      : `${3 * n(1, 4)}${x}^2 ${signed(2 * s())}${x} ${signed(s())}`;
    return `integrate ${f}${p.from !== undefined ? ` from ${n(0, 1)} to ${n(2, 4)}` : ''}`;
  }
  if (p.at === undefined || !Number.isFinite(p.at)) return `limit of (${n(2, 9)}${x}^2 ${signed(s())}${x})/(${n(2, 9)}${x}^2 ${signed(s())}) as ${x} approaches infinity`;
  if (/Hôpital/.test(titles)) return pickFrom([`limit of sin(${n(2, 9)}${x})/${x} as ${x} approaches 0`, `limit of (e^(${n(2, 6)}${x}) - 1)/${x} as ${x} approaches 0`, `limit of (1 - cos(${n(1, 4)}${x}))/${x}^2 as ${x} approaches 0`.replace('(1x)', '(x)')], rand);
  const [a, b] = [n(1, 6), n(1, 6)];
  const c = a === b ? b + 1 : b;
  return /Factor/.test(titles) ? `limit of (${x}^2 ${signed(c - a)}${x} - ${a * c})/(${x} - ${a}) as ${x} approaches ${a}`.replace(/([+-]) 1(?=[a-z])/g, '$1 ') : `limit of ${n(2, 5)}${x}^2 ${signed(s())} as ${x} approaches ${n(1, 5)}`;
}
export { add, mul };
