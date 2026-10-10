import { Fraction } from '@/core/math/fraction';
import type { CheckResult, Line, Step } from '@/core/steps/types';

export class AveragesError extends Error {
  name = 'AveragesError';
}

export type Measure = 'mean' | 'median' | 'mode' | 'range';
const ALL: Measure[] = ['mean', 'median', 'mode', 'range'];

export interface AveragesSolution {
  kind: 'averages' | 'missing';
  values: Fraction[];
  /** Positions after sorting: sorted[i] is values[order[i]]. */
  order: number[];
  measures: Measure[];
  results: Partial<Record<Measure, Fraction[]>>;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  /** For the dot plot: which marker appears on which step. */
  showAt: Partial<Record<Measure | 'sorted', number>>;
  /** Missing-value questions: the target mean, and the value found. */
  missing?: { target: Fraction; count: number; found: Fraction };
}

const n = (f: Fraction) => f.toLatex({ decimals: true });
/** Means often don't come out exactly: show the fraction's decimal to 2 dp too. */
const nice = (f: Fraction) => (f.isTerminating() ? n(f) : `${n(f)} \\approx ${f.toNumber().toFixed(2)}`);

// ─── Reading ────────────────────────────────────────────────────────────────

const NUM = String.raw`-?\d+(?:\.\d+)?`;

export interface AveragesRequest {
  values: (Fraction | null)[];
  measures: Measure[];
  target?: Fraction;
}

export function readAverages(input: string): AveragesRequest | null {
  const t = input.toLowerCase().replace(/[−–]/g, '-');
  const asked = ALL.filter((m) => new RegExp(`\\b${m}s?\\b`).test(t));
  const any = /\baverages?\b/.test(t);
  if (!asked.length && !any) return null;
  // Tables (x: … f: …) and grouped data belong to frequency tables
  if (/\bf\s*:|frequency|[<≤≥>]|\bclass/.test(t)) return null;
  const measures = asked.length && !(any && asked.length === 0) ? asked : ALL;

  // "The mean of 6, 7, 9, 10 and x is 8": one unknown and a target mean
  const missing = /\bmean\b[^=]*?\b(?:is|=|equals)\s*(-?\d+(?:\.\d+)?)\s*\.?\s*$/.exec(t) ?? /\bmean\s+(?:is|=|of)\s*(-?\d+(?:\.\d+)?)\b/.exec(t);
  const body = t.replace(/\b(?:find|work out|calculate|the|of|and|what is|what's|is|=|for|numbers?|these|data|set|values?|average|averages|mean|median|mode|range|s)\b/g, ' ');
  const tokens = [...body.matchAll(new RegExp(`(${NUM})|\\b([a-z?])\\b|\\?`, 'g'))].map((m) => m[1] ?? '?');
  let values: (Fraction | null)[] = tokens.map((tok) => (tok === '?' || /^[a-z]$/.test(tok) ? null : Fraction.parse(tok)));
  let target: Fraction | undefined;
  if (missing && values.includes(null)) {
    target = Fraction.parse(missing[1]);
    // The target itself was read as part of the list: drop its last occurrence
    const at = values.map((v) => v && n(v)).lastIndexOf(n(target));
    if (at >= 0) values = values.filter((_, i) => i !== at);
  } else if (values.includes(null)) {
    values = values.filter((v) => v !== null);
  }
  const known = values.filter((v) => v !== null).length;
  if (known < (target ? 1 : 2)) {
    if (/\d/.test(t)) throw new AveragesError('Give at least two numbers, like "mean of 4, 7, 9, 12".');
    return null;
  }
  if (values.filter((v) => v === null).length > 1) throw new AveragesError('Only one missing value can be found, like "the mean of 6, 7, 9 and x is 8".');
  return { values, measures: target ? ['mean'] : measures, target };
}

// ─── Solving ────────────────────────────────────────────────────────────────

export function solveAverages(input: string): AveragesSolution {
  const req = readAverages(input);
  if (!req) throw new AveragesError('Try "mean, median, mode and range of 4, 7, 7, 9, 12".');
  if (req.target) return solveMissing(req.values, req.target);
  const values = req.values as Fraction[];
  const order = values.map((_, i) => i).sort((a, b) => values[a].cmp(values[b]) || a - b);
  const sorted = order.map((i) => values[i]);
  const count = values.length;
  const steps: Step[] = [];
  const showAt: AveragesSolution['showAt'] = {};
  const results: AveragesSolution['results'] = {};
  const listTex = (vs: Fraction[]) => vs.map(n).join(',\\; ');
  // Each number is its own token, so putting them in order slides them into place
  const start: Line = values.map((v, i) => ({ id: `v${i}`, tex: `${n(v)}${i < count - 1 ? ',' : ''}` }));
  const sortedLine = (tone?: (pos: number) => 'focus' | 'new' | 'cancel' | undefined): Line =>
    order.map((i, pos) => ({ id: `v${i}`, tex: `${n(values[i])}${pos < count - 1 ? ',' : ''}`, tone: tone?.(pos) }));
  const needsOrder = req.measures.some((m) => m !== 'mean');
  const isSorted = order.every((i, pos) => i === pos);

  if (needsOrder) {
    steps.push({
      title: isSorted ? 'They are already in order' : 'Put the numbers in order',
      frames: [sortedLine()],
      latex: listTex(sorted),
      explanation: `From smallest to largest. That makes the median, mode and range easy to spot. There are $${count}$ numbers.`,
      hint: 'Smallest first.',
      tone: 'key',
    });
    showAt.sorted = steps.length - 1;
  }

  for (const m of req.measures) {
    if (m === 'mean') {
      const sum = values.reduce((a, b) => a.add(b), Fraction.ZERO);
      const mean = sum.div(count);
      results.mean = [mean];
      steps.push({
        title: 'Mean: add them up',
        latex: `${values.map(n).join(' + ').replace(/\+ -/g, '- ')} = ${n(sum)}`,
        explanation: 'The mean shares the total out equally. First find the total.',
        hint: 'Add all the numbers.',
      });
      steps.push({
        title: `Mean: share the total between the ${count} numbers`,
        latex: `\\text{mean} = \\frac{${n(sum)}}{${count}} = ${nice(mean)}`,
        explanation: `Divide the total by how many numbers there are. If they were all the same, each would be $${n(mean)}$: it's the balance point of the data.`,
        hint: 'Divide by how many there are.',
        tone: 'key',
      });
      showAt.mean = steps.length - 1;
    }
    if (m === 'median') {
      const mid = (count + 1) / 2;
      const middle = count % 2 ? [sorted[mid - 1]] : [sorted[count / 2 - 1], sorted[count / 2]];
      const median = middle.length === 1 ? middle[0] : middle[0].add(middle[1]).div(2);
      results.median = [median];
      const inMiddle = (pos: number) => (count % 2 ? pos === mid - 1 : pos === count / 2 - 1 || pos === count / 2);
      steps.push({
        title: count % 2 ? `Median: the middle number is the ${ordinal(mid)}` : `Median: halfway between the two middle numbers`,
        frames: [sortedLine((pos) => (inMiddle(pos) ? 'new' : 'cancel'))],
        latex: count % 2 ? `\\text{median} = ${n(median)}` : `\\text{median} = \\frac{${n(middle[0])} + ${n(middle[1])}}{2} = ${n(median)}`,
        explanation:
          count % 2
            ? `Cross off one from each end until one is left. With $${count}$ numbers, that's the $\\frac{${count} + 1}{2} = ${mid}$${ordinalSuffix(mid)} one.`
            : `With $${count}$ numbers (an even amount) there are two in the middle, the ${ordinal(count / 2)} and ${ordinal(count / 2 + 1)}. The median is halfway between them.`,
        hint: 'Cross off from both ends.',
        tone: 'key',
      });
      showAt.median = steps.length - 1;
    }
    if (m === 'mode') {
      const counts = new Map<string, { v: Fraction; k: number }>();
      for (const v of sorted) counts.set(n(v), { v, k: (counts.get(n(v))?.k ?? 0) + 1 });
      const most = Math.max(...[...counts.values()].map((c) => c.k));
      const modes = most > 1 ? [...counts.values()].filter((c) => c.k === most).map((c) => c.v) : [];
      results.mode = modes;
      steps.push({
        title: modes.length === 0 ? 'Mode: there isn’t one' : modes.length === 1 ? `Mode: ${n(modes[0])} appears most` : 'Mode: more than one',
        frames: [sortedLine((pos) => (modes.some((x) => x.eq(sorted[pos])) ? 'new' : undefined))],
        latex: modes.length ? `\\text{mode} = ${modes.map(n).join(' \\text{ and } ')}` : '\\text{no mode}',
        explanation:
          modes.length === 0
            ? 'Every number appears just once, so there is no mode.'
            : `The mode is the most common value. ${modes.map((x) => `$${n(x)}$`).join(' and ')} appear${modes.length === 1 ? 's' : ''} $${most}$ times${modes.length > 1 ? ' each, so there are two modes (bimodal)' : ''}.`,
        hint: 'Which number appears most often?',
        tone: 'key',
      });
      showAt.mode = steps.length - 1;
    }
    if (m === 'range') {
      const range = sorted[count - 1].sub(sorted[0]);
      results.range = [range];
      steps.push({
        title: 'Range: largest take away smallest',
        frames: [sortedLine((pos) => (pos === 0 || pos === count - 1 ? 'focus' : undefined))],
        latex: `\\text{range} = ${n(sorted[count - 1])} - ${sorted[0].isNegative() ? `(${n(sorted[0])})` : n(sorted[0])} = ${n(range)}`,
        explanation: 'The range shows how spread out the numbers are. (It is not an average, but it often comes with them.)',
        hint: 'Biggest minus smallest.',
        tone: 'key',
      });
      showAt.range = steps.length - 1;
    }
  }

  const parts = req.measures.map((m) => `\\text{${m}} = ${m === 'mode' && !results.mode!.length ? '\\text{none}' : results[m]!.map((v) => (m === 'mean' ? nice(v) : n(v))).join(' \\text{ and } ')}`);
  const answer = parts.join(',\\quad ');
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  const question = `\\text{${list(req.measures)} of } ${listTex(values)}`;
  return { kind: 'averages', values, order, measures: req.measures, results, question, start, steps, answer, showAt };
}

function solveMissing(raw: (Fraction | null)[], target: Fraction): AveragesSolution {
  const known = raw.filter((v): v is Fraction => v !== null);
  const count = raw.length;
  const total = target.mul(count);
  const sum = known.reduce((a, b) => a.add(b), Fraction.ZERO);
  const found = total.sub(sum);
  const values = raw.map((v) => v ?? found);
  const order = values.map((_, i) => i).sort((a, b) => values[a].cmp(values[b]) || a - b);
  const start: Line = raw.map((v, i) => ({ id: `v${i}`, tex: `${v ? n(v) : 'x'}${i < count - 1 ? ',' : ''}` }));
  const steps: Step[] = [
    {
      title: 'Work out what the total must be',
      latex: `\\text{total} = ${n(target)} \\times ${count} = ${n(total)}`,
      explanation: `A mean of $${n(target)}$ across $${count}$ numbers means they add up to $${n(target)} \\times ${count}$.`,
      hint: 'Mean × how many = total.',
      tone: 'key',
    },
    {
      title: 'Add up the numbers you know',
      latex: `${known.map(n).join(' + ')} = ${n(sum)}`,
      explanation: 'These are the ones given.',
      hint: 'Add the known numbers.',
    },
    {
      title: 'The missing number makes up the difference',
      frames: [raw.map((v, i) => ({ id: `v${i}`, tex: `${n(values[i])}${i < count - 1 ? ',' : ''}`, tone: v ? undefined : ('new' as const) }))],
      latex: `x = ${n(total)} - ${n(sum)} = ${n(found)}`,
      explanation: `It has to bring the total up to $${n(total)}$.`,
      hint: 'Total take away what you have.',
    },
  ];
  const answer = `x = ${n(found)}`;
  steps.push({ title: 'Answer', latex: answer, explanation: `Check: the mean of all ${count} is $\\frac{${n(total)}}{${count}} = ${n(target)}$.`, tone: 'result' });
  return {
    kind: 'missing',
    values,
    order,
    measures: ['mean'],
    results: { mean: [target] },
    question: `\\text{mean of } ${raw.map((v) => (v ? n(v) : 'x')).join(',\\; ')} \\text{ is } ${n(target)}`,
    start,
    steps,
    answer,
    showAt: { mean: 2 },
    missing: { target, count, found },
  };
}

const ordinalSuffix = (k: number) => (k % 100 >= 11 && k % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] ?? 'th');
const ordinal = (k: number) => `${k}${ordinalSuffix(k)}`;
const list = (ms: Measure[]) => {
  const cap = ms.map((m, i) => (i === 0 ? m[0].toUpperCase() + m.slice(1) : m));
  return cap.length > 1 ? `${cap.slice(0, -1).join(', ')} and ${cap.at(-1)}` : cap[0];
};

// ─── Checking ───────────────────────────────────────────────────────────────

export function checkAverages(input: string, sol: AveragesSolution): CheckResult {
  const t = input.toLowerCase().replace(/[−–]/g, '-');
  const read = (s: string) => {
    const frac = /^(-?\d+)\s*\/\s*(\d+)$/.exec(s.trim());
    return frac ? Fraction.of(BigInt(frac[1]), BigInt(frac[2])) : Fraction.parse(s);
  };
  const close = (a: Fraction, b: Fraction) => a.eq(b) || Math.abs(a.toNumber() - b.toNumber()) < 0.0051;
  if (sol.kind === 'missing') {
    const m = new RegExp(`(${NUM}(?:\\s*/\\s*\\d+)?)`).exec(t);
    if (!m) return { status: 'invalid', message: 'Type the missing number.' };
    return close(read(m[1]), sol.missing!.found) ? { status: 'correct', message: 'Correct!' } : { status: 'incorrect', message: 'Not quite. Mean × how many gives the total first.' };
  }
  // Labelled answers ("mean 7, median 6") or, with one measure, just a number
  const got: Partial<Record<Measure, string>> = {};
  for (const m of ALL) {
    const r = new RegExp(`\\b${m}\\b\\s*(?:=|:|is)?\\s*(none|no mode|${NUM}(?:\\s*/\\s*\\d+)?(?:\\s*(?:and|,)\\s*${NUM})*)`).exec(t);
    if (r) got[m] = r[1];
  }
  if (!Object.keys(got).length) {
    const nums = [...t.matchAll(new RegExp(`${NUM}(?:\\s*/\\s*\\d+)?`, 'g'))].map((x) => x[0]);
    if (sol.measures.length === 1 && (nums.length || /none|no mode/.test(t))) got[sol.measures[0]] = sol.measures[0] === 'mode' ? nums.join(',') || 'none' : nums[0];
    else if (nums.length === sol.measures.length) sol.measures.forEach((m, i) => (got[m] = nums[i]));
    else return { status: 'invalid', message: sol.measures.length === 1 ? 'Type a number.' : `Label each one, like "mean 7, median 6, mode 5, range 8".` };
  }
  const right: Measure[] = [];
  const wrong: Measure[] = [];
  for (const m of sol.measures) {
    const g = got[m];
    if (g === undefined) continue;
    const want = sol.results[m]!;
    let ok: boolean;
    if (m === 'mode') {
      const vals = /none|no mode/.test(g) ? [] : [...g.matchAll(new RegExp(NUM, 'g'))].map((x) => Fraction.parse(x[0]));
      ok = vals.length === want.length && want.every((w) => vals.some((v) => v.eq(w)));
    } else ok = close(read(g.split(/\s*(?:and|,)\s*/)[0]), want[0]);
    (ok ? right : wrong).push(m);
  }
  const missing = sol.measures.filter((m) => got[m] === undefined);
  if (!wrong.length && !missing.length) return { status: 'correct', message: 'Correct!' };
  if (!right.length) return { status: 'incorrect', message: `Not quite. Check the ${wrong.join(' and ')}.` };
  return { status: 'partial', message: `${list(right)} ${right.length === 1 ? 'is' : 'are'} right.${wrong.length ? ` Check the ${wrong.join(' and ')}.` : ''}${missing.length ? ` Still to do: ${missing.join(', ')}.` : ''}` };
}
