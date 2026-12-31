import type { CheckResult, Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';

export class PythagorasError extends Error {
  name = 'PythagorasError';
}

export type Leg = 'a' | 'b' | 'c';

/** A right triangle with shorter sides a and b and hypotenuse c. */
export interface PythagorasSolution {
  kind: 'side' | 'distance' | 'check';
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  sides: Record<Leg, number>;
  given: Partial<Record<Leg, number>>;
  /** The side being found (none when checking). */
  find: Leg | null;
  /** For distance questions: the two points. */
  points?: [[number, number], [number, number]];
  /** For checks: is it right-angled? */
  rightAngled?: boolean;
  /** Step from which the squares on the sides are shown with their areas. */
  squaresFrom: number;
  /** The numeric answer and how close a typed one must be. */
  value: number;
  exact: boolean;
}

const NUM = String.raw`(\d+(?:\.\d+)?)`;
const SNUM = String.raw`(-?\d+(?:\.\d+)?)`;

const clean = (x: number) => Math.round(x * 1e9) / 1e9;
const isWhole = (x: number) => Number.isInteger(clean(x));
export const fmt = (x: number) => (isWhole(x) ? `${clean(x)}` : `${+x.toFixed(4)}`);
const dp1 = (x: number) => (isWhole(x) ? `${clean(x)}` : x.toFixed(1));

/** √n as k√m when n is a whole number: √50 = 5√2. */
function surd(n: number): string | null {
  if (!isWhole(n) || n < 0) return null;
  let k = 1;
  let m = clean(n);
  for (let f = 2; f * f <= m; f++) {
    while (m % (f * f) === 0) {
      m /= f * f;
      k *= f;
    }
  }
  if (m === 1) return `${k}`;
  return `${k === 1 ? '' : k}\\sqrt{${m}}`;
}

export type PythagorasRequest =
  | { kind: 'side'; given: Partial<Record<Leg, number>>; find: Leg }
  | { kind: 'distance'; points: [[number, number], [number, number]] }
  | { kind: 'check'; lengths: [number, number, number] };

/** Read the question, or null if it isn't a Pythagoras one. */
export function readPythagoras(input: string): PythagorasRequest | null {
  const text = input.trim().replace(/[−–]/g, '-').replace(/['’]s\b/g, 's');
  const lower = text.toLowerCase();
  const mentions = /pythag/.test(lower);
  if (/\b(opposite|opp|adjacent|adj|angle|sin|cos|tan)\b/.test(lower)) return null;
  // An angle (A, B, C) or an area means the sine / cosine rules
  if (/(?:^|[\s,;])[ABC]\s*=/.test(text) || /\barea\b/.test(lower)) return null;

  // Distance between two points
  const pts = [...text.matchAll(new RegExp(String.raw`\(\s*${SNUM}\s*,\s*${SNUM}\s*\)`, 'g'))].map((m) => [Number(m[1]), Number(m[2])] as [number, number]);
  if (pts.length === 2 && (mentions || /\b(distance|length|how far|far apart)\b/.test(lower))) return { kind: 'distance', points: [pts[0], pts[1]] };
  if (pts.length) return null;

  // Is it a right triangle?
  const nums = [...lower.matchAll(new RegExp(NUM, 'g'))].map((m) => Number(m[1]));
  if (/right[\s-]*angled?|\bcheck\b|\bis\b.*\btriangle\b/.test(lower) && nums.length === 3 && !/\bfind\b|=\s*(\?|x)/.test(lower)) {
    return { kind: 'check', lengths: [nums[0], nums[1], nums[2]] };
  }

  // a = 3, b = 4, c = ? (c is the hypotenuse)
  const assigns = [...text.matchAll(/(?:^|[\s,;])([abc])\s*=\s*(\d+(?:\.\d+)?|x|\?)/g)];
  if (assigns.length >= 2 || (assigns.length && /\bfind\s+[abc]\b/.test(text))) {
    const given: Partial<Record<Leg, number>> = {};
    let find: Leg | null = null;
    for (const m of assigns) {
      if (/\d/.test(m[2])) given[m[1] as Leg] = Number(m[2]);
      else find = m[1] as Leg;
    }
    const f = /\bfind\s+([abc])\b/.exec(text);
    if (f) find = f[1] as Leg;
    const known = Object.keys(given).length;
    if (known === 2) find ??= (['a', 'b', 'c'] as const).find((k) => given[k] === undefined)!;
    if (known === 2 && find && given[find] === undefined) return { kind: 'side', given, find };
    return null;
  }

  // "hypotenuse 13, side 5", "shorter sides 6 and 8", "pythagoras 3, 4"
  const hyp = new RegExp(String.raw`\b(?:hypotenuse|hyp|longest side)\s*(?:is|=|:|of)?\s*${NUM}`).exec(lower);
  const wordy = /\b(hypotenuse|hyp|shorter sides?|short sides?|legs?|sides?)\b/.test(lower);
  if (!mentions && !wordy) return null;
  if (hyp) {
    const rest = lower.replace(hyp[0], ' ');
    const side = new RegExp(NUM).exec(rest);
    if (!side) throw new PythagorasError('Give a shorter side too, like "hypotenuse 13, side 5".');
    return { kind: 'side', given: { a: Number(side[1]), c: Number(hyp[1]) }, find: 'b' };
  }
  if (nums.length === 2 && (mentions || /\b(shorter|short|legs?|sides?)\b/.test(lower))) return { kind: 'side', given: { a: nums[0], b: nums[1] }, find: 'c' };
  if (mentions) throw new PythagorasError('Give two sides, like "pythagorean theorem 3 and 4", or "hypotenuse 13, side 5".');
  return null;
}

export function solvePythagoras(input: string): PythagorasSolution {
  const req = readPythagoras(input);
  if (!req) throw new PythagorasError('Try "pythagorean theorem 3 and 4" or "hypotenuse 13, side 5".');
  if (req.kind === 'check') return check(req.lengths);
  if (req.kind === 'distance') return distance(req.points);
  return side(req.given, req.find);
}

// ─── Finding a side ─────────────────────────────────────────────────────────

function side(given: Partial<Record<Leg, number>>, find: Leg, intro: Step[] = [], extra: Partial<PythagorasSolution> = {}): PythagorasSolution {
  for (const v of Object.values(given)) if (v! <= 0) throw new PythagorasError('Sides must be longer than 0.');
  const question =
    extra.question ?? (['a', 'b', 'c'] as const).map((k) => `${k} = ${given[k] !== undefined ? fmt(given[k]!) : '?'}`).join(',\\; ');
  const start: Line = extra.start ?? [{ id: 'q', tex: question }];
  const steps: Step[] = [...intro];
  const name = extra.kind === 'distance' ? 'd' : find;

  if (find === 'c') {
    const [a, b] = [given.a!, given.b!];
    const c2 = a * a + b * b;
    const c = Math.sqrt(c2);
    steps.push({
      title: 'Find the hypotenuse',
      latex: `${name} \\text{ is the hypotenuse}`,
      explanation: "The **hypotenuse** is the longest side, opposite the right angle. We're finding it, so we'll **add** the squares of the other two sides.",
      hint: 'Which side is opposite the right angle?',
    });
    const squaresFrom = steps.length;
    const lines = theoremLines(`${fmt(a)}^2 + ${fmt(b)}^2 = ${name}^2`, `${fmt(a * a)} + ${fmt(b * b)} = ${name}^2`, `${name}^2 = ${fmt(c2)}`);
    steps.push({
      title: "The Pythagorean theorem: $a^2 + b^2 = c^2$",
      frames: [[{ id: 'w', tex: 'a^2 + b^2 = c^2', tone: 'focus' }]],
      latex: 'a^2 + b^2 = c^2',
      explanation: 'The square on the hypotenuse has the same area as the squares on the other two sides added together.',
      hint: 'Square the two shorter sides and add them.',
      tone: 'key',
    });
    steps.push({ title: 'Put the numbers in and square them', frames: lines, latex: lineLatex(lines[lines.length - 1]), explanation: `$${fmt(a)}^2 = ${fmt(a * a)}$ and $${fmt(b)}^2 = ${fmt(b * b)}$. Add them to get the square on the hypotenuse.`, hint: 'Square each side, then add.' });
    return finish(steps, start, question, { a, b, c }, given, 'c', c2, squaresFrom, extra);
  }

  const leg = find;
  const other = leg === 'a' ? 'b' : 'a';
  const [h, o] = [given.c!, given[other]!];
  if (o >= h) throw new PythagorasError('The hypotenuse (c) is the longest side, so it must be longer than the others.');
  const x2 = h * h - o * o;
  const x = Math.sqrt(x2);
  steps.push({
    title: 'Find a shorter side',
    latex: `c = ${fmt(h)} \\text{ is the hypotenuse}`,
    explanation: "The **hypotenuse** is the longest side. We know it, and we're finding a shorter side, so we'll **subtract**: the bigger square take away the smaller one.",
    hint: 'Is the side you want the hypotenuse or a shorter side?',
  });
  const squaresFrom = steps.length;
  steps.push({
    title: "The Pythagorean theorem: $a^2 + b^2 = c^2$",
    frames: [[{ id: 'w', tex: 'a^2 + b^2 = c^2', tone: 'focus' }]],
    latex: 'a^2 + b^2 = c^2',
    explanation: 'The square on the hypotenuse equals the two smaller squares added together, so a smaller square is the big square **minus** the other small one.',
    hint: 'Hypotenuse squared, take away the other side squared.',
    tone: 'key',
  });
  const lines = theoremLines(`${leg}^2 + ${fmt(o)}^2 = ${fmt(h)}^2`, `${leg}^2 = ${fmt(h)}^2 - ${fmt(o)}^2`, `${leg}^2 = ${fmt(h * h)} - ${fmt(o * o)} = ${fmt(x2)}`);
  steps.push({ title: 'Put the numbers in and subtract', frames: lines, latex: lineLatex(lines[lines.length - 1]), explanation: `$${fmt(h)}^2 = ${fmt(h * h)}$ and $${fmt(o)}^2 = ${fmt(o * o)}$. Subtract to get the square on the side we want.`, hint: 'Square both, then subtract.' });
  return finish(steps, start, question, { ...{ a: 0, b: 0, c: h }, [other]: o, [leg]: x } as Record<Leg, number>, given, leg, x2, squaresFrom, extra);
}

const theoremLines = (...texs: string[]): Line[] => texs.map((tex, i) => [{ id: 'w', tex, tone: i === texs.length - 1 ? 'merge' : 'new' }]);

function finish(steps: Step[], start: Line, question: string, sides: Record<Leg, number>, given: Partial<Record<Leg, number>>, find: Leg, square: number, squaresFrom: number, extra: Partial<PythagorasSolution>): PythagorasSolution {
  const name = extra.kind === 'distance' ? 'd' : find;
  const x = Math.sqrt(square);
  const s = surd(square);
  const exact = isWhole(x);
  const result = exact ? `${name} = ${clean(x)}` : s && !s.startsWith('\\sqrt') ? `${name} = \\sqrt{${fmt(square)}} = ${s} \\approx ${dp1(x)}` : `${name} = \\sqrt{${fmt(square)}} \\approx ${dp1(x)}`;
  steps.push({
    title: 'Square root',
    frames: [[{ id: 'w', tex: result, tone: 'new' }]],
    latex: result,
    explanation: exact ? `$${fmt(square)}$ is a square number: $${clean(x)} \\times ${clean(x)} = ${fmt(square)}$.` : `Square root to undo the square. Leave it as $\\sqrt{${fmt(square)}}$ for an exact answer, or round to 1 decimal place.`,
    hint: 'Undo the square.',
  });
  const answer = exact ? `${name} = ${clean(x)}` : `${name} = ${s && !s.startsWith('\\sqrt') ? s : `\\sqrt{${fmt(square)}}`} \\approx ${dp1(x)}`;
  steps.push({ title: 'Answer', latex: answer, explanation: extra.kind === 'distance' ? 'That is the straight-line distance between the points.' : find === 'c' ? 'Check: the hypotenuse should be the longest side.' : 'Check: it should be shorter than the hypotenuse.', tone: 'result' });
  return { kind: 'side', question, start, steps, answer, sides, given, find, squaresFrom, value: x, exact, ...extra };
}

// ─── Distance between two points ────────────────────────────────────────────

function distance(points: [[number, number], [number, number]]): PythagorasSolution {
  const [[x1, y1], [x2, y2]] = points;
  const [dx, dy] = [Math.abs(x2 - x1), Math.abs(y2 - y1)];
  if (!dx && !dy) throw new PythagorasError('Those are the same point, so the distance is 0.');
  const pt = (p: [number, number]) => `(${fmt(p[0])}, ${fmt(p[1])})`;
  const question = `\\text{distance from } ${pt(points[0])} \\text{ to } ${pt(points[1])}`;
  const start: Line = [{ id: 'q', tex: question }];
  const intro: Step[] = [
    {
      title: 'Make a right triangle',
      frames: [[{ id: 'w', tex: `\\text{across} = ${fmt(x2)} - ${paren(x1)} = ${fmt(x2 - x1)}, \\quad \\text{up} = ${fmt(y2)} - ${paren(y1)} = ${fmt(y2 - y1)}`, tone: 'new' }]],
      latex: `\\text{across} = ${fmt(dx)}, \\quad \\text{up} = ${fmt(dy)}`,
      explanation: 'Go across, then up (or down): those are the two shorter sides, and the straight line between the points is the hypotenuse. A minus sign only means left or down, so use the size.',
      hint: 'How far across is it? How far up?',
      tone: 'key',
    },
  ];
  if (!dx || !dy) {
    const d = dx || dy;
    intro.push({ title: 'Answer', latex: `d = ${fmt(d)}`, explanation: 'The points line up, so the distance is just the difference.', tone: 'result' });
    return { kind: 'distance', question, start, steps: intro, answer: `d = ${fmt(d)}`, sides: { a: dx || 0.0001, b: dy || 0.0001, c: d }, given: { a: dx, b: dy }, find: 'c', points, squaresFrom: 99, value: d, exact: true };
  }
  return side({ a: dx, b: dy }, 'c', intro, { kind: 'distance', question, start, points });
}
const paren = (x: number) => (x < 0 ? `(${fmt(x)})` : fmt(x));

// ─── Is it a right triangle? ────────────────────────────────────────────────────

function check(lengths: [number, number, number]): PythagorasSolution {
  const [a, b, c] = [...lengths].sort((x, y) => x - y);
  if (a <= 0) throw new PythagorasError('Sides must be longer than 0.');
  if (a + b <= c) throw new PythagorasError("Those lengths can't make a triangle: the two shorter ones must add up to more than the longest.");
  const question = `${fmt(lengths[0])},\\; ${fmt(lengths[1])},\\; ${fmt(lengths[2])} \\;\\text{a right triangle?}`;
  const start: Line = [{ id: 'q', tex: question }];
  const sum = a * a + b * b;
  const right = Math.abs(sum - c * c) < 1e-9;
  const steps: Step[] = [
    {
      title: 'The longest side would be the hypotenuse',
      latex: `c = ${fmt(c)}`,
      explanation: "If it's a right triangle, the longest side is opposite the right angle. Test whether the theorem works.",
    },
    {
      title: "Does $a^2 + b^2 = c^2$?",
      frames: theoremLines(`${fmt(a)}^2 + ${fmt(b)}^2 = ${fmt(a * a)} + ${fmt(b * b)} = ${fmt(sum)}`, `${fmt(c)}^2 = ${fmt(c * c)}`, `${fmt(sum)} ${right ? '=' : '\\neq'} ${fmt(c * c)}`),
      latex: `${fmt(sum)} ${right ? '=' : '\\neq'} ${fmt(c * c)}`,
      explanation: 'Add the squares of the two shorter sides and compare with the square of the longest.',
      hint: 'Square the two shorter sides and add. Is that the longest side squared?',
      tone: 'key',
    },
  ];
  const answer = right ? '\\text{Yes, it is a right triangle}' : `\\text{No: } ${fmt(sum)} \\neq ${fmt(c * c)}`;
  steps.push({
    title: 'Answer',
    latex: answer,
    explanation: right ? 'The squares match, so the angle opposite the longest side is exactly 90°.' : sum > c * c ? 'The small squares are too big: the biggest angle is less than 90° (acute).' : 'The small squares are too small: the biggest angle is more than 90° (obtuse).',
    tone: 'result',
  });
  return { kind: 'check', question, start, steps, answer, sides: { a, b, c }, given: { a, b, c }, find: null, rightAngled: right, squaresFrom: 1, value: right ? 1 : 0, exact: true };
}

// ─── Checking an answer ─────────────────────────────────────────────────────

function readNumber(s: string): number | null {
  const t = s.replace(/\s+/g, '').replace(/^[a-z]+(=|≈)/i, '');
  const r = /^(\d*(?:\.\d+)?)√\(?(\d+(?:\.\d+)?)\)?$/.exec(t) ?? /^(\d*(?:\.\d+)?)sqrt\(?(\d+(?:\.\d+)?)\)?$/i.exec(t);
  if (r) return Number(r[1] || 1) * Math.sqrt(Number(r[2]));
  return /^\d+(?:\.\d+)?$/.test(t) ? Number(t) : null;
}

export function checkPythagoras(input: string, sol: PythagorasSolution): CheckResult {
  const text = input.trim().toLowerCase();
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  if (sol.kind === 'check') {
    const yes = /^(yes|y|true|it is|right[- ]?angled)/.test(text);
    const no = /^(no|n|false|not)/.test(text);
    if (!yes && !no) return { status: 'invalid', message: 'Answer yes or no.' };
    return yes === sol.rightAngled ? { status: 'correct', message: sol.rightAngled ? 'Correct! The squares match.' : "Correct! The squares don't match." } : { status: 'incorrect', message: 'Not quite. Compare a² + b² with c².' };
  }
  const x = readNumber(text);
  if (x === null) return { status: 'invalid', message: 'Give a number, like 5, 6.4 or √41.' };
  if (Math.abs(x - sol.value) < (sol.exact ? 1e-6 : 0.051)) return { status: 'correct', message: 'Correct!' };
  if (Math.abs(x * x - sol.value * sol.value) < 1e-6) return { status: 'correct', message: 'Correct!' };
  if (Math.abs(x - sol.value * sol.value) < 1e-6) return { status: 'partial', message: "That's the square. Now square root it." };
  if (sol.find && sol.find !== 'c' && Math.abs(x - Math.sqrt(sol.sides.c ** 2 + sol.sides[sol.find === 'a' ? 'b' : 'a'] ** 2)) < 0.051) {
    return { status: 'incorrect', message: "You added the squares. For a shorter side, subtract: hypotenuse² − other side²." };
  }
  if (Math.abs(x - sol.value) < 0.6) return { status: 'partial', message: 'Close! Round to 1 decimal place.' };
  return { status: 'incorrect', message: 'Not quite. Square, add or subtract, then square root.' };
}
