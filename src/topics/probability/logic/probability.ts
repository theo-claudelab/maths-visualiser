import type { Statement } from '@/core/math/ast';
import { variablesIn } from '@/core/math/ast';
import { Fraction } from '@/core/math/fraction';
import { nodeToLatex } from '@/core/math/latex';
import { evaluate } from '@/core/math/linear';
import { parseExpression } from '@/core/math/parser';
import type { CheckResult, Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';
import { solveParsed } from '@/topics/inequalities/logic/solve';

export class ProbabilityError extends Error {
  name = 'ProbabilityError';
}

const fmt = (f: Fraction, decimals: boolean) => f.toLatex({ decimals });

// ─── Probability tables: "red 0.2, blue 0.35, green x, yellow 2x" ───────────

export interface TableOutcome {
  label: string;
  /** What was given, as LaTeX ("0.2", "2x", "?"). */
  given: string;
  value: Fraction;
  unknown: boolean;
}

export interface TableSolution {
  kind: 'table';
  start: Line;
  steps: Step[];
  outcomes: TableOutcome[];
  letter: string | null;
  letterValue: Fraction | null;
  trials: number | null;
  decimals: boolean;
  /** Step index from which the table values are all known. */
  filledAt: number;
  answer: string;
}

export function readTable(input: string): { outcomes: { label: string; raw: string }[]; trials: number | null } | null {
  const parts = input
    .replace(/^\s*probability(?: table)?\s*:?\s*/i, '')
    .split(/[,;\n]/)
    .map((p) => p.trim())
    .filter(Boolean);
  const outcomes: { label: string; raw: string }[] = [];
  let trials: number | null = null;
  for (const p of parts) {
    const t = /^(\d+)\s+(spins?|rolls?|throws?|trials?|times|goes|picks?|draws?|days|people|games)$/i.exec(p);
    if (t) {
      trials = Number(t[1]);
      continue;
    }
    // label, then a value that starts like a number, "?" or a single letter (so "green x" isn't read as "g" + "reen x")
    const m = /^(?:p\()?([a-z][a-z ]*?)(?:\)\s*[:=]?\s*|\s*[:=]\s*|\s+)((?:[\d.?(\-]|[a-z](?![a-z]))[\d.?/%+\-*()a-z ]*)$/i.exec(p);
    if (!m) return null;
    const raw = m[2].trim();
    // The value must look like a probability: a number, fraction, percentage, "?" or an expression in one letter
    if (!/^[\d.?/%+\-*()a-z ]+$/i.test(raw) || /[a-z]{2,}/i.test(raw.replace(/\s/g, ''))) return null;
    outcomes.push({ label: m[1].trim(), raw });
  }
  return outcomes.length >= 2 ? { outcomes, trials } : null;
}

export function solveTable(input: string): TableSolution {
  const read = readTable(input);
  if (!read) throw new ProbabilityError('List outcomes and probabilities, like: red 0.2, blue 0.35, green x, yellow 2x');
  const decimals = /\d\.\d/.test(input);
  const usedLetters = new Set(read.outcomes.flatMap((o) => o.raw.match(/[a-z]/gi) ?? []));
  const letter = usedLetters.size ? [...usedLetters][0].toLowerCase() : read.outcomes.some((o) => o.raw.includes('?')) ? 'x' : null;
  if (usedLetters.size > 1) throw new ProbabilityError('Use just one letter for the unknowns.');
  const questionMarks = read.outcomes.filter((o) => o.raw.includes('?')).length;
  if (questionMarks > 1 && !usedLetters.size) throw new ProbabilityError('Only one probability can be missing. Use a letter (like x and 2x) for more.');

  const nodes = read.outcomes.map((o) => {
    const text = o.raw.replace('?', letter ?? 'x').replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
    try {
      return parseExpression(text);
    } catch {
      throw new ProbabilityError(`I couldn't read "${o.raw}" as a probability.`);
    }
  });
  const steps: Step[] = [];
  let letterValue: Fraction | null = null;
  const sumNode = nodes.slice(1).reduce((acc, n) => ({ type: 'add', left: acc, right: n }) as const, nodes[0] as import('@/core/math/ast').Node);
  const stmt: Statement = { parts: [sumNode, { type: 'num', value: Fraction.ONE, raw: '1' }], ops: ['='] };

  if (letter) {
    const sol = solveParsed(stmt, letter, decimals);
    steps.push({
      title: 'The probabilities add up to 1',
      frames: [sol.start],
      latex: lineLatex(sol.start),
      explanation: 'Something must happen, so all the probabilities in the table add up to exactly $1$.',
      hint: 'What do all the probabilities add up to?',
      tone: 'key',
    });
    steps.push(...sol.steps.slice(0, -1));
    if (sol.set.kind !== 'interval' || !sol.set.lower || !sol.set.upper) throw new ProbabilityError('Those probabilities can never add up to 1.');
    letterValue = sol.set.lower.value;
  }
  const env = letter && letterValue ? { [letter]: letterValue } : {};
  const outcomes: TableOutcome[] = read.outcomes.map((o, i) => ({
    label: o.label,
    given: o.raw.includes('?') ? '?' : nodeToLatex(nodes[i]),
    value: evaluate(nodes[i], env),
    unknown: variablesIn(nodes[i]).size > 0 || o.raw.includes('?'),
  }));
  const total = outcomes.reduce((a, o) => a.add(o.value), Fraction.ZERO);
  if (!letter && !total.eq(1)) {
    steps.push({ title: "These don't add up to 1", latex: `${outcomes.map((o) => fmt(o.value, decimals)).join(' + ')} = ${fmt(total, decimals)}`, explanation: 'The probabilities of all the outcomes must add up to exactly 1. Check the numbers.', tone: 'warning' });
  }
  const bad = outcomes.find((o) => o.value.isNegative() || o.value.gt(1));
  if (bad) steps.push({ title: 'Something is wrong', explanation: `The probability for ${bad.label} comes out as $${fmt(bad.value, decimals)}$, but probabilities must be between 0 and 1.`, tone: 'warning' });

  const unknowns = outcomes.filter((o) => o.unknown && o.given !== letter);
  if (letter && letterValue && unknowns.length) {
    const lines = unknowns.map((o) => `P(\\text{${o.label}}) = ${o.given.replace(new RegExp(letter, 'g'), `\\times ${fmt(letterValue!, decimals)}`).replace(/^\\times /, '')} = ${fmt(o.value, decimals)}`);
    steps.push({
      title: 'Work out each missing probability',
      latex: `\\begin{aligned} ${lines.map((l) => l.replace(' = ', ' &= ')).join(' \\\\ ')} \\end{aligned}`,
      explanation: `Put $${letter} = ${fmt(letterValue, decimals)}$ into each expression.`,
      hint: `Substitute your value of $${letter}$.`,
    });
  }
  const filledAt = steps.length - 1;
  if (read.trials) {
    const n = read.trials;
    const lines = outcomes.map((o) => `\\text{${o.label}}: & ${fmt(o.value, decimals)} \\times ${n} = ${fmt(o.value.mul(n), decimals)}`);
    steps.push({
      title: 'Expected frequency',
      latex: `\\begin{aligned} ${lines.join(' \\\\ ')} \\end{aligned}`,
      explanation: `Expected number = probability × number of trials. Over ${read.trials} goes you'd *expect* about this many of each, though real results vary.`,
      hint: 'Multiply each probability by the number of trials.',
    });
  }
  const answer = letter && letterValue ? `${letter} = ${fmt(letterValue, decimals)}` : outcomes.map((o) => `P(\\text{${o.label}}) = ${fmt(o.value, decimals)}`).join(',\\ ');
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  const start: Line = [{ id: 'table', tex: `\\text{${read.outcomes.map((o) => o.label).join(', ')}}` }];
  return { kind: 'table', start, steps, outcomes, letter, letterValue, trials: read.trials, decimals, filledAt, answer };
}

// ─── Two picks from a bag: tree diagrams ────────────────────────────────────

export interface BagSolution {
  kind: 'bag';
  start: Line;
  steps: Step[];
  colours: { name: string; count: number }[];
  replace: boolean;
  /** first[i] = P(colour i first); second[i][j] = P(colour j second | i first). */
  first: Fraction[];
  second: Fraction[][];
  outcomes: { i: number; j: number; p: Fraction }[];
  questions: { label: string; p: Fraction; cells: [number, number][] }[];
  answer: string;
}

export function readBag(input: string): { colours: { name: string; count: number }[]; replace: boolean } | null {
  const t = input.toLowerCase();
  if (!/\b(bag|box|jar|pick|picks|picked|take|taken|takes|chosen|choose|draw|drawn|replacement|counters|balls|sweets)\b/.test(t)) return null;
  const colours: { name: string; count: number }[] = [];
  for (const m of t.matchAll(/(\d+)\s+([a-z]+)/g)) {
    const name = m[2];
    if (/^(counters?|balls?|sweets?|marbles?|times?|of|are|is|in|picks?|taken|without|with|more|others?)$/.test(name)) continue;
    if (!colours.some((c) => c.name === name)) colours.push({ name, count: Number(m[1]) });
  }
  if (colours.length < 2 || colours.length > 3) return null;
  const replace = !/without replac|not replac|doesn't replace|does not replace|isn't replaced|not put back|keeps?/.test(t);
  return { colours, replace };
}

export function solveBag(input: string): BagSolution {
  const read = readBag(input);
  if (!read) throw new ProbabilityError('Describe the bag, like "3 red and 5 blue, two picked without replacement".');
  const { colours, replace } = read;
  const T = colours.reduce((a, c) => a + c.count, 0);
  if (!replace && T < 2) throw new ProbabilityError('There need to be at least 2 things in the bag to pick two without replacement.');
  const first = colours.map((c) => Fraction.of(c.count, T));
  const second = colours.map((_, i) => colours.map((c, j) => (replace ? Fraction.of(c.count, T) : Fraction.of(c.count - (i === j ? 1 : 0), T - 1))));
  const outcomes = colours.flatMap((_, i) => colours.map((__, j) => ({ i, j, p: first[i].mul(second[i][j]) })));
  const steps: Step[] = [];
  const ff = (n: number, d: number) => `\\frac{${n}}{${d}}`;

  steps.push({
    title: 'First pick',
    latex: colours.map((c) => `P(\\text{${c.name}}) = ${ff(c.count, T)}`).join(',\\quad '),
    explanation: `There are $${T}$ things in the bag: ${colours.map((c) => `$${c.count}$ ${c.name}`).join(', ')}.`,
    hint: 'How many of each, out of how many altogether?',
  });
  steps.push({
    title: replace ? 'Second pick (it was put back)' : 'Second pick (it was not put back)',
    latex: replace
      ? '\\text{same as the first pick}'
      : colours.map((c, i) => `\\text{after ${c.name}: } ${colours.map((d, j) => ff(d.count - (i === j ? 1 : 0), T - 1)).join(', ')}`).join('\\quad '),
    explanation: replace
      ? 'The first one goes back in, so nothing changes: the second-pick branches are the same.'
      : `One has been taken out, so there are only $${T - 1}$ left, and one fewer of the colour that was picked.`,
    hint: replace ? 'Was it put back? Then does anything change?' : 'One has gone. How many are left, and how many of each colour?',
    tone: replace ? undefined : 'key',
  });
  steps.push({
    title: 'Multiply along the branches',
    latex: outcomes
      .slice(0, 4)
      .map((o) => `P(\\text{${colours[o.i].name[0].toUpperCase()}${colours[o.j].name[0].toUpperCase()}}) = ${fmt(first[o.i], false)} \\times ${fmt(second[o.i][o.j], false)} = ${fmt(o.p, false)}`)
      .join('\\\\ '),
    explanation: 'To find the probability of one thing **and then** another, multiply along the path. Check: all the outcomes add up to $1$.',
    hint: 'And → multiply along the branches.',
  });

  const questions: BagSolution['questions'] = [];
  colours.forEach((c, i) => questions.push({ label: `both ${c.name}`, p: outcomes.find((o) => o.i === i && o.j === i)!.p, cells: [[i, i]] }));
  const same = outcomes.filter((o) => o.i === o.j);
  questions.push({ label: 'the same colour', p: same.reduce((a, o) => a.add(o.p), Fraction.ZERO), cells: same.map((o) => [o.i, o.j]) });
  const diff = outcomes.filter((o) => o.i !== o.j);
  questions.push({ label: 'different colours', p: diff.reduce((a, o) => a.add(o.p), Fraction.ZERO), cells: diff.map((o) => [o.i, o.j]) });
  const atLeast = outcomes.filter((o) => o.i === 0 || o.j === 0);
  questions.push({ label: `at least one ${colours[0].name}`, p: atLeast.reduce((a, o) => a.add(o.p), Fraction.ZERO), cells: atLeast.map((o) => [o.i, o.j]) });

  steps.push({
    title: 'Add the outcomes you want',
    latex: `P(\\text{same colour}) = ${same.map((o) => fmt(o.p, false)).join(' + ')} = ${fmt(questions.find((q) => q.label === 'the same colour')!.p, false)}`,
    explanation: `"Or" means add. For "at least one ${colours[0].name}", it's quicker to do $1 - P(\\text{no ${colours[0].name}})$.`,
    hint: 'Or → add the outcomes that fit.',
    tone: 'key',
  });
  const answer = questions.map((q) => `P(\\text{${q.label}}) = ${fmt(q.p, false)}`).join(' \\\\ ');
  steps.push({ title: 'Answers', latex: `\\begin{aligned} ${questions.map((q) => `P(\\text{${q.label}}) &= ${fmt(q.p, false)}`).join(' \\\\ ')} \\end{aligned}`, tone: 'result' });
  const start: Line = [{ id: 'bag', tex: `\\text{${colours.map((c) => `${c.count} ${c.name}`).join(', ')}; pick 2 ${replace ? 'with' : 'without'} replacement}` }];
  return { kind: 'bag', start, steps, colours, replace, first, second, outcomes, questions, answer };
}

// ─── Two dice ───────────────────────────────────────────────────────────────

export interface DiceSolution {
  kind: 'dice';
  start: Line;
  steps: Step[];
  sides: number;
  op: 'sum' | 'product' | 'difference';
  grid: number[][];
  hits: boolean[][];
  count: number;
  p: Fraction;
  event: string;
  answer: string;
}

export function readDice(input: string): { sides: number; op: DiceSolution['op']; test: (n: number, a: number, b: number) => boolean; event: string } | null {
  const t = input.toLowerCase();
  if (!/(two|2)\s+(fair\s+)?(six-sided\s+|\d+-sided\s+)?(dice|die)\b/.test(t) && !/\bdice\b.*\b(sum|total|product|double)/.test(t)) return null;
  const sidesM = /(\d+)-sided/.exec(t);
  const sides = sidesM ? Number(sidesM[1]) : 6;
  const op: DiceSolution['op'] = /product|multipl/.test(t) ? 'product' : /difference/.test(t) ? 'difference' : 'sum';
  if (/\bdouble\b/.test(t)) return { sides, op, test: (_n, a, b) => a === b, event: 'a double' };
  const name = op === 'sum' ? 'total' : op;
  const cmp: [RegExp, (n: number, k: number) => boolean, string][] = [
    [/(?:more than|greater than|over|>)\s*(\d+)/, (n, k) => n > k, 'more than'],
    [/(?:less than|under|fewer than|<)\s*(\d+)/, (n, k) => n < k, 'less than'],
    [/(?:at least|≥|>=)\s*(\d+)/, (n, k) => n >= k, 'at least'],
    [/(?:at most|≤|<=)\s*(\d+)/, (n, k) => n <= k, 'at most'],
    [/(?:of|is|=|equals?|equal to|makes?)\s*(\d+)/, (n, k) => n === k, ''],
  ];
  for (const [re, f, words] of cmp) {
    const m = re.exec(t);
    if (m) return { sides, op, test: (n) => f(n, Number(m[1])), event: `a ${name} ${words ? words + ' ' : 'of '}${m[1]}` };
  }
  if (/\bprime\b/.test(t)) return { sides, op, test: (n) => n > 1 && [...Array(n).keys()].slice(2).every((d) => n % d !== 0), event: `a prime ${name}` };
  if (/\beven\b/.test(t)) return { sides, op, test: (n) => n % 2 === 0, event: `an even ${name}` };
  if (/\bodd\b/.test(t)) return { sides, op, test: (n) => n % 2 === 1, event: `an odd ${name}` };
  return { sides, op, test: (n) => n === (op === 'sum' ? sides + 1 : sides), event: `a ${name} of ${op === 'sum' ? sides + 1 : sides}` };
}

export function solveDice(input: string): DiceSolution {
  const read = readDice(input);
  if (!read) throw new ProbabilityError('Try "two dice, total of 7".');
  const { sides, op, test, event } = read;
  if (sides < 2 || sides > 12) throw new ProbabilityError('Use dice with 2 to 12 sides.');
  const f = (a: number, b: number) => (op === 'sum' ? a + b : op === 'product' ? a * b : Math.abs(a - b));
  const grid = [...Array(sides)].map((_, i) => [...Array(sides)].map((__, j) => f(i + 1, j + 1)));
  const hits = grid.map((row, i) => row.map((n, j) => test(n, i + 1, j + 1)));
  const count = hits.flat().filter(Boolean).length;
  const total = sides * sides;
  const p = Fraction.of(count, total);
  const steps: Step[] = [
    {
      title: 'Draw a sample space',
      latex: `${sides} \\times ${sides} = ${total} \\text{ outcomes}`,
      explanation: `Each die has ${sides} sides, so there are $${sides} \\times ${sides} = ${total}$ equally likely outcomes. Fill in the ${op} for each pair.`,
      hint: 'Make a grid: one die along the top, the other down the side.',
    },
    {
      title: `Find the outcomes with ${event}`,
      latex: `${count} \\text{ outcomes}`,
      explanation: `Count the highlighted squares: there are $${count}$.`,
      hint: `Look through the grid for ${event}.`,
      tone: 'key',
    },
    {
      title: 'Write it as a fraction',
      latex: `P = \\frac{${count}}{${total}}${p.d !== BigInt(total) && count ? ` = ${p.toLatex()}` : ''}`,
      explanation: `Probability = number of outcomes that work ÷ total number of outcomes.${p.d !== BigInt(total) && count ? ' Then simplify.' : ''}`,
      hint: 'Outcomes that work ÷ all outcomes.',
    },
    { title: 'Answer', latex: `P(\\text{${event}}) = ${p.toLatex()}`, tone: 'result' },
  ];
  const start: Line = [{ id: 'dice', tex: `\\text{Two ${sides}-sided dice: } P(\\text{${event}})` }];
  return { kind: 'dice', start, steps, sides, op, grid, hits, count, p, event, answer: p.toLatex() };
}

export type ProbabilitySolution = TableSolution | BagSolution | DiceSolution;

export function recogniseProbability(input: string): ProbabilitySolution | null {
  if (readDice(input)) return solveDice(input);
  if (readBag(input)) return solveBag(input);
  if (readTable(input)) return solveTable(input);
  return null;
}

/** Read a probability typed as a fraction, decimal or percentage. */
function readProb(text: string): Fraction | null {
  const t = text.trim().replace(/^.*=\s*/, '').replace(/\s/g, '');
  try {
    if (/%$/.test(t)) return Fraction.parse(t.slice(0, -1)).div(100);
    return Fraction.parse(t);
  } catch {
    return null;
  }
}

export function checkProbability(input: string, target: Fraction, what: string): CheckResult {
  const v = readProb(input);
  if (!v) return { status: 'invalid', message: 'Type a fraction, decimal or percentage, like 3/28.' };
  if (v.eq(target)) return { status: 'correct', message: `Correct! ${what} = ${target.toString()}.` };
  if (v.gt(1) || v.isNegative()) return { status: 'incorrect', message: 'A probability is always between 0 and 1.' };
  if (Math.abs(v.toNumber() - target.toNumber()) < 0.0051) return { status: 'partial', message: 'Close. Give it exactly, as a fraction.' };
  return { status: 'incorrect', message: 'Not quite. Check which outcomes you counted.' };
}
