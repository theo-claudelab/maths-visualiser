import { Fraction } from '@/core/math/fraction';
import type { CheckResult, Step } from '@/core/steps/types';

export type UngroupedRow = { x: string; f: string };
export type GroupedRow = { lo: string; hi: string; f: string };
export type FreqData = { kind: 'ungrouped'; rows: UngroupedRow[] } | { kind: 'grouped'; rows: GroupedRow[] };

export class FrequencyError extends Error {
  name = 'FrequencyError';
}

const NUM = String.raw`-?\d+(?:\.\d+)?`;
const numList = (s: string) =>
  s
    .split(/[,\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);
const isNum = (s: string) => new RegExp(`^${NUM}$`).test(s);

export const EXAMPLE_UNGROUPED: FreqData = {
  kind: 'ungrouped',
  rows: [
    { x: '0', f: '3' },
    { x: '1', f: '7' },
    { x: '2', f: '5' },
    { x: '3', f: '4' },
    { x: '4', f: '1' },
  ],
};
export const EXAMPLE_GROUPED: FreqData = {
  kind: 'grouped',
  rows: [
    { lo: '0', hi: '10', f: '4' },
    { lo: '10', hi: '20', f: '9' },
    { lo: '20', hi: '30', f: '12' },
    { lo: '30', hi: '50', f: '5' },
  ],
};

/** Recognise a frequency table typed in the box, or return null. */
export function readFrequency(input: string): FreqData | null {
  const t = input.trim().replace(/[−–]/g, '-').replace(/≤/g, '<=');
  if (/^(grouped\s+)?freq(uency)?\s+table(s)?(\s+grouped)?\s*$/i.test(t)) return /grouped/i.test(t) ? EXAMPLE_GROUPED : EXAMPLE_UNGROUPED;

  // x: 1, 2, 3  f: 5, 8, 4
  const cols = /^(?:x|values?|data values?)\s*[:=]?\s*([\d.,\s-]+?)\s*(?:f|freq|frequency|frequencies)\s*[:=]?\s*([\d,\s]+)$/i.exec(t);
  if (cols) {
    const xs = numList(cols[1]);
    const fs = numList(cols[2]);
    if (xs.length !== fs.length) throw new FrequencyError(`There are ${xs.length} values but ${fs.length} frequencies.`);
    return { kind: 'ungrouped', rows: xs.map((x, i) => ({ x, f: fs[i] })) };
  }

  const parts = t.split(/[,;\n]/).map((p) => p.trim()).filter(Boolean);
  // 0 < x <= 10: 4   or   0-10: 4
  const grouped = parts.map((p) => {
    const a = new RegExp(`^(${NUM})\\s*<=?\\s*[a-z]?\\s*<=?\\s*(${NUM})\\s*[:→=]\\s*(\\d+)$`, 'i').exec(p);
    const b = new RegExp(`^(${NUM})\\s*-\\s*(${NUM})\\s*[:→=]\\s*(\\d+)$`).exec(p);
    const m = a ?? b;
    return m ? { lo: m[1], hi: m[2], f: m[3] } : null;
  });
  if (parts.length >= 2 && grouped.every(Boolean)) return { kind: 'grouped', rows: grouped as GroupedRow[] };

  // 1: 5, 2: 8
  const pairs = parts.map((p) => new RegExp(`^(${NUM})\\s*[:→]\\s*(\\d+)$`).exec(p));
  if (parts.length >= 2 && pairs.every(Boolean)) return { kind: 'ungrouped', rows: pairs.map((m) => ({ x: m![1], f: m![2] })) };

  // A raw list: "data: 3, 5, 2, 5, 7" or just 5+ numbers
  const raw = /^(?:data|numbers|list)\s*:?\s*(.+)$/i.exec(t)?.[1] ?? t;
  const items = numList(raw);
  if ((raw !== t || items.length >= 5) && items.length >= 2 && items.every(isNum) && /^[\d.,\s-]+$/.test(raw)) {
    const counts = new Map<string, number>();
    for (const v of items) counts.set(Fraction.parse(v).toString(), (counts.get(Fraction.parse(v).toString()) ?? 0) + 1);
    const keys = [...counts.keys()].sort((a, b) => Fraction.parse(a).cmp(Fraction.parse(b)));
    return { kind: 'ungrouped', rows: keys.map((k) => ({ x: Fraction.parse(k).toDecimalString(), f: String(counts.get(k)) })) };
  }
  return null;
}

// ─── Solving ────────────────────────────────────────────────────────────────

export type Column = 'fx' | 'cf' | 'mid' | 'fmid' | 'fd' | 'totals';

export interface StepView {
  columns: Column[];
  rows: number[];
  col?: Column | 'f' | 'x';
}

interface Base {
  steps: Step[];
  views: StepView[];
  n: number;
  answers: { label: string; value: string; check: (s: string) => CheckResult }[];
}

export interface UngroupedSolution extends Base {
  kind: 'ungrouped';
  rows: { x: Fraction; f: number; fx: Fraction; cf: number }[];
  sumFx: Fraction;
  mean: Fraction;
  modes: Fraction[];
  median: Fraction;
  range: Fraction;
}

export interface GroupedSolution extends Base {
  kind: 'grouped';
  rows: { lo: Fraction; hi: Fraction; f: number; mid: Fraction; fmid: Fraction; cf: number; width: Fraction; fd: Fraction }[];
  sumFmid: Fraction;
  mean: Fraction;
  modal: number[];
  medianClass: number;
  equalWidths: boolean;
}

export type FreqSolution = UngroupedSolution | GroupedSolution;

const show = (f: Fraction, dp = 2) => (f.isTerminating() && (f.toDecimalString().split('.')[1]?.length ?? 0) <= dp ? f.toDecimalString() : f.toNumber().toFixed(dp));
const showTex = (f: Fraction) => (f.isTerminating() ? f.toDecimalString() : `${f.toNumber().toFixed(2)}\\ldots`);

function numberCheck(target: Fraction, what: string) {
  return (s: string): CheckResult => {
    const t = s.trim().replace(/^.*=\s*/, '');
    const v = Number(t);
    if (!t || !Number.isFinite(v)) return { status: 'invalid', message: 'Type a number.' };
    if (target.isTerminating() ? Math.abs(v - target.toNumber()) < 1e-9 : Math.abs(v - target.toNumber()) < 0.006) return { status: 'correct', message: `Correct! The ${what} is ${show(target)}.` };
    if (Math.abs(v - target.toNumber()) < 0.06) return { status: 'partial', message: 'Close. Check your rounding.' };
    return { status: 'incorrect', message: `Not quite. Use the steps to see how to find the ${what}.` };
  };
}

function classCheck(lo: Fraction, hi: Fraction, what: string) {
  return (s: string): CheckResult => {
    // A minus straight after a digit is a dash ("20-30"), not a negative sign
    const nums = s.match(/(?<![\d.])-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    if (nums.length < 2) return { status: 'invalid', message: 'Type the class, like 10 < x ≤ 20.' };
    return nums[0] === lo.toNumber() && nums[nums.length - 1] === hi.toNumber()
      ? { status: 'correct', message: `Correct! The ${what} is ${show(lo)} < x ≤ ${show(hi)}.` }
      : { status: 'incorrect', message: `Not that class. Look at the steps for the ${what}.` };
  };
}

export function solveFrequency(data: FreqData): FreqSolution {
  return data.kind === 'ungrouped' ? solveUngrouped(data.rows) : solveGrouped(data.rows);
}

function parseF(f: string): number {
  if (!/^\d+$/.test(f.trim())) throw new FrequencyError(`"${f}" isn't a whole-number frequency.`);
  return Number(f);
}

function solveUngrouped(input: UngroupedRow[]): UngroupedSolution {
  const clean = input.filter((r) => r.x.trim() || r.f.trim());
  if (clean.length < 2) throw new FrequencyError('Add at least two rows.');
  let cf = 0;
  const rows = clean.map((r) => {
    if (!isNum(r.x.trim())) throw new FrequencyError(`"${r.x}" isn't a number.`);
    const x = Fraction.parse(r.x);
    const f = parseF(r.f);
    cf += f;
    return { x, f, fx: x.mul(f), cf };
  });
  const n = cf;
  if (n === 0) throw new FrequencyError('All the frequencies are 0.');
  const sumFx = rows.reduce((a, r) => a.add(r.fx), Fraction.ZERO);
  const mean = sumFx.div(n);
  const maxF = Math.max(...rows.map((r) => r.f));
  const modes = rows.filter((r) => r.f === maxF).map((r) => r.x);
  const used = rows.filter((r) => r.f > 0);
  const range = used.reduce((m, r) => (r.x.gt(m) ? r.x : m), used[0].x).sub(used.reduce((m, r) => (r.x.lt(m) ? r.x : m), used[0].x));
  const sorted = [...rows].sort((a, b) => a.x.cmp(b.x));
  const valueAt = (pos: number) => {
    let c = 0;
    for (const r of sorted) {
      c += r.f;
      if (c >= pos) return r.x;
    }
    return sorted[sorted.length - 1].x;
  };
  const median = n % 2 ? valueAt((n + 1) / 2) : valueAt(n / 2).add(valueAt(n / 2 + 1)).div(2);
  const medianRow = rows.findIndex((r) => r.cf >= (n + 1) / 2);
  const all = rows.map((_, i) => i);

  const steps: Step[] = [];
  const views: StepView[] = [];
  const add = (s: Step, v: StepView) => (steps.push(s), views.push(v));
  add(
    {
      title: 'Add an $fx$ column',
      latex: rows.slice(0, 3).map((r) => `${show(r.x)} \\times ${r.f} = ${show(r.fx)}`).join(',\\quad ') + (rows.length > 3 ? ',\\ \\ldots' : ''),
      explanation: 'Multiply each value by how many times it appears. This gives the total of each row.',
      hint: 'What do you get if you multiply each value by its frequency?',
    },
    { columns: ['fx'], rows: all, col: 'fx' },
  );
  add(
    {
      title: 'Add up the columns',
      latex: `\\sum f = ${n}, \\quad \\sum fx = ${show(sumFx)}`,
      explanation: `There are $${n}$ values altogether, and they add up to $${show(sumFx)}$.`,
      hint: 'Find the total of the frequency column and the fx column.',
    },
    { columns: ['fx', 'totals'], rows: [] },
  );
  add(
    {
      title: 'Mean',
      latex: `\\text{mean} = \\frac{\\sum fx}{\\sum f} = \\frac{${show(sumFx)}}{${n}} = ${showTex(mean)}`,
      explanation: mean.isTerminating() ? 'Total of all the values ÷ how many values there are.' : `Total ÷ how many. That's $${show(mean)}$ to 2 decimal places.`,
      hint: 'Mean = total ÷ number of values.',
      tone: 'key',
    },
    { columns: ['fx', 'totals'], rows: [], col: 'totals' },
  );
  add(
    {
      title: modes.length > 1 ? 'Modes' : 'Mode',
      latex: `\\text{mode} = ${modes.map((m) => show(m)).join(' \\text{ and } ')}`,
      explanation: `The value with the highest frequency (${maxF}). It's the value, **not** the frequency.`,
      hint: 'Which value appears most often?',
    },
    { columns: ['fx', 'totals'], rows: rows.map((r, i) => (r.f === maxF ? i : -1)).filter((i) => i >= 0), col: 'f' },
  );
  add(
    {
      title: 'Median',
      latex: n % 2
        ? `\\frac{${n} + 1}{2} = ${(n + 1) / 2}\\text{th value} = ${show(median)}`
        : `\\frac{${n} + 1}{2} = ${(n + 1) / 2} \\Rightarrow \\text{halfway between the } ${n / 2}\\text{th and } ${n / 2 + 1}\\text{th} = ${show(median)}`,
      explanation: `Running totals (cumulative frequency) show where the ${n % 2 ? `${(n + 1) / 2}th value` : `${n / 2}th and ${n / 2 + 1}th values`} falls.${n % 2 ? '' : ' Halfway between them.'}`,
      hint: 'Find the middle position, (n + 1) ÷ 2, then count down the table.',
    },
    { columns: ['fx', 'totals', 'cf'], rows: medianRow >= 0 ? [medianRow] : [], col: 'cf' },
  );
  add(
    {
      title: 'Range',
      latex: `\\text{range} = ${show(range)}`,
      explanation: 'Biggest value − smallest value (only values that actually appear).',
      hint: 'Largest value minus smallest value.',
    },
    { columns: ['fx', 'totals', 'cf'], rows: [0, rows.length - 1], col: 'x' },
  );
  add(
    {
      title: 'Answers',
      latex: `\\begin{aligned} \\text{mean} &= ${showTex(mean)} & \\text{median} &= ${show(median)} \\\\ \\text{mode} &= ${modes.map((m) => show(m)).join(', ')} & \\text{range} &= ${show(range)} \\end{aligned}`,
      tone: 'result',
    },
    { columns: ['fx', 'totals', 'cf'], rows: [] },
  );
  return {
    kind: 'ungrouped',
    rows,
    n,
    sumFx,
    mean,
    modes,
    median,
    range,
    steps,
    views,
    answers: [
      { label: 'Mean', value: show(mean), check: numberCheck(mean, 'mean') },
      { label: 'Median', value: show(median), check: numberCheck(median, 'median') },
      {
        label: 'Mode',
        value: modes.map((m) => show(m)).join(', '),
        check: (s) => (modes.some((m) => Math.abs(Number(s.trim()) - m.toNumber()) < 1e-9) ? { status: 'correct', message: 'Correct!' } : rows.some((r) => r.f === Number(s.trim())) ? { status: 'incorrect', message: "That's a frequency. The mode is the **value** with the highest frequency." } : { status: 'incorrect', message: 'Not quite.' }),
      },
      { label: 'Range', value: show(range), check: numberCheck(range, 'range') },
    ],
  };
}

function solveGrouped(input: GroupedRow[]): GroupedSolution {
  const clean = input.filter((r) => r.lo.trim() || r.hi.trim() || r.f.trim());
  if (clean.length < 2) throw new FrequencyError('Add at least two classes.');
  let cf = 0;
  const rows = clean.map((r) => {
    if (!isNum(r.lo.trim()) || !isNum(r.hi.trim())) throw new FrequencyError('Each class needs a lower and upper number.');
    const lo = Fraction.parse(r.lo);
    const hi = Fraction.parse(r.hi);
    if (!hi.gt(lo)) throw new FrequencyError(`In ${r.lo} < x ≤ ${r.hi}, the upper bound must be bigger.`);
    const f = parseF(r.f);
    cf += f;
    const mid = lo.add(hi).div(2);
    const width = hi.sub(lo);
    return { lo, hi, f, mid, fmid: mid.mul(f), cf, width, fd: Fraction.of(f).div(width) };
  });
  const n = cf;
  if (n === 0) throw new FrequencyError('All the frequencies are 0.');
  const sumFmid = rows.reduce((a, r) => a.add(r.fmid), Fraction.ZERO);
  const mean = sumFmid.div(n);
  const equalWidths = rows.every((r) => r.width.eq(rows[0].width));
  const maxF = Math.max(...rows.map((r) => r.f));
  const modal = rows.map((r, i) => (r.f === maxF ? i : -1)).filter((i) => i >= 0);
  const half = n / 2;
  const medianClass = rows.findIndex((r) => r.cf >= half);
  const cls = (i: number) => `${show(rows[i].lo)} < x \\le ${show(rows[i].hi)}`;
  const all = rows.map((_, i) => i);
  const steps: Step[] = [];
  const views: StepView[] = [];
  const add = (s: Step, v: StepView) => (steps.push(s), views.push(v));

  add(
    {
      title: 'Find the midpoint of each class',
      latex: rows.slice(0, 3).map((r) => `\\frac{${show(r.lo)} + ${show(r.hi)}}{2} = ${show(r.mid)}`).join(',\\quad ') + (rows.length > 3 ? ',\\ \\ldots' : ''),
      explanation: "You don't know the exact values in each group, so use the middle of the group as a best guess.",
      hint: 'Add the two ends of each class and halve it.',
    },
    { columns: ['mid'], rows: all, col: 'mid' },
  );
  add(
    {
      title: 'Multiply: frequency × midpoint',
      latex: rows.slice(0, 3).map((r) => `${r.f} \\times ${show(r.mid)} = ${show(r.fmid)}`).join(',\\quad ') + (rows.length > 3 ? ',\\ \\ldots' : ''),
      explanation: 'This estimates the total of the values in each class.',
      hint: 'Multiply each midpoint by its frequency.',
    },
    { columns: ['mid', 'fmid'], rows: all, col: 'fmid' },
  );
  add(
    {
      title: 'Estimate the mean',
      latex: `\\frac{\\sum f \\times \\text{mid}}{\\sum f} = \\frac{${show(sumFmid)}}{${n}} = ${showTex(mean)}`,
      explanation: "It's an **estimate**, because the midpoints are guesses for the real values.",
      hint: 'Total of the f × midpoint column ÷ total frequency.',
      tone: 'key',
    },
    { columns: ['mid', 'fmid', 'totals'], rows: [], col: 'totals' },
  );
  add(
    {
      title: 'Modal class',
      latex: modal.map(cls).join(' \\text{ and } '),
      explanation: `The class with the highest frequency (${maxF}).${equalWidths ? '' : ' (The classes are different widths, so the histogram uses frequency density: the tallest bar might be a different class.)'}`,
      hint: 'Which class has the highest frequency?',
    },
    { columns: ['mid', 'fmid', 'totals'], rows: modal, col: 'f' },
  );
  add(
    {
      title: 'Class containing the median',
      latex: `\\frac{${n}}{2} = ${half}\\text{th value} \\Rightarrow ${cls(medianClass)}`,
      explanation: `Keep a running total (cumulative frequency) until you pass the ${half}th value.`,
      hint: 'Find the middle position, then use running totals.',
    },
    { columns: ['mid', 'fmid', 'totals', 'cf'], rows: [medianClass], col: 'cf' },
  );
  add(
    {
      title: equalWidths ? 'Frequency density (for a histogram)' : 'Frequency density for the histogram',
      latex: rows.slice(0, 3).map((r) => `\\frac{${r.f}}{${show(r.width)}} = ${showTex(r.fd)}`).join(',\\quad ') + (rows.length > 3 ? ',\\ \\ldots' : ''),
      explanation: 'Frequency density = frequency ÷ class width. In a histogram the **area** of each bar is the frequency.',
      hint: 'Divide each frequency by the width of its class.',
    },
    { columns: ['mid', 'fmid', 'totals', 'cf', 'fd'], rows: all, col: 'fd' },
  );
  add(
    {
      title: 'Answers',
      latex: `\\begin{aligned} \\text{estimated mean} &= ${showTex(mean)} \\\\ \\text{modal class} &= ${modal.map(cls).join(', ')} \\\\ \\text{median class} &= ${cls(medianClass)} \\end{aligned}`,
      tone: 'result',
    },
    { columns: ['mid', 'fmid', 'totals', 'cf', 'fd'], rows: [] },
  );
  return {
    kind: 'grouped',
    rows,
    n,
    sumFmid,
    mean,
    modal,
    medianClass,
    equalWidths,
    steps,
    views,
    answers: [
      { label: 'Estimated mean', value: show(mean), check: numberCheck(mean, 'estimated mean') },
      { label: 'Modal class', value: cls(modal[0]), check: classCheck(rows[modal[0]].lo, rows[modal[0]].hi, 'modal class') },
      { label: 'Median class', value: cls(medianClass), check: classCheck(rows[medianClass].lo, rows[medianClass].hi, 'median class') },
    ],
  };
}

export { show as showNumber };
