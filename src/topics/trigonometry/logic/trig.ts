import type { Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';

export class TrigError extends Error {
  name = 'TrigError';
}

export type Fn = 'sin' | 'cos' | 'tan';
export type RightSide = 'opp' | 'adj' | 'hyp';
export type Corner = 'A' | 'B' | 'C';
export type Side = 'a' | 'b' | 'c';

/** A right-angled triangle: the angle θ, and the sides named from it. */
export interface RightTriangle {
  opp: number;
  adj: number;
  hyp: number;
  angle: number;
}

/** Any triangle: sides a, b, c opposite corners A, B, C. */
export type Triangle = Record<Side | Corner, number>;

export type TrigSolution =
  | (Common & { kind: 'right'; tri: RightTriangle; given: Partial<Record<RightSide | 'angle', number>>; find: RightSide | 'angle'; uses: (RightSide | 'angle')[]; usesFrom: number })
  | (Common & { kind: 'triangle'; tri: Triangle; given: Partial<Triangle>; find: Side | Corner | 'area'; uses: (Side | Corner)[]; usesFrom: number })
  | (Common & { kind: 'value'; fn: Fn; angle: number })
  | (Common & { kind: 'equation'; fn: Fn; k: number; solutions: number[] });

interface Common {
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  /** The answer as numbers (one for a side or angle, several for an equation), for checking. */
  values: number[];
  /** Degrees (°), or a length, or an area. */
  unit: '°' | '' | 'area';
  /** The answer is exact (no rounding), so checks need the right value rather than 1 d.p. */
  exact: boolean;
}

// ─── Numbers ────────────────────────────────────────────────────────────────

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const trig = (fn: Fn, d: number) => (fn === 'sin' ? Math.sin(rad(d)) : fn === 'cos' ? Math.cos(rad(d)) : Math.tan(rad(d)));
const inverse = (fn: Fn, x: number) => deg(fn === 'sin' ? Math.asin(x) : fn === 'cos' ? Math.acos(x) : Math.atan(x));
const clean = (x: number) => Math.round(x * 1e9) / 1e9;
const isWhole = (x: number) => Number.isInteger(clean(x));

/** "5", or "4.6" to 1 d.p. */
export const fmt = (x: number) => (isWhole(x) ? `${clean(x)}` : x.toFixed(1));
const eqOrApprox = (x: number) => (isWhole(x) ? '=' : '\\approx');
/** More digits for working in the middle of a calculation. */
const mid = (x: number) => (isWhole(x) ? `${clean(x)}` : `${+x.toFixed(4)}`);
const num = (s: string) => {
  const t = s.replace(/\s+/g, '');
  const f = /^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(t);
  if (f) return Number(f[1]) / Number(f[2]);
  const r = /^(-?)√(\d+(?:\.\d+)?)(?:\/(\d+))?$/.exec(t);
  if (r) return (r[1] ? -1 : 1) * Math.sqrt(Number(r[2])) / Number(r[3] ?? 1);
  return Number(t);
};

// ─── Exact values ───────────────────────────────────────────────────────────

const EXACT: Record<Fn, Record<number, string>> = {
  sin: { 0: '0', 30: '\\frac{1}{2}', 45: '\\frac{\\sqrt{2}}{2}', 60: '\\frac{\\sqrt{3}}{2}', 90: '1' },
  cos: { 0: '1', 30: '\\frac{\\sqrt{3}}{2}', 45: '\\frac{\\sqrt{2}}{2}', 60: '\\frac{1}{2}', 90: '0' },
  tan: { 0: '0', 30: '\\frac{\\sqrt{3}}{3}', 45: '1', 60: '\\sqrt{3}' },
};

/** The exact value of sin/cos/tan of a multiple of 30° or 45°, using the angle's quadrant. */
export function exactValue(fn: Fn, angle: number): string | null {
  const a = ((angle % 360) + 360) % 360;
  if (a % 30 !== 0 && a % 45 !== 0) return null;
  if (fn === 'tan' && (a === 90 || a === 270)) return 'undefined';
  const ref = a <= 90 ? a : a <= 180 ? 180 - a : a <= 270 ? a - 180 : 360 - a;
  const v = EXACT[fn][ref];
  if (v === undefined) return null;
  const negative = clean(trig(fn, a)) < 0;
  return negative ? `-${v}` : v;
}

// ─── Reading the question ───────────────────────────────────────────────────

const NUM = String.raw`(-?\d+(?:\.\d+)?)`;
const UNKNOWN = String.raw`(x|\?|y|θ)`;

export type TrigRequest =
  | { kind: 'right'; given: Partial<Record<RightSide | 'angle', number>>; find: RightSide | 'angle' }
  | { kind: 'triangle'; given: Partial<Triangle>; find: Side | Corner | 'area' }
  | { kind: 'value'; fn: Fn; angle: number }
  | { kind: 'equation'; fn: Fn; k: number; a: number };

export function readTrig(input: string): TrigRequest | null {
  const text = input.trim().replace(/[−–]/g, '-').replace(/\s*°|\s*\b(?:degrees?|deg)\b/gi, '').replace(/θ/g, 'x');

  // sin 30, cos(45), tan 60°
  const value = new RegExp(String.raw`^(?:(?:find|work out|what is|exact value of|the exact value of)\s+)?(sin|cos|tan)\s*\(?\s*${NUM}\s*\)?\s*\??$`, 'i').exec(text);
  if (value) return { kind: 'value', fn: value[1].toLowerCase() as Fn, angle: Number(value[2]) };

  // sin x = 0.5, 2cos x = 1, tan x = -1 (for 0 to 360)
  const eq = /^(?:solve\s+)?(-?\d*(?:\.\d+)?)\s*(sin|cos|tan)\s*\(?\s*[a-z]\s*\)?\s*=\s*(-?[\d.√/]+)/i.exec(text);
  if (eq) {
    const a = eq[1] === '' ? 1 : eq[1] === '-' ? -1 : Number(eq[1]);
    const k = num(eq[3]);
    if (!Number.isFinite(k) || !Number.isFinite(a) || a === 0) throw new TrigError('Write it like sin x = 0.5.');
    return { kind: 'equation', fn: eq[2].toLowerCase() as Fn, k, a };
  }

  // Right-angled: "opposite 5, hypotenuse 10, find the angle"
  const words: Record<RightSide | 'angle', RegExp> = {
    opp: /\b(?:opposite|opp)\b/i,
    adj: /\b(?:adjacent|adj)\b/i,
    hyp: /\b(?:hypotenuse|hyp)\b/i,
    angle: /\b(?:angle|x)\b/i,
  };
  if (words.opp.test(text) || words.adj.test(text) || words.hyp.test(text)) {
    const given: Partial<Record<RightSide | 'angle', number>> = {};
    let find: RightSide | 'angle' | null = null;
    for (const key of ['opp', 'adj', 'hyp', 'angle'] as const) {
      const name = key === 'angle' ? 'angle' : words[key].source.replace(/\\b/g, '');
      const val = new RegExp(String.raw`\b${name}\b\s*(?:is|=|:|of)?\s*${NUM}`, 'i').exec(text);
      const unk = new RegExp(String.raw`(?:\b${name}\b\s*(?:is|=|:)?\s*${UNKNOWN}(?![a-z]))|(?:find\s+(?:the\s+)?${name})`, 'i').exec(text);
      if (val) given[key] = Number(val[1]);
      else if (unk) find = key;
    }
    if (!find) {
      const missing = (['angle', 'opp', 'adj', 'hyp'] as const).filter((k) => given[k] === undefined);
      if (missing.length !== 1 && given.angle === undefined) find = 'angle';
      else if (missing.length >= 1) find = missing[0];
    }
    if (!find) throw new TrigError('Say what to find, like "find the angle" or "opposite = x".');
    return { kind: 'right', given, find };
  }

  // Any triangle: "a = 7, b = 8, C = 60, find c" (sides lower case, angles upper case)
  const assigns = [...text.matchAll(/(?:^|[\s,;])([abcABC])\s*=\s*(-?\d+(?:\.\d+)?|x|\?)/g)];
  const findArea = /\barea\b/i.test(text);
  const findWord = /\bfind\s+(?:the\s+)?(?:angle\s+|side\s+)?([abcABC])\b/.exec(text);
  if (assigns.length >= 2 || (assigns.length && (findWord || findArea))) {
    const hasAngle = assigns.some((m) => /[ABC]/.test(m[1]));
    const sides = assigns.filter((m) => /[abc]/.test(m[1]) && /\d/.test(m[2])).length;
    // "a = 5, b = 3" alone is simultaneous equations territory, not a triangle
    if (!hasAngle && !(sides === 3 && (findWord || /angle/i.test(text))) && !findArea) return null;
    const given: Partial<Triangle> = {};
    let find: Side | Corner | 'area' | null = findArea ? 'area' : findWord ? (findWord[1] as Side | Corner) : null;
    for (const m of assigns) {
      if (/\d/.test(m[2])) given[m[1] as Side | Corner] = Number(m[2]);
      else find = m[1] as Side | Corner;
    }
    if (!find) throw new TrigError('Say what to find, like "find c" or "B = x".');
    return { kind: 'triangle', given, find };
  }
  return null;
}

export function solveTrig(input: string): TrigSolution {
  const req = readTrig(input);
  if (!req) throw new TrigError('Try something like "opposite 5, hypotenuse 10, find the angle" or "sin 30".');
  switch (req.kind) {
    case 'value':
      return solveValue(req.fn, req.angle);
    case 'equation':
      return solveEquation(req.fn, req.k, req.a);
    case 'right':
      return solveRight(req.given, req.find);
    case 'triangle':
      return solveTriangle(req.given, req.find);
  }
}

// ─── sin 30 ──────────────────────────────────────────────────────────────────

/** The angle between 0° and 90° with the same size of sin, cos and tan. */
const ref = (angle: number) => {
  const a = ((angle % 360) + 360) % 360;
  return a <= 90 ? a : a <= 180 ? 180 - a : a <= 270 ? a - 180 : 360 - a;
};

function solveValue(fn: Fn, angle: number): TrigSolution {
  const q = `\\${fn} ${angle}^\\circ`;
  const start: Line = [{ id: 'q', tex: q }];
  const steps: Step[] = [];
  const exact = exactValue(fn, angle);
  const x = trig(fn, angle);
  if (exact === 'undefined') {
    steps.push({ title: `$\\tan ${angle}^\\circ$ is undefined`, latex: `${q} \\text{ is undefined}`, explanation: `At $${angle}^\\circ$, $\\cos = 0$, and $\\tan = \\sin \\div \\cos$ would divide by zero. The graph of $\\tan$ has a gap (an asymptote) there.`, tone: 'warning' });
    return { kind: 'value', fn, angle, question: q, start, steps, answer: '\\text{undefined}', values: [], unit: '', exact: true };
  }
  if (exact) {
    const a = ((angle % 360) + 360) % 360;
    const r = ref(angle);
    if (r !== a) {
      const line: Line = [{ id: 'q', tex: `${q} = ${exact.startsWith('-') ? '-' : ''}\\${fn} ${r}^\\circ`, tone: 'new' }];
      steps.push({
        title: `Use the related angle, $${r}^\\circ$`,
        frames: [line],
        latex: lineLatex(line),
        explanation: `$${angle}^\\circ$ has the same size of value as $${r}^\\circ$. The graph of $\\${fn}$ shows whether it's positive or negative there: it's ${exact.startsWith('-') ? 'negative' : 'positive'}.`,
        hint: `Find $${angle}^\\circ$ on the graph of $\\${fn} x$. Which angle between $0^\\circ$ and $90^\\circ$ matches it?`,
      });
    }
    const line: Line = [{ id: 'q', tex: `${q} = ${exact}`, tone: 'focus' }];
    steps.push({
      title: 'Use the exact value',
      frames: [line],
      latex: lineLatex(line),
      explanation:
        ref(angle) === 45
          ? 'A right-angled triangle with two sides of $1$ has a hypotenuse of $\\sqrt{2}$ and two $45^\\circ$ angles.'
          : ref(angle) === 30 || ref(angle) === 60
            ? 'Cut an equilateral triangle with sides of $2$ in half: the sides are $1$, $\\sqrt{3}$ and $2$, with angles $30^\\circ$ and $60^\\circ$.'
            : `At $${ref(angle)}^\\circ$, the graph of $\\${fn}$ is at $${EXACT[fn][ref(angle)] ?? exact}$.`,
      hint: 'Learn the exact values for $0^\\circ$, $30^\\circ$, $45^\\circ$, $60^\\circ$ and $90^\\circ$.',
      tone: 'key',
    });
    steps.push({ title: 'Answer', latex: `${q} = ${exact}`, explanation: isWhole(x) ? undefined : `As a decimal, that's about $${x.toFixed(3)}$.`, tone: 'result' });
    return { kind: 'value', fn, angle, question: q, start, steps, answer: exact, values: [x], unit: '', exact: true };
  }
  steps.push({
    title: 'Use your calculator',
    latex: `${q} \\approx ${x.toFixed(4)}`,
    explanation: `There's no exact value for $${angle}^\\circ$, so use the $\\${fn}$ button (in degrees mode). Give it to 4 decimal places.`,
    tone: 'key',
  });
  steps.push({ title: 'Answer', latex: `${q} \\approx ${x.toFixed(4)}`, tone: 'result' });
  return { kind: 'value', fn, angle, question: q, start, steps, answer: x.toFixed(4), values: [x], unit: '', exact: false };
}

// ─── sin x = 0.5 ────────────────────────────────────────────────────────────

function solveEquation(fn: Fn, kRaw: number, a: number): TrigSolution {
  const k = kRaw / a;
  const lhs = `${a === 1 ? '' : a === -1 ? '-' : a}\\${fn} x`;
  const q = `${lhs} = ${fmtK(kRaw)}`;
  const start: Line = [{ id: 'q', tex: q }];
  const steps: Step[] = [];
  if (a !== 1) {
    const line: Line = [{ id: 'q', tex: `\\${fn} x = ${fmtK(k)}`, tone: 'new' }];
    steps.push({ title: `Divide both sides by $${a}$`, frames: [line], latex: lineLatex(line), explanation: `Get $\\${fn} x$ on its own first.` });
  }
  if (fn !== 'tan' && Math.abs(k) > 1 + 1e-12) {
    steps.push({ title: `$\\${fn}$ is never ${k > 0 ? 'more than 1' : 'less than -1'}`, latex: `\\${fn} x = ${fmtK(k)}`, explanation: `The graph of $\\${fn} x$ only goes from $-1$ to $1$, so it never reaches $${fmtK(k)}$. There are no solutions.`, tone: 'warning' });
    steps.push({ title: 'Answer', latex: '\\text{no solutions}', tone: 'result' });
    return { kind: 'equation', fn, k, solutions: [], question: q, start, steps, answer: '\\text{no solutions}', values: [], unit: '°', exact: true };
  }
  const p = inverse(fn, fn === 'tan' ? k : Math.max(-1, Math.min(1, k)));
  const pTex = `${fmt(p)}^\\circ`;
  const first: Line = [{ id: 'q', tex: `x = \\${fn}^{-1}\\left(${fmtK(k)}\\right) ${eqOrApprox(p)} ${pTex}`, tone: 'focus' }];
  steps.push({
    title: `Use $\\${fn}^{-1}$`,
    frames: [first],
    latex: lineLatex(first),
    explanation: `The inverse button gives one solution: $${pTex}$.${isWhole(p) ? ' It is one of the exact values.' : ''}`,
    hint: `Press $\\${fn}^{-1}$ on your calculator.`,
    tone: 'key',
  });
  const norm = (x: number) => clean(((x % 360) + 360) % 360);
  const raw = fn === 'sin' ? [p, 180 - p] : fn === 'cos' ? [p, 360 - p] : [p, p + 180];
  const solutions = [...new Set(raw.map(norm))].sort((x, y) => x - y);
  const rule = fn === 'sin' ? `$180^\\circ - ${pTex}$` : fn === 'cos' ? `$360^\\circ - ${pTex}$` : `$${pTex} + 180^\\circ$`;
  const sym = fn === 'sin' ? 'symmetrical about $90^\\circ$' : fn === 'cos' ? 'symmetrical about $180^\\circ$' : 'repeats every $180^\\circ$';
  const all: Line = [{ id: 'q', tex: solutions.map((s) => `x ${eqOrApprox(s)} ${fmt(s)}^\\circ`).join(' \\quad\\text{or}\\quad '), tone: 'new' }];
  steps.push({
    title: 'Find the other solution from the graph',
    frames: [all],
    latex: lineLatex(all),
    explanation: `The graph of $\\${fn} x$ is ${sym}, so the line $y = ${fmtK(k)}$ crosses it again at ${rule}${p < 0 ? ' (and add $360^\\circ$ to any negative angle)' : ''}. Both are between $0^\\circ$ and $360^\\circ$.`,
    hint: 'Draw the graph from 0° to 360°. Where else is it at the same height?',
  });
  const answer = solutions.map((s) => `x ${eqOrApprox(s)} ${fmt(s)}^\\circ`).join(' \\quad\\text{or}\\quad ');
  steps.push({ title: 'Answer', latex: answer, explanation: 'Between $0^\\circ$ and $360^\\circ$.', tone: 'result' });
  return { kind: 'equation', fn, k, solutions, question: q, start, steps, answer, values: solutions, unit: '°', exact: solutions.every(isWhole) };
}

function fmtK(k: number): string {
  const known: [number, string][] = [
    [0.5, '\\frac{1}{2}'],
    [Math.sqrt(2) / 2, '\\frac{\\sqrt{2}}{2}'],
    [Math.sqrt(3) / 2, '\\frac{\\sqrt{3}}{2}'],
    [Math.sqrt(3), '\\sqrt{3}'],
    [Math.sqrt(3) / 3, '\\frac{\\sqrt{3}}{3}'],
  ];
  for (const [v, t] of known) {
    if (Math.abs(Math.abs(k) - v) < 1e-9 && !isWhole(k * 2)) return `${k < 0 ? '-' : ''}${t}`;
  }
  return isWhole(k) ? `${clean(k)}` : `${+k.toFixed(4)}`;
}

// ─── Right-angled triangles ─────────────────────────────────────────────────

const RATIO: Record<Fn, [RightSide, RightSide]> = { sin: ['opp', 'hyp'], cos: ['adj', 'hyp'], tan: ['opp', 'adj'] };
const MNEMONIC: Record<Fn, string> = { sin: 'SOH', cos: 'CAH', tan: 'TOA' };
const SIDE_NAME: Record<RightSide, string> = { opp: 'opposite', adj: 'adjacent', hyp: 'hypotenuse' };
const LETTER: Record<RightSide, string> = { opp: 'O', adj: 'A', hyp: 'H' };

function solveRight(given: Partial<Record<RightSide | 'angle', number>>, find: RightSide | 'angle'): TrigSolution {
  const sides = (['opp', 'adj', 'hyp'] as const).filter((s) => given[s] !== undefined);
  for (const s of sides) if (given[s]! <= 0) throw new TrigError('Sides must be longer than 0.');
  if (given.angle !== undefined && (given.angle <= 0 || given.angle >= 90)) throw new TrigError('In a right-angled triangle, the other angles are between 0° and 90°.');
  if (given.hyp !== undefined && sides.some((s) => s !== 'hyp' && given[s]! >= given.hyp!)) throw new TrigError('The hypotenuse is the longest side, so it must be longer than the others.');
  if (given[find] !== undefined) throw new TrigError(`The ${find === 'angle' ? 'angle' : SIDE_NAME[find]} is already given.`);
  const known = sides.length + (given.angle !== undefined ? 1 : 0);
  if (known < 2) throw new TrigError('Give two things: two sides, or a side and the angle.');

  const label = (s: RightSide | 'angle') => (s === 'angle' ? (given.angle !== undefined ? `${fmt(given.angle)}^\\circ` : 'x') : given[s] !== undefined ? fmt(given[s]!) : s === find ? 'x' : '?');
  const question = `${(['opp', 'adj', 'hyp'] as const)
    .filter((s) => given[s] !== undefined || s === find)
    .map((s) => `\\text{${SIDE_NAME[s]}} = ${label(s)}`)
    .join(',\\; ')}${given.angle !== undefined || find === 'angle' ? `,\\; \\theta = ${label('angle')}` : ''}`;
  const start: Line = [{ id: 'q', tex: question }];
  const steps: Step[] = [];
  steps.push({
    title: 'Label the sides',
    latex: question,
    explanation: 'The **hypotenuse** is the longest side, opposite the right angle. The **opposite** is across from the angle $\\theta$. The **adjacent** is next to $\\theta$ (and isn\'t the hypotenuse).',
    hint: 'Which side is opposite the right angle? Which is across from θ?',
  });
  const usesFrom = steps.length;

  // Pythagoras: two sides and the third side wanted
  if (find !== 'angle' && given.angle === undefined) {
    const [p, q] = sides as [RightSide, RightSide];
    let x: number;
    let lines: string[];
    if (find === 'hyp') {
      x = Math.hypot(given[p]!, given[q]!);
      lines = [`h^2 = ${fmt(given[p]!)}^2 + ${fmt(given[q]!)}^2`, `h^2 = ${mid(given[p]! ** 2 + given[q]! ** 2)}`, `h = \\sqrt{${mid(given[p]! ** 2 + given[q]! ** 2)}} ${eqOrApprox(x)} ${fmt(x)}`];
    } else {
      const other = p === 'hyp' ? q : p;
      x = Math.sqrt(given.hyp! ** 2 - given[other]! ** 2);
      lines = [`${fmt(given.hyp!)}^2 = x^2 + ${fmt(given[other]!)}^2`, `x^2 = ${fmt(given.hyp!)}^2 - ${fmt(given[other]!)}^2 = ${mid(given.hyp! ** 2 - given[other]! ** 2)}`, `x = \\sqrt{${mid(given.hyp! ** 2 - given[other]! ** 2)}} ${eqOrApprox(x)} ${fmt(x)}`];
    }
    steps.push({
      title: "No angle: use Pythagoras' theorem",
      frames: lines.map((t) => [{ id: 'w', tex: t, tone: 'new' }]),
      latex: lines[lines.length - 1],
      explanation: `With two sides and no angle, $a^2 + b^2 = c^2$, where $c$ is the hypotenuse. ${find === 'hyp' ? 'Add the squares of the shorter sides.' : 'For a shorter side, subtract: hypotenuse² − other side².'}`,
      hint: 'Square, add (or subtract), then square root.',
      tone: 'key',
    });
    const tri = complete({ ...given, [find]: x });
    const answer = `\\text{${SIDE_NAME[find]}} ${eqOrApprox(x)} ${fmt(x)}`;
    steps.push({ title: 'Answer', latex: answer, explanation: isWhole(x) ? undefined : 'To 1 decimal place.', tone: 'result' });
    return { kind: 'right', tri, given, find, uses: [p, q, find], usesFrom, question, start, steps, answer, values: [x], unit: '', exact: isWhole(x) };
  }

  // Choose the ratio from the two sides involved
  const involved = (find === 'angle' ? sides : [...sides.filter((s) => s !== find).slice(0, 1), find]) as RightSide[];
  const pair = new Set(find === 'angle' ? involved.slice(0, 2) : involved);
  const fn = (Object.keys(RATIO) as Fn[]).find((f) => RATIO[f].every((s) => pair.has(s)))!;
  const [top, bottom] = RATIO[fn];
  steps.push({
    title: `Choose $${MNEMONIC[fn]}$`,
    latex: `\\${fn} \\theta = \\frac{\\text{${SIDE_NAME[top]}}}{\\text{${SIDE_NAME[bottom]}}}`,
    explanation: `We ${find === 'angle' ? 'know' : 'use'} the **${SIDE_NAME[top]}** and the **${SIDE_NAME[bottom]}**: that's $${LETTER[top]}$ and $${LETTER[bottom]}$, so ${MNEMONIC[fn]}: $\\${fn} \\theta = \\dfrac{${LETTER[top]}}{${LETTER[bottom]}}$.`,
    hint: 'SOH CAH TOA: which letters match the two sides you have?',
    tone: 'key',
  });

  let x: number;
  if (find === 'angle') {
    const ratio = given[top]! / given[bottom]!;
    x = inverse(fn, ratio);
    const lines = [
      `\\${fn} \\theta = \\frac{${fmt(given[top]!)}}{${fmt(given[bottom]!)}}`,
      `\\theta = \\${fn}^{-1}\\left(\\frac{${fmt(given[top]!)}}{${fmt(given[bottom]!)}}\\right)`,
      `\\theta ${eqOrApprox(x)} ${fmt(x)}^\\circ`,
    ];
    steps.push({ title: 'Put the numbers in', frames: [[{ id: 'w', tex: lines[0], tone: 'new' }]], latex: lines[0], explanation: 'Substitute the two sides.', hint: `Write $\\${fn} \\theta$ as a fraction.` });
    steps.push({
      title: `Use $\\${fn}^{-1}$`,
      frames: [[{ id: 'w', tex: lines[1], tone: 'focus' }], [{ id: 'w', tex: lines[2], tone: 'new' }]],
      latex: lines[2],
      explanation: `To find an angle, use the inverse: $\\${fn}^{-1}$ (shift, then $\\${fn}$ on a calculator).`,
      hint: 'How do you undo sin, cos or tan?',
    });
  } else {
    const known = find === top ? bottom : top;
    const k = given[known]!;
    const a = given.angle!;
    x = find === top ? k * trig(fn, a) : k / trig(fn, a);
    const sub = find === top ? `\\${fn} ${fmt(a)}^\\circ = \\frac{x}{${fmt(k)}}` : `\\${fn} ${fmt(a)}^\\circ = \\frac{${fmt(k)}}{x}`;
    const rearr = find === top ? `x = ${fmt(k)} \\times \\${fn} ${fmt(a)}^\\circ` : `x = \\frac{${fmt(k)}}{\\${fn} ${fmt(a)}^\\circ}`;
    steps.push({ title: 'Put the numbers in', frames: [[{ id: 'w', tex: sub, tone: 'new' }]], latex: sub, explanation: 'Substitute the angle and the side you know. Call the missing side $x$.', hint: 'Fill in the formula.' });
    steps.push({
      title: find === top ? `Multiply both sides by $${fmt(k)}$` : 'Rearrange to get $x$ on its own',
      frames: [[{ id: 'w', tex: rearr, tone: 'focus' }]],
      latex: rearr,
      explanation: find === top ? '$x$ is on top, so multiply.' : `$x$ is on the bottom, so it swaps with $\\${fn} ${fmt(a)}^\\circ$: divide.`,
      hint: find === top ? 'Undo the division.' : 'When x is on the bottom, x = number ÷ (sin/cos/tan).',
    });
    const calc = `x ${eqOrApprox(x)} ${fmt(x)}`;
    steps.push({ title: 'Calculate', frames: [[{ id: 'w', tex: calc, tone: 'new' }]], latex: calc, explanation: `Your calculator must be in degrees.${isWhole(x) ? '' : ' Round to 1 decimal place.'}` });
  }
  const tri = complete({ ...given, [find]: x });
  const answer = find === 'angle' ? `\\theta ${eqOrApprox(x)} ${fmt(x)}^\\circ` : `\\text{${SIDE_NAME[find]}} ${eqOrApprox(x)} ${fmt(x)}`;
  steps.push({ title: 'Answer', latex: answer, explanation: isWhole(x) ? undefined : 'To 1 decimal place.', tone: 'result' });
  return { kind: 'right', tri, given, find, uses: [top, bottom, 'angle'], usesFrom, question, start, steps, answer, values: [x], unit: find === 'angle' ? '°' : '', exact: isWhole(x) };
}

/** Every side and the angle of a right-angled triangle, from any two of them. */
function complete(g: Partial<Record<RightSide | 'angle', number>>): RightTriangle {
  let { opp, adj, hyp, angle } = g;
  if (angle === undefined) {
    if (opp !== undefined && hyp !== undefined) angle = deg(Math.asin(opp / hyp));
    else if (adj !== undefined && hyp !== undefined) angle = deg(Math.acos(adj / hyp));
    else angle = deg(Math.atan(opp! / adj!));
  }
  if (hyp === undefined) hyp = opp !== undefined ? opp / Math.sin(rad(angle)) : adj! / Math.cos(rad(angle));
  opp ??= hyp * Math.sin(rad(angle));
  adj ??= hyp * Math.cos(rad(angle));
  return { opp, adj, hyp, angle };
}

// ─── Any triangle ───────────────────────────────────────────────────────────

const OPP: Record<Side, Corner> = { a: 'A', b: 'B', c: 'C' };
const SIDE_OF: Record<Corner, Side> = { A: 'a', B: 'b', C: 'c' };

function solveTriangle(given: Partial<Triangle>, find: Side | Corner | 'area'): TrigSolution {
  for (const [k, v] of Object.entries(given)) {
    if (v! <= 0) throw new TrigError(`${k} must be more than 0.`);
    if (/[ABC]/.test(k) && v! >= 180) throw new TrigError('Angles in a triangle are less than 180°.');
  }
  const g: Partial<Triangle> = { ...given };
  const steps: Step[] = [];
  const parts = (Object.entries(given) as [string, number][]).map(([k, v]) => `${k} = ${fmt(v)}${/[ABC]/.test(k) ? '^\\circ' : ''}`);
  const question = `${parts.join(',\\; ')},\\; ${find === 'area' ? '\\text{area} = ?' : `${find} = ?`}`;
  const start: Line = [{ id: 'q', tex: question }];
  const angles = (['A', 'B', 'C'] as const).filter((k) => g[k] !== undefined);
  const sides = (['a', 'b', 'c'] as const).filter((k) => g[k] !== undefined);
  let uses: (Side | Corner)[] = [];
  const usesFrom = 0;

  // Two angles: the third makes 180°
  if (angles.length === 2 && find !== 'area' && !(g[find] !== undefined)) {
    const missing = (['A', 'B', 'C'] as const).find((k) => g[k] === undefined)!;
    const sum = g[angles[0]]! + g[angles[1]]!;
    if (sum >= 180) throw new TrigError('Those two angles add up to 180° or more, so they can\'t be in a triangle.');
    if (missing === find || sides.length) {
      g[missing] = 180 - sum;
      const line = `${missing} = 180^\\circ - ${fmt(g[angles[0]]!)}^\\circ - ${fmt(g[angles[1]]!)}^\\circ = ${fmt(g[missing]!)}^\\circ`;
      steps.push({ title: 'Angles in a triangle add up to 180°', frames: [[{ id: 'w', tex: line, tone: 'new' }]], latex: line, explanation: 'Find the third angle first.' });
    }
  }

  let x: number;
  let answer: string;
  let unit: '°' | '' | 'area' = '';
  if (g[find as Side | Corner] !== undefined && find !== 'area') {
    x = g[find as Side | Corner]!;
    answer = `${find} = ${fmt(x)}^\\circ`;
    unit = '°';
    uses = [find as Corner];
  } else if (find === 'area') {
    // ½ab sin C with two sides and the angle between them
    const pairs: [Side, Side, Corner][] = [['a', 'b', 'C'], ['b', 'c', 'A'], ['a', 'c', 'B']];
    const p = pairs.find(([s, t, c]) => g[s] !== undefined && g[t] !== undefined && g[c] !== undefined);
    if (!p) throw new TrigError('For the area, give two sides and the angle between them, like a = 5, b = 6, C = 30.');
    const [s, t, c] = p;
    x = 0.5 * g[s]! * g[t]! * Math.sin(rad(g[c]!));
    const lines = [`\\text{Area} = \\tfrac{1}{2}${s}${t}\\sin ${c}`, `\\text{Area} = \\tfrac{1}{2} \\times ${fmt(g[s]!)} \\times ${fmt(g[t]!)} \\times \\sin ${fmt(g[c]!)}^\\circ`, `\\text{Area} ${eqOrApprox(x)} ${fmt(x)}`];
    steps.push({
      title: 'Use $\\tfrac{1}{2}ab\\sin C$',
      frames: lines.map((l) => [{ id: 'w', tex: l, tone: 'new' }]),
      latex: lines[2],
      explanation: `Two sides and the angle **between** them: half of one side times the other times the sine of the angle.`,
      hint: 'Which formula uses two sides and the angle between them?',
      tone: 'key',
    });
    uses = [s, t, c];
    answer = `\\text{Area} ${eqOrApprox(x)} ${fmt(x)}`;
    unit = 'area';
  } else if (/[abc]/.test(find)) {
    const s = find as Side;
    const S = OPP[s];
    const others = (['a', 'b', 'c'] as const).filter((k) => k !== s);
    const pairWithAngle = (['a', 'b', 'c'] as const).find((k) => k !== s && g[k] !== undefined && g[OPP[k]] !== undefined);
    if (g[S] !== undefined && others.every((k) => g[k] !== undefined)) {
      // Cosine rule for a side
      const [p, q] = others;
      const x2 = g[p]! ** 2 + g[q]! ** 2 - 2 * g[p]! * g[q]! * Math.cos(rad(g[S]!));
      x = Math.sqrt(x2);
      const lines = [
        `${s}^2 = ${p}^2 + ${q}^2 - 2${p}${q}\\cos ${S}`,
        `${s}^2 = ${fmt(g[p]!)}^2 + ${fmt(g[q]!)}^2 - 2 \\times ${fmt(g[p]!)} \\times ${fmt(g[q]!)} \\times \\cos ${fmt(g[S]!)}^\\circ`,
        `${s}^2 ${eqOrApprox(x2)} ${mid(x2)}`,
        `${s} ${eqOrApprox(x)} ${fmt(x)}`,
      ];
      steps.push({
        title: 'Two sides and the angle between them: the cosine rule',
        frames: lines.slice(0, 2).map((l) => [{ id: 'w', tex: l, tone: 'new' }]),
        latex: lines[1],
        explanation: `The angle $${S}$ is between sides $${p}$ and $${q}$, and opposite the side we want. That's the cosine rule: $${s}^2 = ${p}^2 + ${q}^2 - 2${p}${q}\\cos ${S}$.`,
        hint: 'Sides and the angle between them → cosine rule.',
        tone: 'key',
      });
      steps.push({ title: 'Work it out, then square root', frames: lines.slice(2).map((l) => [{ id: 'w', tex: l, tone: 'new' }]), latex: lines[3], explanation: 'Do the multiplication before the subtraction, then square root.' });
      uses = [p, q, S, s];
    } else if (g[S] !== undefined && pairWithAngle) {
      // Sine rule for a side
      const k = pairWithAngle;
      const K = OPP[k];
      x = (g[k]! * Math.sin(rad(g[S]!))) / Math.sin(rad(g[K]!));
      const lines = [`\\frac{${s}}{\\sin ${S}} = \\frac{${k}}{\\sin ${K}}`, `\\frac{${s}}{\\sin ${fmt(g[S]!)}^\\circ} = \\frac{${fmt(g[k]!)}}{\\sin ${fmt(g[K]!)}^\\circ}`, `${s} = \\frac{${fmt(g[k]!)} \\times \\sin ${fmt(g[S]!)}^\\circ}{\\sin ${fmt(g[K]!)}^\\circ}`, `${s} ${eqOrApprox(x)} ${fmt(x)}`];
      steps.push({
        title: 'A side and its opposite angle: the sine rule',
        frames: lines.slice(0, 2).map((l) => [{ id: 'w', tex: l, tone: 'new' }]),
        latex: lines[1],
        explanation: `We know side $${k}$ and the angle opposite it, $${K}$. With the angle $${S}$ opposite the side we want, use the sine rule: $\\dfrac{a}{\\sin A} = \\dfrac{b}{\\sin B}$.`,
        hint: 'A matching side-and-opposite-angle pair → sine rule.',
        tone: 'key',
      });
      steps.push({ title: `Multiply both sides by $\\sin ${S}$`, frames: lines.slice(2).map((l) => [{ id: 'w', tex: l, tone: 'new' }]), latex: lines[3], explanation: 'Get the side on its own, then work it out.' });
      uses = [k, K, S, s];
    } else throw new TrigError(`Not enough to find ${s}. Give two sides and the angle between them, or a side with its opposite angle.`);
    answer = `${s} ${eqOrApprox(x)} ${fmt(x)}`;
  } else {
    const A = find as Corner;
    const a = SIDE_OF[A];
    const others = (['a', 'b', 'c'] as const).filter((k) => k !== a);
    const pairWithAngle = (['a', 'b', 'c'] as const).find((k) => k !== a && g[k] !== undefined && g[OPP[k]] !== undefined);
    if (sides.length === 3) {
      // Cosine rule for an angle
      const [p, q] = others;
      if (g.a! + g.b! <= g.c! || g.a! + g.c! <= g.b! || g.b! + g.c! <= g.a!) throw new TrigError("Those sides can't make a triangle: the two shorter ones must add up to more than the longest.");
      const cosA = (g[p]! ** 2 + g[q]! ** 2 - g[a]! ** 2) / (2 * g[p]! * g[q]!);
      x = deg(Math.acos(cosA));
      const lines = [
        `\\cos ${A} = \\frac{${p}^2 + ${q}^2 - ${a}^2}{2${p}${q}}`,
        `\\cos ${A} = \\frac{${fmt(g[p]!)}^2 + ${fmt(g[q]!)}^2 - ${fmt(g[a]!)}^2}{2 \\times ${fmt(g[p]!)} \\times ${fmt(g[q]!)}} ${eqOrApprox(cosA)} ${mid(cosA)}`,
        `${A} = \\cos^{-1}(${mid(cosA)}) ${eqOrApprox(x)} ${fmt(x)}^\\circ`,
      ];
      steps.push({
        title: 'Three sides: the cosine rule for an angle',
        frames: lines.slice(0, 2).map((l) => [{ id: 'w', tex: l, tone: 'new' }]),
        latex: lines[1],
        explanation: `With all three sides, rearrange the cosine rule: $\\cos ${A} = \\dfrac{${p}^2 + ${q}^2 - ${a}^2}{2${p}${q}}$. The side opposite $${A}$ is the one subtracted.`,
        hint: 'Three sides, no angles → cosine rule.',
        tone: 'key',
      });
      steps.push({ title: 'Use $\\cos^{-1}$', frames: [[{ id: 'w', tex: lines[2], tone: 'new' }]], latex: lines[2], explanation: 'The inverse cosine gives the angle.' });
      uses = [p, q, a, A];
    } else if (g[a] !== undefined && pairWithAngle) {
      // Sine rule for an angle
      const k = pairWithAngle;
      const K = OPP[k];
      const sinA = (g[a]! * Math.sin(rad(g[K]!))) / g[k]!;
      if (sinA > 1 + 1e-9) throw new TrigError("Those measurements can't make a triangle (sin would be more than 1).");
      x = deg(Math.asin(Math.min(1, sinA)));
      const lines = [`\\frac{\\sin ${A}}{${a}} = \\frac{\\sin ${K}}{${k}}`, `\\sin ${A} = \\frac{${fmt(g[a]!)} \\times \\sin ${fmt(g[K]!)}^\\circ}{${fmt(g[k]!)}} ${eqOrApprox(sinA)} ${mid(sinA)}`, `${A} = \\sin^{-1}(${mid(sinA)}) ${eqOrApprox(x)} ${fmt(x)}^\\circ`];
      steps.push({
        title: 'The sine rule for an angle',
        frames: lines.slice(0, 2).map((l) => [{ id: 'w', tex: l, tone: 'new' }]),
        latex: lines[1],
        explanation: `We know side $${k}$ and its opposite angle $${K}$, and the side $${a}$ opposite the angle we want. For angles, put the sines on top: $\\dfrac{\\sin A}{a} = \\dfrac{\\sin B}{b}$.`,
        hint: 'A matching side-and-opposite-angle pair → sine rule.',
        tone: 'key',
      });
      steps.push({ title: 'Use $\\sin^{-1}$', frames: [[{ id: 'w', tex: lines[2], tone: 'new' }]], latex: lines[2], explanation: 'The inverse sine gives the acute angle.' });
      uses = [k, K, a, A];
    } else throw new TrigError(`Not enough to find angle ${A}. Give three sides, or a side and its opposite angle plus the side opposite ${A}.`);
    answer = `${A} ${eqOrApprox(x)} ${fmt(x)}^\\circ`;
    unit = '°';
  }
  steps.push({ title: 'Answer', latex: answer, explanation: isWhole(x) ? undefined : 'To 1 decimal place.', tone: 'result' });
  const tri = completeTriangle({ ...g, ...(find !== 'area' ? { [find]: x } : {}) });
  return { kind: 'triangle', tri, given, find, uses, usesFrom, question, start, steps, answer, values: [x], unit, exact: isWhole(x) };
}

/** Fill in every side and angle (for drawing), from enough given parts. */
export function completeTriangle(g: Partial<Triangle>): Triangle {
  const t = { ...g };
  for (let guard = 0; guard < 8; guard++) {
    const angles = (['A', 'B', 'C'] as const).filter((k) => t[k] !== undefined);
    if (angles.length === 2) {
      const m = (['A', 'B', 'C'] as const).find((k) => t[k] === undefined)!;
      t[m] = 180 - t[angles[0]]! - t[angles[1]]!;
    }
    // Cosine rule for missing sides / angles
    for (const s of ['a', 'b', 'c'] as const) {
      const S = OPP[s];
      const [p, q] = (['a', 'b', 'c'] as const).filter((k) => k !== s);
      if (t[s] === undefined && t[S] !== undefined && t[p] !== undefined && t[q] !== undefined) t[s] = Math.sqrt(t[p]! ** 2 + t[q]! ** 2 - 2 * t[p]! * t[q]! * Math.cos(rad(t[S]!)));
      if (t[S] === undefined && t[s] !== undefined && t[p] !== undefined && t[q] !== undefined) t[S] = deg(Math.acos(Math.max(-1, Math.min(1, (t[p]! ** 2 + t[q]! ** 2 - t[s]! ** 2) / (2 * t[p]! * t[q]!)))));
    }
    // Sine rule from any complete pair
    const pair = (['a', 'b', 'c'] as const).find((k) => t[k] !== undefined && t[OPP[k]] !== undefined);
    if (pair) {
      const ratio = t[pair]! / Math.sin(rad(t[OPP[pair]]!));
      for (const s of ['a', 'b', 'c'] as const) {
        if (t[s] === undefined && t[OPP[s]] !== undefined) t[s] = ratio * Math.sin(rad(t[OPP[s]]!));
        if (t[OPP[s]] === undefined && t[s] !== undefined && t[s]! / ratio <= 1) t[OPP[s]] = deg(Math.asin(t[s]! / ratio));
      }
    }
  }
  return { a: t.a ?? 1, b: t.b ?? 1, c: t.c ?? 1, A: t.A ?? 60, B: t.B ?? 60, C: t.C ?? 60 };
}
