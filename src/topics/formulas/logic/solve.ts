import { LOCALE, by, say } from '@/core/region';
import type { CheckResult, Line, Step } from '@/core/steps/types';
import type { Worked } from '@/core/worked';
import { leadingNumber, nearly, numberTex, numberText, right, threeFigures, unclear, words, wrong } from '@/core/worked';
import { CONSTANTS, EQUATIONS, QUANTITIES } from './equations';
import type { Equation, SubjectId } from './equations';
import { unitAt, unitOf, unitTex } from './units';

export interface Known {
  key: string;
  /** As given. */
  value: number;
  unit: string;
  /** In the unit the equation works in. */
  base: number;
  /** Not in the question: gravity on Earth, or 0 from "from rest". */
  assumed?: 'earth' | 'rest';
}
export interface FormulaProblem extends Worked {
  kind: 'formula';
  equation: Equation;
  target: string;
  known: Known[];
  answer: number;
  unit: string;
  /** For the panel beside it: which step each thing is known from. */
  words: string;
}

interface Mention {
  value: number;
  unit: string;
  kind: string;
  /** Quantities its wording allows, or null if it didn't say. */
  names: string[] | null;
}

// Every name for every quantity, longest first, so "kinetic energy" isn't read as "energy"
const NAMES = Object.values(QUANTITIES)
  .flatMap((q) => q.names.map((name) => ({ name, key: q.key })))
  .sort((a, b) => b.name.length - a.name.length);
const BY_NAME = new Map<string, string[]>();
for (const n of NAMES) BY_NAME.set(n.name.toLowerCase(), [...(BY_NAME.get(n.name.toLowerCase()) ?? []), n.key]);
const NAME = new RegExp(`(?<![a-z])(${[...BY_NAME.keys()].map((n) => n.replace(/[.]/g, '\\.')).join('|')})(?![a-z])`, 'gi');
const SYMBOLS: Record<string, string[]> = {};
for (const [q, tex] of Object.values(QUANTITIES).flatMap((x) => [...new Set(x.typed)].map((t) => [x, t] as const))) {
  const plain = tex.replace(/\\text\{([A-Z]+)\}/, '$1').replace('\\Delta T', 'ΔT').replace('\\tau', 'τ').replace('\\rho', 'ρ').replace('\\lambda', 'λ').replace('\\Delta\\theta', 'Δθ').replace('_', '');
  if (!plain.includes('\\')) (SYMBOLS[plain] ??= []).push(q.key);
}
SYMBOLS['v₀'] = SYMBOLS.vi = SYMBOLS.v0;
SYMBOLS.vf = ['v'];
const kindOf = (key: string) => unitOf(QUANTITIES[key].unit).kind;
export const factorOf = (key: string, unit: string) => unitOf(unit).factor / unitOf(QUANTITIES[key].unit).factor;

/** Reads "a 1200 kg car accelerates at 3 m/s². find the force" into what's given and what's wanted. */
export function read(input: string): { mentions: Mention[]; wanted: string[][]; rest: boolean; toRest: boolean } | null {
  if (!/\d/.test(input) || input.length > 200) return null;
  const s = input
    .replace(/[−–]/g, '-')
    .replace(/Ω/g, 'Ω')
    .replace(/μ/g, 'µ')
    .replace(/(\d+)\s*[×x]\s*(\d+)\s*(?:pixels?|px)/gi, 'width $1 px, height $2 px')
    .replace(/(\d)-(bit)\b/gi, '$1 $2')
    // "$12" and "6 million"
    .replace(/[$£€]\s?(\d[\d,.]*\d|\d)/g, '$1 dollars')
    .replace(/(\d+(?:\.\d+)?) (million|billion)\b/gi, (_, n, w) => String(Math.round(Number(n) * (/^m/i.test(w) ? 1e6 : 1e9))))
    .replace(/(-?\d+(?:\.\d+)?) ?(?:°C|degrees C|celsius)(?=[^a-z]*(?:$|[,.;]|find|and))/gi, (all, n, at: number, whole: string) => (/\b(?:gas|moles)\b/i.test(whole) && !/change|rise|increase|capacity/i.test(whole.slice(0, at)) ? `${Number((Number(n) + 273).toFixed(2))} K` : all));
  const names = [...s.matchAll(NAME)].map((m) => ({ at: m.index, end: m.index + m[0].length, keys: BY_NAME.get(m[1].toLowerCase())!, used: false }));
  const mentions: Mention[] = [];
  let last = 0;
  // Each number with a unit, and the words before it back to the one before
  for (let i = 0; i < s.length; ) {
    const scale = /^1\s*:\s*(\d[\d,]*)/.exec(s.slice(i));
    const n = /[\d.-]/.test(s[i]) && !/[\w^.]/.test(s[i - 1] ?? ' ') ? leadingNumber(s.slice(i)) : null;
    if (!n || (s[i] === '.' && !/\d/.test(s[i + 1] ?? ''))) {
      i++;
      continue;
    }
    let end = s.length - n.rest.length;
    // "40, second catch 50" isn't 40 seconds
    const u = scale || s[end - 1] === ',' ? null : unitAt(n.rest);
    if (scale) end = i + scale[0].length;
    if (u) end += u.length;
    const kind = scale ? 'scale' : (u?.unit.kind ?? 'plain');
    const fits = (keys: string[]) => keys.filter((k) => kindOf(k) === kind || (k === 'g' && kind === 'acceleration') || (kind === 'plain' && ['pixels', 'bits', 'people', 'beats', 'turns', 'animals', 'sold', 'dollars'].includes(kindOf(k))));
    const before = names.filter((w) => w.at >= last && w.end <= i && !w.used);
    const joined = before.filter((w) => fits(w.keys).length && /^[\s:=]*(?:(?:of|is|was|at|by|to|from|equals)\s+)?(?:an? |the |about )?$/i.test(s.slice(w.end, i))).at(-1);
    const symbol = /(?<![\p{L}])([\p{L}Δ][a-zA-Zθ0₀]?)\s*=\s*$/u.exec(s.slice(last, i));
    const after = names.find((w) => w.at >= end && w.at <= end + 1 && fits(w.keys).length && !/^\s*(?:of|=|is|:)?\s*[-\d]/.test(s.slice(w.end)));
    const picked = joined ?? after;
    let found: string[] | null = null;
    if (picked) {
      picked.used = true;
      found = fits(picked.keys);
    } else if (symbol && SYMBOLS[symbol[1]]) found = fits(SYMBOLS[symbol[1]]);
    if (found && !found.length) return null;
    // A bare number needs to say what it is
    if (kind === 'plain' && !found) return null;
    // Gravity can be given in m/s² as well as N/kg: they're the same thing
    if (found?.length === 1 && found[0] === 'g') {
      mentions.push({ value: n.value, unit: 'N/kg', kind: 'field', names: found });
      last = i = end;
      continue;
    }
    mentions.push({ value: scale ? Number(scale[1].replace(/,/g, '')) : n.value, unit: scale ? '1:' : (u?.unit.id ?? ''), kind, names: found });
    last = i = end;
  }
  const wanted = names.filter((w) => !w.used).map((w) => ({ at: w.at, keys: w.keys }));
  const asked = /(?:find|calculate|work out|what is|what's|\?)\s*(?:the )?([\p{L}Δ][a-zθ0₀]?)\s*[?.]*$/iu.exec(s);
  if (asked && SYMBOLS[asked[1]]) wanted.unshift({ at: -1, keys: SYMBOLS[asked[1]] });
  const cue = /\b(?:find|calculate|work out|what|how)\b/i.exec(s)?.index ?? -1;
  // What comes after "find…" is what's wanted; otherwise whatever has no number
  const order = wanted.sort((a, b) => Number(b.at === -1 || b.at >= cue) - Number(a.at === -1 || a.at >= cue)).map((w) => w.keys);
  return { mentions, wanted: order, rest: /\b(?:from|at|starts? (?:from|at)) rest\b|\bstationary\b/i.test(s), toRest: /\bto rest\b|\bto a (?:stop|halt)\b/i.test(s) };
}

/** Gives each number a place in the equation, or null if they don't all fit. */
function fit(mentions: Mention[], keys: string[]): Map<string, Mention> | null {
  if (!mentions.length) return new Map();
  // The ones that say what they are go first
  const [m, ...others] = [...mentions].sort((a, b) => (a.names?.length ?? 9) - (b.names?.length ?? 9));
  for (const k of keys) {
    if (m.names ? !m.names.includes(k) : kindOf(k) !== m.kind) continue;
    const found = fit(others, keys.filter((x) => x !== k));
    if (found) return found.set(k, m);
  }
  return null;
}

export function readFormula(input: string, subject?: SubjectId): FormulaProblem | null {
  const r = read(input);
  if (!r || !r.mentions.length || !r.wanted.length) return null;
  for (const target of r.wanted)
    for (const e of EQUATIONS) {
      if (subject && e.subject !== subject) continue;
      const all = [e.left, ...e.right.map(([k]) => k)];
      const t = target.find((k) => all.includes(k));
      if (!t) continue;
      const others = all.filter((k) => k !== t);
      const zero = r.rest && others.includes('u') ? 'u' : r.toRest && others.includes('v') ? 'v' : null;
      const open = others.filter((k) => k !== zero);
      // Constants nobody has to give you, unless they did
      const fixed = open.filter((k) => k in CONSTANTS && !r.mentions.some((m) => m.names?.includes(k) || (k === 'g' && m.kind === 'field')));
      const spaces = open.filter((k) => !fixed.includes(k));
      if (spaces.length !== r.mentions.length) continue;
      // Two speeds: the first is the starting one
      const placed = fit(r.mentions, spaces.sort((a, b) => 'uv'.indexOf(a) - 'uv'.indexOf(b)));
      if (!placed) continue;
      const known: Known[] = others.map((k) => {
        if (k === zero) return { key: k, value: 0, unit: 'm/s', base: 0, assumed: 'rest' };
        if (fixed.includes(k)) return { key: k, value: CONSTANTS[k], unit: QUANTITIES[k].unit, base: CONSTANTS[k], assumed: 'earth' };
        const m = placed.get(k)!;
        const unit = m.unit || QUANTITIES[k].unit;
        return { key: k, value: m.value, unit, base: Number((m.value * factorOf(k, unit)).toPrecision(12)) };
      });
      const solved = solve(e, t, known);
      if (solved) return solved;
    }
  return null;
}

/** What the answer comes to, or NaN when there isn't one (dividing by 0, or the root of a negative). */
export function work(e: Equation, target: string, at: (key: string) => number): number {
  if (e.special === 'acceleration') return { a: () => (at('v') - at('u')) / at('t'), v: () => at('u') + at('a') * at('t'), u: () => at('v') - at('a') * at('t'), t: () => (at('v') - at('u')) / at('a') }[target]!();
  if (e.special === 'suvat') return { v: () => Math.sqrt(at('u') ** 2 + 2 * at('a') * at('s')), u: () => Math.sqrt(at('v') ** 2 - 2 * at('a') * at('s')), a: () => (at('v') ** 2 - at('u') ** 2) / (2 * at('s')), s: () => (at('v') ** 2 - at('u') ** 2) / (2 * at('a')) }[target]!();
  const n = e.number[0] / e.number[1];
  if (target === e.left) return e.right.reduce((v, [k, p]) => v * at(k) ** p, n);
  const own = e.right.find(([k]) => k === target)![1];
  const rest = e.right.filter(([k]) => k !== target).reduce((v, [k, p]) => v * at(k) ** p, n);
  return (at(e.left) / rest) ** (1 / own);
}

/** The equation for one quantity as LaTeX, with `show` writing each thing as a letter or a number. */
function sideTex(e: Equation, target: string, show: (key: string) => string, numbers: boolean): string {
  const by = numbers ? ' \\times ' : ' ';
  const neat = (k: string) => (numbers && show(k).startsWith('-') ? `(${show(k)})` : show(k));
  if (e.special === 'acceleration') {
    const [u, v, a, t] = ['u', 'v', 'a', 't'].map((k) => (k === target ? '' : neat(k)));
    return { a: `\\frac{${v} - ${u}}{${t}}`, v: `${u} + ${a}${by}${t}`, u: `${v} - ${a}${by}${t}`, t: `\\frac{${v} - ${u}}{${a}}` }[target]!;
  }
  if (e.special === 'suvat') {
    const [u, v, a, s] = ['u', 'v', 'a', 's'].map((k) => (k === target ? '' : neat(k)));
    const two = numbers ? '2 \\times ' : '2';
    return { v: `\\sqrt{${u}^2 + ${two}${a}${by}${s}}`, u: `\\sqrt{${v}^2 - ${two}${a}${by}${s}}`, a: `\\frac{${v}^2 - ${u}^2}{${two}${s}}`, s: `\\frac{${v}^2 - ${u}^2}{${two}${a}}` }[target]!;
  }
  const top: string[] = [];
  const bottom: string[] = [];
  const add = (tex: string, up: boolean) => (up ? top : bottom).push(tex);
  const raise = (k: string, p: number) => (Math.abs(p) === 1 ? neat(k) : `${/times/.test(neat(k)) ? `(${neat(k)})` : neat(k)}^${Math.abs(p)}`);
  const [n, d] = e.number;
  let root = 1;
  if (target === e.left) {
    if (n === 1 && d > 1) top.push(`\\frac{1}{${d}}`);
    else if (n > 1) top.push(String(n));
    for (const [k, p] of e.right) add(raise(k, p), p > 0);
  } else {
    const own = e.right.find(([k]) => k === target)![1];
    root = Math.abs(own);
    // The target ends up on top: if it was underneath, everything swaps over
    if (own > 0 ? d > 1 : n > 1) top.push(String(own > 0 ? d : n));
    if (own > 0 ? n > 1 : d > 1) bottom.push(String(own > 0 ? n : d));
    add(neat(e.left), own > 0);
    for (const [k, p] of e.right) if (k !== target) add(raise(k, p), p > 0 !== own > 0);
  }
  const wordy = [...top, ...bottom].some((x) => x.includes('\\text'));
  const join = (xs: string[]) => xs.join(numbers || wordy ? ' \\times ' : ' ') || '1';
  const out = bottom.length ? `\\frac{${join(top)}}{${join(bottom)}}` : join(top);
  return root === 2 ? `\\sqrt{${out}}` : out;
}

const sym = (k: string) => QUANTITIES[k].tex;
/** What to call something, which can depend on the equation: h is a depth in water, v a wave speed for waves. */
export function nameIn(e: Equation, k: string): string {
  if (e.special && k === 'v') return 'final speed';
  if (k === 'v' && e.right.some(([x]) => x === 'lam')) return 'wave speed';
  if (k === 'h' && e.left === 'p') return 'depth';
  return say(QUANTITIES[k].names[0]);
}
/** Gravity is an acceleration in American classes, and a field strength in British ones. */
export const shownUnit = (key: string, unit: string) => unitTex(key === 'g' ? by('m/s²', 'N/kg') : unit);
/** Money goes in front of its number, and everything else after. */
const withUnit = (v: number, unit: string, key: string) => (unit === '$' ? `${by('\\$', '\\text{£}')}${numberTex(v)}` : `${numberTex(v)}${shownUnit(key, unit)}`);
const POWERS: Record<string, string> = { '2': ' squared' };

/** The equation in words: "force = mass × acceleration". */
export function inWords(e: Equation): string {
  const name = (k: string) => nameIn(e, k);
  if (e.special === 'acceleration') return 'acceleration = change in velocity ÷ time';
  if (e.special === 'suvat') return by('final speed² = initial speed² + 2 × acceleration × distance', 'final speed² − initial speed² = 2 × acceleration × distance');
  const up = e.right.filter(([, p]) => p > 0).map(([k, p]) => name(k) + (POWERS[p] ?? ''));
  const down = e.right.filter(([, p]) => p < 0).map(([k]) => name(k));
  const [n, d] = e.number;
  const front = d > 1 ? ['½'] : n > 1 ? [String(n)] : up.length ? [] : ['1'];
  return `${name(e.left)} = ${[...front, ...up].join(' × ')}${down.length ? ` ÷ ${down.join(' ÷ ')}` : ''}`;
}
export const equationTex = (e: Equation) => (e.special === 'suvat' ? by(`v^2 = ${sym('u')}^2 + 2a${sym('s')}`, 'v^2 - u^2 = 2as') : `${sym(e.left)} = ${sideTex(e, e.left, sym, false)}`);

/** Big answers in units people use: 40 km rather than 4,000,000 cm. */
const BIGGER: Record<string, [per: number, unit: string, name: string][]> = {
  real: [[100, 'm', 'meters'], [1000, 'km', 'kilometers']],
  size: [[8, 'bytes', 'bytes'], [1000, 'kB', 'kilobytes'], [1000, 'MB', 'megabytes'], [1000, 'GB', 'gigabytes']],
  sound: [[8, 'bytes', 'bytes'], [1000, 'kB', 'kilobytes'], [1000, 'MB', 'megabytes'], [1000, 'GB', 'gigabytes']],
};

/** Sets of units that already go together, so nothing needs changing: 60 mph for 2 h is 120 miles. */
const TOGETHER: Record<string, string>[] = [{ v: 'mph', s: 'miles', t: 'h' }, { v: 'km/h', s: 'km', t: 'h' }];

export function solve(e: Equation, target: string, given: Known[]): FormulaProblem | null {
  const together = e.left === 's' ? TOGETHER.find((set) => given.every((k) => set[k.key] === k.unit)) : undefined;
  const unitFor = (k: string) => together?.[k] ?? QUANTITIES[k].unit;
  const known = together ? given.map((k) => ({ ...k, base: k.value })) : given;
  const at = (k: string) => known.find((x) => x.key === k)!.base;
  const plainly = work(e, target, (k) => given.find((x) => x.key === k)!.base);
  const exact = work(e, target, at);
  if (!Number.isFinite(exact) || known.some((k) => k.value < 0 && !['u', 'v', 'a', 'dT', 'dQ', 'dP'].includes(k.key))) return null;
  const q = QUANTITIES[target];
  const name = (k: string) => nameIn(e, k);
  const t = sym(target);
  const steps: Step[] = [];
  const list = (ks: Known[]) => ks.map((k) => `${sym(k.key)} = ${withUnit(k.value, k.unit === '1:' ? '' : k.unit, k.key)}`);
  const start: Line = [...list(known).flatMap((tex, i) => [{ id: `k${known[i].key}`, tex: `${tex},` }]), { id: 'ask', tex: `${t} = \\ ?` }];
  const assumed = known.find((k) => k.assumed === 'rest');

  const formula = equationTex(e);
  steps.push({
    title: 'Pick the equation',
    frames: [[{ id: 'ask', tex: formula }]],
    latex: formula,
    explanation: `You know ${known.map((k) => `the ${name(k.key)}`).join(' and ')}, and want the ${name(target)}. ${inWords(e)[0].toUpperCase()}${inWords(e).slice(1)}.${assumed ? ` Being at rest means a speed of 0.` : ''}${e.note ? ` ${e.note}` : ''}`,
    hint: `Which equation has ${[...known.map((k) => name(k.key)), name(target)].join(', ')} in it?`,
  });
  const change = known.filter((k) => k.unit !== unitFor(k.key));
  if (change.length)
    steps.push({
      title: 'Get the units ready',
      frames: [change.map((k) => ({ id: `k${k.key}`, tex: `${list([k])[0].replace(/^.*? = /, `${sym(k.key)} = `)} = ${numberTex(k.base)}${unitTex(QUANTITIES[k.key].unit)}`, tone: 'new' as const }))],
      latex: change.map((k) => `${list([k])[0]} = ${numberTex(k.base)}${unitTex(QUANTITIES[k.key].unit)}`).join(',\\quad '),
      explanation: change
        .map((k) => {
          const f = factorOf(k.key, k.unit);
          return `To change ${k.unit} to ${QUANTITIES[k.key].unit}, ${f >= 1 || Number((1 / f).toPrecision(9)) % 1 !== 0 ? `multiply by $${numberTex(Number(f.toPrecision(6)))}$` : `divide by $${numberTex(Number((1 / f).toPrecision(9)))}$`}.`;
        })
        .join(' '),
      hint: `The equation needs ${change.map((k) => `the ${name(k.key)} in ${QUANTITIES[k.key].unit}`).join(' and ')}.`,
      tone: 'key',
    });
  const subject = `${t} = ${sideTex(e, target, sym, false)}`;
  if (subject !== formula)
    steps.push({
      title: `Solve for $${t}$`,
      frames: [[{ id: 'ask', tex: formula }], [{ id: 'ask', tex: subject, tone: 'new' }]],
      latex: subject,
      explanation: `Do the opposite to both sides until $${t}$ is on its own.${/^\\sqrt/.test(subject.split('= ')[1]) ? ' The last thing left is a square, so take the square root.' : ''}`,
      hint: `What is being done to $${t}$? Undo it on both sides.`,
    });
  const put = `${t} = ${sideTex(e, target, (k) => numberTex(at(k)), true)}`;
  steps.push({
    title: 'Put the numbers in',
    frames: [[{ id: 'ask', tex: subject }], [{ id: 'ask', tex: put, tone: 'new' }]],
    latex: put,
    explanation: 'Swap each letter for its number, and work it out.',
    hint: 'Swap each letter for the number you know.',
  });
  // Files and maps come out in tiny units: change up while the number is still big
  let value = exact;
  let unit = unitFor(target);
  for (const [per, next, called] of BIGGER[target] ?? []) {
    if (next === 'bytes' ? false : value < per) break;
    const line = `${numberTex(Number(value.toPrecision(12)))}${unitTex(unit)} \\div ${numberTex(per)} = ${numberTex(threeFigures(value / per).value)}${words(` ${next}`)}`;
    steps.push({ title: `Change it to ${called}`, latex: line, frames: [[{ id: 'ask', tex: line }]], explanation: `There ${per === 8 ? 'are 8 bits in a byte' : `are ${per.toLocaleString(LOCALE)} ${unit} in 1 ${next}`}.` });
    value /= per;
    unit = next;
  }
  const r = threeFigures(value);
  const unitEnd = ['bytes', 'kB', 'MB', 'GB'].includes(unit) ? words(` ${unit}`) : unitTex(unit);
  steps.push({
    title: 'Answer',
    latex: `${t} ${r.rounded ? '\\approx' : '='} ${unit === '$' ? withUnit(r.value, '$', target) : `${numberTex(r.value)}${unitEnd}`}`,
    explanation: exact < 0 && target === 'a' ? 'Negative, because it is slowing down.' : r.rounded ? 'Rounded to 3 significant figures.' : unit ? undefined : `${name(target)[0].toUpperCase()}${name(target).slice(1)} has no unit.`,
    tone: 'result',
  });
  return {
    kind: 'formula',
    equation: e,
    target,
    known: given,
    answer: plainly,
    unit: q.unit,
    words: inWords(e),
    steps,
    start,
    like: `${numberText(threeFigures(37.5).value)}${unit ? ` ${unit}` : ''}`,
    check: (s) => check(s, target, plainly, value, unit),
  };
}

const FILE: Record<string, number> = { bit: 1, bits: 1, b: 8, byte: 8, bytes: 8, kb: 8000, mb: 8e6, gb: 8e9, kilobytes: 8000, megabytes: 8e6 };
function check(input: string, target: string, exact: number, shown: number, unit: string): CheckResult {
  const s = input.trim().replace(/^[^\d.−-]*=\s*/, '').replace(/[−–]/g, '-');
  const n = leadingNumber(s);
  if (!n) return unclear('Type a number.');
  const base = QUANTITIES[target].unit;
  const u = unitAt(n.rest);
  const file = FILE[n.rest.trim().toLowerCase()];
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(Math.abs(b) * 0.0051, 1e-12);
  if (near(n.value, shown) && (!n.rest.trim() || n.rest.trim().toLowerCase() === unit.toLowerCase())) return right(n.rest.trim() || !unit ? 'Correct!' : `Correct! On a test, write the unit too: ${unit}.`);
  if (file && base === 'bit') return near(n.value * file, exact) ? right() : wrong('Not quite. Multiply everything, then change the units.');
  if (target === 'eff' && u?.unit.id === '%') return near(n.value / 100, exact) ? right() : wrong('Not quite. Divide the useful energy by the total.');
  if (u && unitOf(base) && u.unit.kind === unitOf(base).kind) return near(n.value * factorOf(target, u.unit.id), exact) ? right() : wrong('Not quite. Check the numbers, and the units.');
  if (n.rest.trim()) return near(n.value, shown) || near(n.value, exact) ? nearly(`The number is right, but the unit should be ${unit || 'nothing at all'}.`) : wrong('Not quite. Check which equation you need.');
  if (near(n.value, exact)) return right(`Correct! That's in ${base}.`);
  const tens = Math.log10(Math.abs(n.value / exact));
  if (Number.isFinite(tens) && Math.abs(tens - Math.round(tens)) < 0.002) return nearly('Right digits, wrong size. Check you changed the units.');
  if (Math.abs(n.value - exact) <= Math.abs(exact) * 0.03) return nearly("Very close. Don't round until the end, and give 3 significant figures.");
  return wrong('Not quite. Check which equation you need, and what to do to both sides.');
}

/** The same kind of question with new numbers, worded plainly. */
export function similarFormula(p: FormulaProblem, rand: () => number): string | null {
  const e = p.equation;
  const name = (k: string) => nameIn(e, k);
  const nice = (v: number, whole = false) => {
    const x = Number((v * (0.5 + rand() * 1.4)).toPrecision(v >= 100 || v < 1 ? 1 : 2));
    return whole ? Math.max(1, Math.round(x)) : x;
  };
  for (let i = 0; i < 40; i++) {
    const at: Record<string, number> = {};
    // Choose the right-hand side, work out the left, then ask for whichever it was
    const base = (k: string) => (k === p.target ? p.answer : p.known.find((x) => x.key === k)!.base);
    for (const [k] of e.right) {
      const given = p.known.find((x) => x.key === k);
      if (given?.assumed) at[k] = given.base;
      else if (given && given.value === 0) at[k] = 0;
      else if (k === 'sc') at[k] = [10000, 25000, 50000, 100000, 200000][Math.floor(rand() * 5)];
      else if (k === 'depth') at[k] = [1, 2, 4, 8, 16, 24][Math.floor(rand() * 6)];
      else if (k === 'res') at[k] = [8, 16, 24][Math.floor(rand() * 3)];
      else if (k === 'c' || k === 'L' || k in CONSTANTS || base(k) === 3e8 || base(k) === 9.8) at[k] = base(k);
      else if (given && given.unit !== QUANTITIES[k].unit) at[k] = Number((nice(given.value) * factorOf(k, given.unit)).toPrecision(12));
      else at[k] = nice(base(k), kindOf(k) === 'people' || kindOf(k) === 'pixels');
    }
    at[e.left] = work(e, e.left, (k) => at[k]);
    if (!Number.isFinite(at[e.left])) continue;
    if (e.left === 'eff' || e.left === 'yield' || e.left === 'Rf') if (at[e.left] >= (e.left === 'yield' ? 100 : 1)) continue;
    if (e.special && at.v < at.u !== base('v') < base('u')) continue;
    const parts = p.known
      .filter((k) => !k.assumed)
      .map((k) => {
        const value = Number((at[k.key] / factorOf(k.key, k.unit)).toPrecision(12));
        return { k, value };
      });
    // Nobody wants to be given 13.3333 N
    if (parts.some(({ value }) => threeFigures(value).rounded || (!Number.isInteger(value) && value > 1000))) continue;
    const text = parts.map(({ k, value }) => `${name(k.key)} ${k.unit === '1:' ? `1:${value}` : `${numberText(value)}${k.unit ? ` ${k.unit}` : ''}`}`);
    const q = `${p.known.some((k) => k.assumed === 'rest') ? 'starting from rest, ' : ''}${text.join(', ')}, find the ${name(p.target)}`;
    return e.left === 'size' || e.left === 'sound' ? q.replace(/find the (?:image |sound )?file size/, e.left === 'size' ? 'find the image file size' : 'find the sound file size') : q;
  }
  return null;
}
