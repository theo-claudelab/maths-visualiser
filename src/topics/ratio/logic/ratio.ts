import { Fraction, gcd } from '@/core/math/fraction';
import type { CheckResult, Line, Step } from '@/core/steps/types';

export class RatioError extends Error {
  name = 'RatioError';
}

export type RatioKind = 'share' | 'fromPart' | 'difference' | 'simplify' | 'oneToN' | 'fraction' | 'proportion' | 'inverse';

export interface RatioSolution {
  kind: RatioKind;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  /** Who or what each part belongs to. */
  names: string[];
  /** The ratio numbers. */
  parts: Fraction[];
  /** The value of one part, once known, and the step it's found on. */
  unit?: { value: Fraction; step: number };
  /** Each share (when worked out) and the step they appear. */
  shares?: { values: Fraction[]; step: number };
  /** £, $ or a unit like g or ml, for showing amounts. */
  money: string;
  suffix: string;
  /** For proportion: a ratio table, filled in step by step. */
  table?: { labels: [string, string]; cols: { a: Fraction; b: Fraction | null; step: number }[] };
  /** What to check against: the answers in order. */
  values: Fraction[];
  /** The answer is a ratio (like 2:3), not amounts. */
  isRatio: boolean;
}

// ─── Formatting ─────────────────────────────────────────────────────────────

const NUM = String.raw`\d+(?:\.\d+)?`;
const fmt = (f: Fraction) => (f.isTerminating() ? f.toDecimalString() : `${+f.toNumber().toFixed(3)}`);
/** £24.00 style for money, otherwise the number and any unit. */
export function amount(f: Fraction, money: string, suffix: string): string {
  if (money) {
    const v = f.toNumber();
    return `${money === '£' ? '£' : money}${Number.isInteger(v) && !suffix ? v : v.toFixed(2)}`;
  }
  return `${fmt(f)}${suffix ? ` ${suffix}` : ''}`;
}
const tex = (f: Fraction, money: string, suffix: string) => amount(f, money, suffix).replace('£', '\\pounds').replace('$', '\\$');
const ratioTex = (xs: Fraction[]) => xs.map(fmt).join(' : ');

// ─── Reading ────────────────────────────────────────────────────────────────

export interface RatioRequest {
  kind: RatioKind;
  parts: Fraction[];
  names: string[];
  /** The amount given: a total, one share (with its index), or the difference. */
  given?: { value: Fraction; index?: number };
  money: string;
  suffix: string;
  /** Proportion: n1 things cost v, how much for n2. */
  proportion?: { n1: Fraction; v: Fraction; n2: Fraction; things: string; of: string };
}

const SUFFIX = String.raw`(?:\s*(kg|g|ml|l|litres?|cm|m|km|p|minutes?|hours?|days?))?\b`;

export function readRatio(input: string): RatioRequest | null {
  const text = input.trim().replace(/[−–]/g, '-').replace(/(\d),(?=\d{3}\b)/g, '$1');
  const lower = text.toLowerCase();
  const money = (/[£$€]/.exec(text) ?? [''])[0];
  // Class intervals like 0<x≤10: 4 are frequency tables, not ratios
  if (/[<>≤≥]/.test(text)) return null;

  // Proportion: "3 pens cost £4.20, how much do 7 cost?"  "a recipe for 4 people uses 200 g of flour. how much for 6?"
  const inverse = /\b(workers?|people|builders?|machines?|pumps?|painters?|men|women|taps?)\b.*\b(take|takes|took)\b.*\b(days?|hours?|minutes?|weeks?)\b/.test(lower);
  const nums = [...lower.matchAll(new RegExp(`(?:[£$€])?(${NUM})`, 'g'))].map((m) => Fraction.parse(m[1]));
  if (!/\d\s*:\s*\d/.test(text)) {
    const how = /\bhow (much|many|long)\b|\bfor \d|\bwhat (is|would|will)\b|\?/.test(lower);
    if (inverse && nums.length >= 3) {
      const unit = (/\b(days?|hours?|minutes?|weeks?)\b/.exec(lower) ?? ['', 'days'])[1];
      const things = (/\b(workers?|people|builders?|machines?|pumps?|painters?|men|women|taps?)\b/.exec(lower) ?? ['', 'workers'])[1];
      return { kind: 'inverse', parts: [], names: [], money: '', suffix: unit, proportion: { n1: nums[0], v: nums[1], n2: nums[2], things, of: unit } };
    }
    const prop = new RegExp(String.raw`(${NUM})\s+([a-z]+(?:\s+[a-z]+)?)\s+(?:cost|costs|weigh|weighs|uses?|needs?|makes?|holds?|is|are|for)\b.*?([£$€])?(${NUM})${SUFFIX}`, 'i').exec(text);
    if (prop && how && nums.length >= 3) {
      const after = text.slice(prop.index + prop[0].length);
      const n2 = new RegExp(`(${NUM})`).exec(after);
      if (n2) {
        return {
          kind: 'proportion',
          parts: [],
          names: [],
          money: prop[3] ?? money,
          suffix: prop[5] ?? '',
          proportion: { n1: Fraction.parse(prop[1]), v: Fraction.parse(prop[4]), n2: Fraction.parse(n2[1]), things: prop[2], of: prop[3] || money ? 'cost' : prop[5] ?? 'amount' },
        };
      }
    }
    return null;
  }

  const rm = new RegExp(String.raw`(${NUM}(?:\s*:\s*${NUM})+)`).exec(text)!;
  const parts = rm[1].split(':').map((s) => Fraction.parse(s.trim()));
  if (parts.some((p) => p.isZero())) throw new RatioError('A ratio part cannot be 0.');
  const rest = (text.slice(0, rm.index) + ' ' + text.slice(rm.index + rm[0].length)).replace(/\s+/g, ' ');

  // Names: "between Amy and Ben", "ratio of boys to girls", "red : blue"
  let names: string[] = [];
  const between = /\bbetween\s+([A-Za-z]+(?:\s*,\s*[A-Za-z]+)*\s+and\s+[A-Za-z]+)/.exec(rest);
  const of = /\bratio\s+of\s+([a-z]+(?:\s+to\s+[a-z]+)+)/i.exec(rest);
  const colon = /\b([a-z]+)\s*:\s*([a-z]+)(?:\s*:\s*([a-z]+))?\b/i.exec(text.replace(rm[0], ' '));
  // "Amy and Ben share…", "red and blue are in the ratio…" (the names come before the ratio)
  const STOP = /^(the|a|an|in|is|are|of|to|share|shared|money|ratio|sweets|there|they|and)$/i;
  const before = text.slice(0, rm.index);
  const listed = /\b([A-Za-z]+)((?:\s*,\s*[A-Za-z]+)*)\s+and\s+([A-Za-z]+)\b/.exec(before);
  if (between) names = between[1].split(/\s*,\s*|\s+and\s+/);
  else if (of) names = of[1].split(/\s+to\s+/);
  else if (colon) names = [colon[1], colon[2], colon[3]].filter(Boolean) as string[];
  else if (listed) names = [listed[1], ...listed[2].split(',').map((x) => x.trim()).filter(Boolean), listed[3]];
  if (names.some((n) => STOP.test(n))) names = [];
  names = names.length === parts.length ? names : parts.map((_, i) => (parts.length === 2 ? ['first', 'second'][i] : ['first', 'second', 'third', 'fourth'][i] ?? `part ${i + 1}`));

  const others = [...rest.matchAll(new RegExp(`([£$€])?(${NUM})${SUFFIX}`, 'gi'))];
  const suffix = others.find((m) => m[3])?.[3] ?? '';
  const value = others.length ? Fraction.parse(others[0][2]) : null;
  const rl = rest.toLowerCase();

  if (/\bsimplif|simplest|lowest terms/.test(rl) || (!value && !/form\s+1\s*:|fraction/.test(rl))) {
    if (/\bform\s+1\s*:\s*n|1\s*:\s*n\b/.test(lower)) return { kind: 'oneToN', parts, names, money, suffix };
    if (/\bfraction\b/.test(rl)) return { kind: 'fraction', parts, names, money, suffix };
    return { kind: 'simplify', parts, names, money, suffix };
  }
  if (/\bform\s+1\s*:\s*n|1\s*:\s*n\b/.test(lower)) return { kind: 'oneToN', parts, names, money, suffix };
  if (/\bfraction\b/.test(rl) && !value) return { kind: 'fraction', parts, names, money, suffix };
  if (!value) return null;

  if (/\bdifference\b|\bmore than\b|\bless than\b|\bfewer\b/.test(rl)) return { kind: 'difference', parts, names, given: { value }, money, suffix };
  // One share is given: which one? By name, or "smaller / larger / first / second"
  const valueAt = others[0].index ?? 0;
  // The words right after the number say what it is ("24 boys"); failing that, just before ("Ben gets £35")
  const after = rl.slice(valueAt, valueAt + 30);
  const beforeV = rl.slice(Math.max(0, valueAt - 30), valueAt);
  const near = `${beforeV} ${after}`;
  const realNames = names.filter((n) => !/^(first|second|third|fourth|part \d)$/.test(n));
  // The name mentioned soonest in the window ("24 blue. how many red?" is about blue)
  const nameIndex = (window: string) => {
    let best = -1;
    let at = Infinity;
    names.forEach((n, i) => {
      if (!realNames.includes(n)) return;
      const m = new RegExp(`\\b${n.toLowerCase().replace(/s$/, '')}`).exec(window);
      if (m && m.index < at) [best, at] = [i, m.index];
    });
    return best;
  };
  const sharing = /\b(share|divide|split)\s+(?:[£$€]?\d|\w+\s+(?:between|in))|\b(shared|divided|split)\b|\btotal\b|\baltogether\b|\bin all\b|\bbetween\b/.test(rl) && !/\bhow many (altogether|in total)|\bfind the total|\bwhat is the total/.test(rl);
  const explicit = /\b(small(er|est)|larg(er|est)|bigg(er|est)|great(er|est)|first|second|third|less(er)?)\s+(share|part|amount|number|one)\b/.test(near) || /\b(gets?|got|receives?)\b/.test(beforeV);
  if (sharing && !explicit) return { kind: 'share', parts, names, given: { value }, money, suffix };
  let index = nameIndex(after);
  if (index < 0) index = nameIndex(beforeV);
  if (index < 0 && /\bsmall(er|est)|\bless(er)?\b|\bfewer\b/.test(near)) index = parts.findIndex((p) => p.eq(parts.reduce((a, b) => (b.lt(a) ? b : a))));
  if (index < 0 && /\b(larg|bigg|great)(er|est)\b|\bmore\b/.test(near)) index = parts.findIndex((p) => p.eq(parts.reduce((a, b) => (b.gt(a) ? b : a))));
  if (index < 0 && /\bsecond\b/.test(near)) index = 1;
  if (index < 0) index = 0;
  return { kind: 'fromPart', parts, names, given: { value, index }, money, suffix };
}

export function solveRatio(input: string): RatioSolution {
  const req = readRatio(input);
  if (!req) throw new RatioError('Try "share $60 in the ratio 2:3" or "simplify 12:18".');
  switch (req.kind) {
    case 'simplify':
      return simplify(req);
    case 'oneToN':
      return oneToN(req);
    case 'fraction':
      return asFraction(req);
    case 'proportion':
      return proportion(req);
    case 'inverse':
      return inverse(req);
    default:
      return shares(req);
  }
}

// ─── Sharing ────────────────────────────────────────────────────────────────

function shares(req: RatioRequest): RatioSolution {
  const { parts, names, money, suffix } = req;
  const given = req.given!;
  const total = parts.reduce((a, p) => a.add(p), Fraction.ZERO);
  const r = ratioTex(parts);
  const money_ = (f: Fraction) => tex(f, money, suffix);
  const steps: Step[] = [];
  let unit: Fraction;
  let question: string;
  if (req.kind === 'share') {
    question = `${money_(given.value)} \\text{ in the ratio } ${r}`;
    steps.push({
      title: 'Add up the parts',
      frames: [[{ id: 'w', tex: `${parts.map(fmt).join(' + ')} = ${fmt(total)} \\text{ parts}`, tone: 'new' }]],
      latex: `${parts.map(fmt).join(' + ')} = ${fmt(total)}`,
      explanation: `Split it into $${fmt(total)}$ equal parts: ${names.map((n, i) => `**${n}** gets $${fmt(parts[i])}$`).join(', ')}.`,
      hint: 'How many parts are there altogether?',
    });
    unit = given.value.div(total);
    steps.push({
      title: 'Find one part',
      frames: [[{ id: 'w', tex: `${money_(given.value)} \\div ${fmt(total)} = ${money_(unit)}`, tone: 'new' }]],
      latex: `${money_(given.value)} \\div ${fmt(total)} = ${money_(unit)}`,
      explanation: `Share the total equally between the $${fmt(total)}$ parts.`,
      hint: 'Divide the total by the number of parts.',
      tone: 'key',
    });
  } else if (req.kind === 'difference') {
    const big = parts.reduce((a, b) => (b.gt(a) ? b : a));
    const small = parts.reduce((a, b) => (b.lt(a) ? b : a));
    const diff = big.sub(small);
    question = `${r}, \\text{ difference } ${money_(given.value)}`;
    if (diff.isZero()) throw new RatioError('Those parts are equal, so there is no difference.');
    steps.push({
      title: 'The difference in parts',
      frames: [[{ id: 'w', tex: `${fmt(big)} - ${fmt(small)} = ${fmt(diff)} \\text{ part${diff.eq(1) ? '' : 's'}}`, tone: 'new' }]],
      latex: `${fmt(big)} - ${fmt(small)} = ${fmt(diff)}`,
      explanation: `The biggest share has $${fmt(diff)}$ more part${diff.eq(1) ? '' : 's'} than the smallest. That gap is worth $${money_(given.value)}$.`,
      hint: 'How many more parts does the bigger share have?',
    });
    unit = given.value.div(diff);
    steps.push({
      title: 'Find one part',
      frames: [[{ id: 'w', tex: `${money_(given.value)} \\div ${fmt(diff)} = ${money_(unit)}`, tone: 'new' }]],
      latex: `${money_(given.value)} \\div ${fmt(diff)} = ${money_(unit)}`,
      explanation: `$${fmt(diff)}$ part${diff.eq(1) ? ' is' : 's are'} worth $${money_(given.value)}$.`,
      hint: 'Divide the difference by the difference in parts.',
      tone: 'key',
    });
  } else {
    const i = given.index ?? 0;
    question = `${r}, \\; \\text{${names[i]}} = ${money_(given.value)}`;
    unit = given.value.div(parts[i]);
    steps.push({
      title: `${cap(names[i])} is $${fmt(parts[i])}$ part${parts[i].eq(1) ? '' : 's'}`,
      frames: [[{ id: 'w', tex: `${fmt(parts[i])} \\text{ part${parts[i].eq(1) ? '' : 's'}} = ${money_(given.value)}`, tone: 'new' }]],
      latex: `${fmt(parts[i])} \\text{ parts} = ${money_(given.value)}`,
      explanation: `In the ratio $${r}$, **${names[i]}** is $${fmt(parts[i])}$ part${parts[i].eq(1) ? '' : 's'}, and that's $${money_(given.value)}$.`,
      hint: `Which part of the ratio is ${names[i]}?`,
    });
    steps.push({
      title: 'Find one part',
      frames: [[{ id: 'w', tex: `${money_(given.value)} \\div ${fmt(parts[i])} = ${money_(unit)}`, tone: 'new' }]],
      latex: `${money_(given.value)} \\div ${fmt(parts[i])} = ${money_(unit)}`,
      explanation: `Divide by the number of parts to find what one part is worth.`,
      hint: 'Divide by its number of parts.',
      tone: 'key',
    });
  }
  const unitStep = steps.length - 1;
  const values = parts.map((p) => p.mul(unit));
  const each = names.map((n, i) => `\\text{${n}}: ${fmt(parts[i])} \\times ${money_(unit)} = ${money_(values[i])}`);
  steps.push({
    title: 'Multiply to find each share',
    // One share per line, appearing one at a time
    frames: each.map((_, k) => [{ id: 'w', tex: `\\begin{gathered}${each.slice(0, k + 1).join(' \\\\ ')}\\end{gathered}`, tone: 'new' as const }]),
    latex: `\\begin{gathered}${each.join(' \\\\ ')}\\end{gathered}`,
    explanation: 'Each share is its number of parts times the value of one part.',
    hint: 'Times each ratio number by one part.',
  });
  const sharesStep = steps.length - 1;
  const totalValue = values.reduce((a, v) => a.add(v), Fraction.ZERO);
  if (req.kind === 'share') {
    steps.push({
      title: 'Check: they add up to the total',
      frames: [[{ id: 'w', tex: `${values.map(money_).join(' + ')} = ${money_(totalValue)} \\;\\checkmark`, tone: 'focus' }]],
      latex: `${values.map(money_).join(' + ')} = ${money_(totalValue)}`,
      explanation: 'The shares should always add back up to what you started with.',
    });
  }
  // The question might want just one share, or the total
  const answerParts = names.map((n, i) => `\\text{${n}} = ${money_(values[i])}`);
  const answer = req.kind === 'fromPart' ? `${answerParts.filter((_, i) => i !== given.index).join(',\\; ')},\\; \\text{total} = ${money_(totalValue)}` : answerParts.join(',\\; ');
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  const checkValues = req.kind === 'fromPart' ? [...values.filter((_, i) => i !== given.index), totalValue] : values;
  return { kind: req.kind, question, start: [{ id: 'q', tex: question }], steps, answer, names, parts, unit: { value: unit, step: unitStep }, shares: { values, step: sharesStep }, money, suffix, values: checkValues, isRatio: false };
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ─── Simplifying and rewriting ──────────────────────────────────────────────

/** Whole numbers with no common factor. */
function simplest(parts: Fraction[]): { scaled: Fraction[]; k: bigint; g: bigint; result: Fraction[] } {
  const k = parts.reduce((a, p) => (a * p.d) / gcd(a, p.d), 1n);
  const scaled = parts.map((p) => p.mul(k));
  const g = scaled.reduce((a, p) => gcd(a, p.n), 0n);
  return { scaled, k, g, result: scaled.map((p) => p.div(g)) };
}

function simplify(req: RatioRequest): RatioSolution {
  const { parts } = req;
  const q = ratioTex(parts);
  const steps: Step[] = [];
  const { scaled, k, g, result } = simplest(parts);
  if (k > 1n) {
    steps.push({
      title: `Multiply every part by $${k}$`,
      frames: [[{ id: 'q', tex: ratioTex(scaled), tone: 'new' }]],
      latex: ratioTex(scaled),
      explanation: 'Get rid of the decimals first: multiplying every part by the same number keeps the ratio the same.',
      hint: 'Make them all whole numbers.',
    });
  }
  if (g > 1n) {
    steps.push({
      title: `Divide every part by $${g}$`,
      frames: [[{ id: 'q', tex: scaled.map((p) => `${fmt(p)} \\div ${g}`).join(' : '), tone: 'focus' }], [{ id: 'q', tex: ratioTex(result), tone: 'merge' }]],
      latex: ratioTex(result),
      explanation: `$${g}$ is the greatest common factor of ${scaled.map((p) => `$${fmt(p)}$`).join(', ')}. Dividing every part by it gives the simplest form.`,
      hint: 'What is the biggest number that divides into every part?',
      tone: 'key',
    });
  } else if (k === 1n) {
    steps.push({ title: 'It is already in its simplest form', latex: q, explanation: 'The parts have no common factor except 1.', tone: 'key' });
  }
  const answer = ratioTex(result);
  steps.push({ title: 'Answer', latex: `${q} = ${answer}`, tone: 'result' });
  return { kind: 'simplify', question: q, start: [{ id: 'q', tex: q }], steps, answer, names: req.names, parts: result, money: '', suffix: '', values: result, isRatio: true };
}

function oneToN(req: RatioRequest): RatioSolution {
  const { parts } = req;
  const q = ratioTex(parts);
  const result = parts.map((p) => p.div(parts[0]));
  const steps: Step[] = [
    {
      title: `Divide every part by $${fmt(parts[0])}$`,
      frames: [[{ id: 'q', tex: parts.map((p) => `${fmt(p)} \\div ${fmt(parts[0])}`).join(' : '), tone: 'focus' }], [{ id: 'q', tex: ratioTex(result), tone: 'merge' }]],
      latex: ratioTex(result),
      explanation: 'To make the first part 1, divide every part by it. The other parts may become decimals; that is fine in the form $1 : n$.',
      hint: 'What makes the first number 1?',
      tone: 'key',
    },
  ];
  steps.push({ title: 'Answer', latex: `${q} = ${ratioTex(result)}`, tone: 'result' });
  return { kind: 'oneToN', question: q, start: [{ id: 'q', tex: q }], steps, answer: ratioTex(result), names: req.names, parts, money: '', suffix: '', values: result, isRatio: true };
}

function asFraction(req: RatioRequest): RatioSolution {
  const { parts, names } = req;
  const q = ratioTex(parts);
  const total = parts.reduce((a, p) => a.add(p), Fraction.ZERO);
  const fracs = parts.map((p) => p.div(total));
  const ftex = (f: Fraction) => (f.d === 1n ? `${f.n}` : `\\frac{${f.n}}{${f.d}}`);
  const steps: Step[] = [
    { title: 'Add up the parts', frames: [[{ id: 'q', tex: `${parts.map(fmt).join(' + ')} = ${fmt(total)}`, tone: 'new' }]], latex: `${fmt(total)} \\text{ parts}`, explanation: 'The total number of parts is the bottom of the fraction.', hint: 'How many parts in total?' },
    {
      title: 'Each share is its parts over the total',
      frames: [[{ id: 'q', tex: names.map((n, i) => `\\text{${n}}: ${ftex(fracs[i])}`).join(',\\quad '), tone: 'new' }]],
      latex: names.map((n, i) => `\\text{${n}}: ${ftex(fracs[i])}`).join(',\\quad '),
      explanation: `For example, **${names[0]}** has $${fmt(parts[0])}$ out of $${fmt(total)}$ parts. (Simplify if you can.)`,
      hint: 'Parts over the total.',
      tone: 'key',
    },
  ];
  const answer = names.map((n, i) => `\\text{${n}} = ${ftex(fracs[i])}`).join(',\\; ');
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  return { kind: 'fraction', question: q, start: [{ id: 'q', tex: q }], steps, answer, names, parts, money: '', suffix: '', values: fracs, isRatio: false };
}

// ─── Proportion ─────────────────────────────────────────────────────────────

function proportion(req: RatioRequest): RatioSolution {
  const { n1, v, n2, things } = req.proportion!;
  const { money, suffix } = req;
  const m = (f: Fraction) => tex(f, money, suffix);
  if (n1.isZero()) throw new RatioError('You need more than 0 to start from.');
  const one = v.div(n1);
  const result = one.mul(n2);
  const q = `${fmt(n1)} \\text{ ${things}} = ${m(v)}, \\quad ${fmt(n2)} \\text{ ${things}} = \\;?`;
  const label = money ? 'cost' : 'amount';
  const steps: Step[] = [
    {
      title: `Find the ${label} for 1`,
      frames: [[{ id: 'w', tex: `${m(v)} \\div ${fmt(n1)} = ${m(one)}`, tone: 'new' }]],
      latex: `1 \\text{ ${things.replace(/s$/, '')}} = ${m(one)}`,
      explanation: `Divide by $${fmt(n1)}$ to find the ${label} of just one. This is the **unitary method**.`,
      hint: 'What does one cost?',
      tone: 'key',
    },
    {
      title: `Multiply by $${fmt(n2)}$`,
      frames: [[{ id: 'w', tex: `${m(one)} \\times ${fmt(n2)} = ${m(result)}`, tone: 'new' }]],
      latex: `${m(one)} \\times ${fmt(n2)} = ${m(result)}`,
      explanation: `${fmt(n2)} of them cost ${fmt(n2)} times as much.`,
      hint: `What do ${fmt(n2)} cost?`,
    },
  ];
  steps.push({ title: 'Answer', latex: `${fmt(n2)} \\text{ ${things}} = ${m(result)}`, tone: 'result' });
  return {
    kind: 'proportion',
    question: q,
    start: [{ id: 'q', tex: q }],
    steps,
    answer: m(result),
    names: [],
    parts: [],
    money,
    suffix,
    table: { labels: [things, label], cols: [{ a: n1, b: v, step: -1 }, { a: Fraction.ONE, b: one, step: 0 }, { a: n2, b: result, step: 1 }] },
    values: [result],
    isRatio: false,
  };
}

/** 4 workers take 6 days: more workers, fewer days. */
function inverse(req: RatioRequest): RatioSolution {
  const { n1, v, n2, things, of } = req.proportion!;
  if (n2.isZero()) throw new RatioError('With 0 of them it would never finish.');
  const total = n1.mul(v);
  const result = total.div(n2);
  const unitWord = of.replace(/s$/, '');
  const q = `${fmt(n1)} \\text{ ${things}}: ${fmt(v)} \\text{ ${of}}, \\quad ${fmt(n2)} \\text{ ${things}}: \\;?`;
  const steps: Step[] = [
    {
      title: 'More of them means less time: inverse proportion',
      frames: [[{ id: 'w', tex: `${fmt(n1)} \\times ${fmt(v)} = ${fmt(total)} \\text{ ${unitWord}s of work}`, tone: 'new' }]],
      latex: `${fmt(n1)} \\times ${fmt(v)} = ${fmt(total)}`,
      explanation: `Find the total amount of work: $${fmt(n1)}$ ${things} for $${fmt(v)}$ ${of} is $${fmt(total)}$ ${unitWord}s of work (what one would take on their own).`,
      hint: 'How long would it take just one?',
      tone: 'key',
    },
    {
      title: `Share it between $${fmt(n2)}$`,
      frames: [[{ id: 'w', tex: `${fmt(total)} \\div ${fmt(n2)} = ${fmt(result)} \\text{ ${of}}`, tone: 'new' }]],
      latex: `${fmt(total)} \\div ${fmt(n2)} = ${fmt(result)}`,
      explanation: `With $${fmt(n2)}$ sharing the work, divide.`,
      hint: `Divide by ${fmt(n2)}.`,
    },
  ];
  steps.push({ title: 'Answer', latex: `${fmt(result)} \\text{ ${of}}`, tone: 'result' });
  return {
    kind: 'inverse',
    question: q,
    start: [{ id: 'q', tex: q }],
    steps,
    answer: `${fmt(result)} \\text{ ${of}}`,
    names: [],
    parts: [],
    money: '',
    suffix: of,
    table: { labels: [things, of], cols: [{ a: n1, b: v, step: -1 }, { a: Fraction.ONE, b: total, step: 0 }, { a: n2, b: result, step: 1 }] },
    values: [result],
    isRatio: false,
  };
}

// ─── Checking ───────────────────────────────────────────────────────────────

export function checkRatio(input: string, sol: RatioSolution): CheckResult {
  const text = input.trim().replace(/[−–]/g, '-').replace(/(\d),(?=\d{3}\b)/g, '$1');
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  const nums = [...text.matchAll(/\d+(?:\.\d+)?(?:\s*\/\s*\d+)?/g)].map((m) => Fraction.parse(m[0].replace(/\s+/g, '')));
  if (!nums.length) return { status: 'invalid', message: 'Type a number.' };
  if (sol.isRatio) {
    if (nums.length !== sol.values.length) return { status: 'invalid', message: `Write a ratio like ${sol.values.map(() => 'a').join(':')}.` };
    if (nums.every((n, i) => n.eq(sol.values[i]))) return { status: 'correct', message: 'Correct!' };
    const k = nums[0].div(sol.values[0]);
    if (nums.every((n, i) => n.eq(sol.values[i].mul(k)))) return { status: 'partial', message: 'Equivalent, but it can be simplified further.' };
    return { status: 'incorrect', message: 'Not quite. Divide every part by the same number.' };
  }
  const near = (a: Fraction, b: Fraction) => a.eq(b) || (!b.isTerminating() && Math.abs(a.toNumber() - b.toNumber()) < 0.006) || (sol.money !== '' && Math.abs(a.toNumber() - b.toNumber()) < 0.005);
  const hit = sol.values.filter((v) => nums.some((n) => near(n, v)));
  const wrong = nums.filter((n) => !sol.values.some((v) => near(n, v)));
  if (!wrong.length && hit.length === sol.values.length) return { status: 'correct', message: 'Correct!' };
  if (!wrong.length) return { status: 'partial', message: hit.length === 1 && sol.values.length > 1 ? 'That one is right. Give the others too.' : 'Right so far.' };
  if (sol.unit && nums.some((n) => near(n, sol.unit!.value))) return { status: 'partial', message: "That's one part. Now multiply by the ratio numbers." };
  return { status: 'incorrect', message: 'Not quite. Find one part first.' };
}
