import type { CheckResult, Line, Step } from '@/core/steps/types';

export class FactorsError extends Error {
  name = 'FactorsError';
}

/** One split in a factor tree: n = p × q, where p is prime. */
export interface Split {
  n: number;
  p: number;
  q: number;
}

export type FactorsKind = 'primes' | 'hcf' | 'lcm' | 'both' | 'factors' | 'isPrime' | 'multiples';

export interface FactorsSolution {
  kind: FactorsKind;
  numbers: number[];
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  /** Factor trees, one per number, and the step each split appears on. */
  trees: { n: number; splits: Split[]; at: number[] }[];
  /** For HCF / LCM: which primes are shared, and from which step the Venn diagram shows. */
  venn?: { left: number[]; middle: number[]; right: number[]; step: number };
  /** For factor lists: the pairs. */
  pairs?: [number, number][];
  /** What the answer is, for checking. */
  value: { number?: number; hcf?: number; lcm?: number; list?: number[]; prime?: boolean; primes?: number[] };
}

const MAX = 10_000_000;

/** Prime factors, smallest first: 360 → [2, 2, 2, 3, 3, 5]. */
export function primeFactors(n: number): number[] {
  const out: number[] = [];
  let m = n;
  for (let p = 2; p * p <= m; p++) {
    while (m % p === 0) {
      out.push(p);
      m /= p;
    }
  }
  if (m > 1) out.push(m);
  return out;
}

export const isPrime = (n: number) => n > 1 && primeFactors(n).length === 1;

/** 2³ × 3² × 5 */
export function indexForm(primes: number[]): string {
  const counts = new Map<number, number>();
  for (const p of primes) counts.set(p, (counts.get(p) ?? 0) + 1);
  return [...counts].map(([p, k]) => (k > 1 ? `${p}^{${k}}` : `${p}`)).join(' \\times ');
}
const product = (xs: number[]) => xs.reduce((a, b) => a * b, 1);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

// ─── Reading ────────────────────────────────────────────────────────────────

export type FactorsRequest = { kind: FactorsKind; numbers: number[] };

export function readFactors(input: string): FactorsRequest | null {
  const t = input.toLowerCase().replace(/(\d),(?=\d{3}\b)/g, '$1');
  const nums = [...t.matchAll(/\d+/g)].map((m) => Number(m[0]));
  if (!nums.length) return null;
  const hcf = /\b(hcf|gcd|gcf|highest common factor|greatest common (?:factor|divisor))\b/.test(t);
  const lcm = /\b(lcm|lowest common multiple|least common multiple)\b/.test(t);
  if (hcf || lcm) {
    if (nums.length < 2) throw new FactorsError('Give two (or three) numbers, like "GCF of 84 and 120".');
    return { kind: hcf && lcm ? 'both' : hcf ? 'hcf' : 'lcm', numbers: nums.slice(0, 3) };
  }
  if (/^\s*factor \d+\s*$|\bprime factor|product of (?:its )?prime|prime factori[sz]ation|factor tree|prime decomposition/.test(t)) return { kind: 'primes', numbers: [nums[0]] };
  if (/\bis\s+\d+\s+(?:a\s+)?prime\b|\bprime\s*\?|\bis it prime\b/.test(t)) return { kind: 'isPrime', numbers: [nums[0]] };
  if (/\b(?:all\s+the\s+|list\s+(?:the\s+|all\s+the\s+)?)?factors\s+of\b/.test(t)) return { kind: 'factors', numbers: [nums[0]] };
  if (/\b(?:first\s+\d+\s+)?multiples\s+of\b/.test(t)) return { kind: 'multiples', numbers: nums.length > 1 && /first/.test(t) ? [nums[1], nums[0]] : [nums[0], 10] };
  return null;
}

export function solveFactors(input: string): FactorsSolution {
  const req = readFactors(input);
  if (!req) throw new FactorsError('Try "prime factors of 360" or "GCF of 84 and 120".');
  for (const n of req.numbers) {
    if (!Number.isInteger(n) || n < 1) throw new FactorsError('Use whole numbers bigger than 0.');
    if (n > MAX) throw new FactorsError('That number is too big. Try one under ten million.');
  }
  switch (req.kind) {
    case 'primes':
      return primes(req.numbers[0]);
    case 'isPrime':
      return primeTest(req.numbers[0]);
    case 'factors':
      return factorList(req.numbers[0]);
    case 'multiples':
      return multiples(req.numbers[0], Math.min(20, req.numbers[1] ?? 10));
    default:
      return hcfLcm(req.numbers, req.kind);
  }
}

// ─── Factor trees ───────────────────────────────────────────────────────────

/** Split off the smallest prime each time: 360 → 2 × 180 → 2 × 90 → … */
export function treeOf(n: number): Split[] {
  const out: Split[] = [];
  let m = n;
  while (!isPrime(m) && m > 1) {
    const p = primeFactors(m)[0];
    out.push({ n: m, p, q: m / p });
    m /= p;
  }
  return out;
}

const DIVIDE_TIP: Record<number, string> = {
  2: 'it is even',
  3: 'its digits add up to a multiple of 3',
  5: 'it ends in 0 or 5',
};

function treeSteps(n: number, steps: Step[], id: string): { splits: Split[]; at: number[] } {
  const splits = treeOf(n);
  const at: number[] = [];
  splits.forEach((s, i) => {
    at.push(steps.length);
    const tip = DIVIDE_TIP[s.p] ? `, because ${DIVIDE_TIP[s.p]}` : '';
    steps.push({
      title: `Split $${s.n} = ${s.p} \\times ${s.q}$`,
      frames: [[{ id, tex: `${s.n} = ${s.p} \\times ${s.q}`, tone: 'new' }]],
      latex: `${s.n} = ${s.p} \\times ${s.q}`,
      explanation: `$${s.p}$ goes into $${s.n}$${tip}. $${s.p}$ is prime, so circle it. ${isPrime(s.q) ? `$${s.q}$ is prime too, so the tree stops.` : `Keep splitting $${s.q}$.`}`,
      hint: i === 0 ? 'Find any two numbers that multiply to make it. Start with 2 if it is even.' : `What divides into $${s.n}$?`,
    });
  });
  return { splits, at };
}

function primes(n: number): FactorsSolution {
  if (n < 2) throw new FactorsError('1 has no prime factors. Try a number bigger than 1.');
  const steps: Step[] = [];
  const start: Line = [{ id: 'q', tex: `${n}` }];
  const ps = primeFactors(n);
  const tree = treeSteps(n, steps, 'q');
  if (!tree.splits.length) {
    steps.push({ title: `${n} is prime`, latex: `${n}`, explanation: `$${n}$ only divides by $1$ and itself, so it is already a prime factor.`, tone: 'key' });
  } else {
    const long = ps.join(' \\times ');
    steps.push({
      title: 'Multiply the circled primes',
      frames: [[{ id: 'q', tex: `${n} = ${long}`, tone: 'focus' }]],
      latex: `${n} = ${long}`,
      explanation: 'The circled numbers at the ends of the branches are the prime factors. Multiply them back together to check.',
      hint: 'Collect every prime at the end of a branch.',
    });
    steps.push({
      title: 'Write it in index form',
      frames: [[{ id: 'q', tex: `${n} = ${indexForm(ps)}`, tone: 'merge' }]],
      latex: `${n} = ${indexForm(ps)}`,
      explanation: 'Use powers for repeated primes, smallest prime first.',
      hint: 'How many 2s are there? Write that as a power.',
      tone: 'key',
    });
  }
  const answer = `${n} = ${indexForm(ps)}`;
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  return { kind: 'primes', numbers: [n], question: `${n}`, start, steps, answer, trees: [{ n, ...tree }], value: { primes: ps, number: n } };
}

// ─── HCF and LCM ────────────────────────────────────────────────────────────

function hcfLcm(numbers: number[], kind: FactorsKind): FactorsSolution {
  if (numbers.some((n) => n < 2)) throw new FactorsError('Use numbers bigger than 1.');
  const steps: Step[] = [];
  const label = kind === 'both' ? 'GCF and LCM' : kind === 'hcf' ? 'GCF' : 'LCM';
  const question = `\\text{${label} of } ${numbers.join(',\\ ')}`;
  const start: Line = [{ id: 'q', tex: question }];
  const trees = numbers.map((n, i) => ({ n, ...treeSteps(n, steps, `q${i}`) }));
  // Show each number in index form together
  const each = numbers.map((n) => `${n} = ${indexForm(primeFactors(n))}`).join(' \\qquad ');
  steps.push({
    title: 'Write each number as a product of primes',
    frames: [[{ id: 'q', tex: each, tone: 'focus' }]],
    latex: each,
    explanation: 'Read the primes off each factor tree.',
    hint: 'Use a factor tree for each number.',
  });

  // Shared primes (for two numbers; three use the overall HCF/LCM)
  const fa = primeFactors(numbers[0]);
  const fb = primeFactors(numbers[1]);
  const middle: number[] = [];
  const left = [...fa];
  const right: number[] = [];
  for (const p of fb) {
    const i = left.indexOf(p);
    if (i >= 0) {
      left.splice(i, 1);
      middle.push(p);
    } else right.push(p);
  }
  const vennStep = steps.length;
  const all = numbers.length === 2;
  if (all) {
    const venn = `\\text{shared: } ${middle.length ? middle.join(' \\times ') : '\\text{none}'}`;
    steps.push({
      title: 'Put the primes in a Venn diagram',
      frames: [[{ id: 'q', tex: venn, tone: 'new' }]],
      latex: venn,
      explanation: `Primes that are in **both** lists go in the middle (once for each match). The rest go in the side for their own number: ${left.length ? left.join(', ') : 'nothing'} for $${numbers[0]}$, ${right.length ? right.join(', ') : 'nothing'} for $${numbers[1]}$.`,
      hint: 'Which primes do both numbers have?',
      tone: 'key',
    });
  }
  const hcf = numbers.reduce((a, b) => gcd(a, b));
  const lcm = numbers.reduce((a, b) => (a * b) / gcd(a, b));
  const parts: string[] = [];
  if (kind === 'hcf' || kind === 'both') {
    const tex = all ? `\\text{GCF} = ${middle.length ? `${middle.join(' \\times ')} = ` : ''}${hcf}` : `\\text{GCF} = ${hcf}`;
    steps.push({
      title: 'GCF: multiply the middle',
      frames: [[{ id: 'h', tex, tone: 'new' }]],
      latex: tex,
      explanation: all
        ? middle.length
          ? 'The greatest common factor is made of the primes both numbers share: the middle of the Venn diagram.'
          : 'They share no primes, so the greatest common factor is 1.'
        : 'Take each prime that is in every number, as many times as it appears in all of them.',
      hint: 'Which primes are shared?',
    });
    parts.push(`\\text{GCF} = ${hcf}`);
  }
  if (kind === 'lcm' || kind === 'both') {
    const everything = [...left, ...middle, ...right];
    const tex = all ? `\\text{LCM} = ${everything.join(' \\times ')} = ${lcm}` : `\\text{LCM} = ${lcm}`;
    steps.push({
      title: 'LCM: multiply everything in the diagram',
      frames: [[{ id: 'l', tex, tone: 'new' }]],
      latex: tex,
      explanation: all ? 'The least common multiple uses every prime in the diagram once: both sides and the middle.' : 'Take each prime the most times it appears in any one number.',
      hint: 'Multiply all the numbers in the Venn diagram.',
    });
    parts.push(`\\text{LCM} = ${lcm}`);
  }
  const answer = parts.join(', \\quad ');
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  return {
    kind,
    numbers,
    question,
    start,
    steps,
    answer,
    trees,
    venn: all ? { left, middle, right, step: vennStep } : undefined,
    value: { hcf: kind === 'lcm' ? undefined : hcf, lcm: kind === 'hcf' ? undefined : lcm },
  };
}

// ─── Factors, multiples, primes ─────────────────────────────────────────────

function factorList(n: number): FactorsSolution {
  const pairs: [number, number][] = [];
  for (let d = 1; d * d <= n; d++) if (n % d === 0) pairs.push([d, n / d]);
  const list = [...new Set(pairs.flat())].sort((a, b) => a - b);
  const start: Line = [{ id: 'q', tex: `\\text{factors of } ${n}` }];
  const steps: Step[] = [
    {
      title: 'Find the factor pairs',
      frames: pairs.map((_, i) => [{ id: 'q', tex: pairs.slice(0, i + 1).map(([a, b]) => `${a} \\times ${b}`).join(',\\ '), tone: 'new' }]),
      latex: pairs.map(([a, b]) => `${a} \\times ${b}`).join(',\\ '),
      explanation: `Go up from $1$, checking what divides into $${n}$. Each one comes with a partner. Stop once the pairs meet in the middle (past $\\sqrt{${n}} \\approx ${Math.sqrt(n).toFixed(1)}$).`,
      hint: `What times what makes $${n}$? Start with $1 \\times ${n}$.`,
      tone: 'key',
    },
  ];
  const answer = list.join(',\\ ');
  steps.push({ title: 'Answer', latex: answer, explanation: `$${n}$ has ${list.length} factors.${list.length === 2 ? ' Only 1 and itself, so it is prime.' : ''}`, tone: 'result' });
  return { kind: 'factors', numbers: [n], question: `\\text{factors of } ${n}`, start, steps, answer, trees: [], pairs, value: { list } };
}

function multiples(n: number, count: number): FactorsSolution {
  const list = Array.from({ length: count }, (_, i) => n * (i + 1));
  const start: Line = [{ id: 'q', tex: `\\text{multiples of } ${n}` }];
  const steps: Step[] = [
    {
      title: `Count up in ${n}s`,
      frames: [[{ id: 'q', tex: list.join(',\\ '), tone: 'new' }]],
      latex: list.join(',\\ '),
      explanation: `Multiples are the ${n} times table: $${n} \\times 1, ${n} \\times 2, \\ldots$ They go on forever.`,
      hint: `What is the ${n} times table?`,
    },
    { title: 'Answer', latex: list.join(',\\ '), tone: 'result' },
  ];
  return { kind: 'multiples', numbers: [n], question: `\\text{multiples of } ${n}`, start, steps, answer: list.join(',\\ '), trees: [], value: { list } };
}

function primeTest(n: number): FactorsSolution {
  const start: Line = [{ id: 'q', tex: `\\text{Is } ${n} \\text{ prime?}` }];
  const steps: Step[] = [];
  const ps = primeFactors(n);
  const prime = n > 1 && ps.length === 1;
  const root = Math.floor(Math.sqrt(n));
  if (n === 1) {
    steps.push({ title: '1 is not prime', latex: '1', explanation: 'A prime has exactly two factors: 1 and itself. 1 only has one factor.', tone: 'key' });
  } else {
    const tried = [];
    for (let p = 2; p <= root; p++) {
      if (!isPrime(p)) continue;
      tried.push(p);
      if (n % p === 0) break;
    }
    const lines = tried.map((p) => `${n} \\div ${p} = ${n % p === 0 ? `${n / p} \\;\\checkmark` : `${(n / p).toFixed(2)}`}`);
    steps.push({
      title: `Try dividing by primes up to $\\sqrt{${n}} \\approx ${Math.sqrt(n).toFixed(1)}$`,
      frames: lines.length ? lines.map((l) => [{ id: 'q', tex: l, tone: 'new' }]) : [[{ id: 'q', tex: `${n}`, tone: 'new' }]],
      latex: lines.at(-1) ?? `${n}`,
      explanation: `If $${n}$ has a factor, one of them is at most $\\sqrt{${n}}$, so only those need checking.${prime ? ' None of them divide exactly.' : ` $${ps[0]}$ divides exactly.`}`,
      hint: 'Does 2 divide it? 3? 5? 7?',
      tone: 'key',
    });
  }
  const answer = prime ? `${n} \\text{ is prime}` : n === 1 ? '1 \\text{ is not prime}' : `${n} = ${ps[0]} \\times ${n / ps[0]} \\text{, so not prime}`;
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  return { kind: 'isPrime', numbers: [n], question: `\\text{Is } ${n} \\text{ prime?}`, start, steps, answer, trees: prime ? [] : [{ n, splits: treeOf(n), at: treeOf(n).map(() => 0) }], value: { prime } };
}

// ─── Checking ───────────────────────────────────────────────────────────────

export function checkFactors(input: string, sol: FactorsSolution): CheckResult {
  const text = input.trim().toLowerCase();
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  const v = sol.value;
  if (sol.kind === 'isPrime') {
    const yes = /^(yes|y|prime|it is|true)/.test(text);
    const no = /^(no|n|not|false)/.test(text);
    if (!yes && !no) return { status: 'invalid', message: 'Answer yes or no.' };
    return yes === v.prime ? { status: 'correct', message: 'Correct!' } : { status: 'incorrect', message: 'Not quite. Try dividing by small primes.' };
  }
  if (sol.kind === 'primes') {
    // "2^3 × 3^2 × 5", "2x2x2x3x3x5", "2³ × 3² × 5"
    const sup: Record<string, string> = { '²': '^2', '³': '^3', '⁴': '^4', '⁵': '^5', '⁶': '^6', '⁷': '^7', '⁸': '^8', '⁹': '^9' };
    const t = text.replace(/[²³⁴⁵⁶⁷⁸⁹]/g, (c) => sup[c]).replace(/^\d+\s*=\s*/, '');
    const parts = t.split(/\s*(?:×|x|\*|·)\s*/).filter(Boolean);
    const got: number[] = [];
    for (const p of parts) {
      const m = /^(\d+)(?:\^(\d+))?$/.exec(p);
      if (!m) return { status: 'invalid', message: 'Write it like 2^3 × 3^2 × 5.' };
      for (let i = 0; i < Number(m[2] ?? 1); i++) got.push(Number(m[1]));
    }
    if (product(got) !== v.number) return { status: 'incorrect', message: `Those multiply to ${product(got)}, not ${v.number}.` };
    if (got.some((p) => !isPrime(p))) return { status: 'partial', message: 'That multiplies correctly, but not every number is prime. Split them further.' };
    return { status: 'correct', message: 'Correct!' };
  }
  const nums = [...text.matchAll(/\d+/g)].map((m) => Number(m[0]));
  if (!nums.length) return { status: 'invalid', message: 'Type a number.' };
  if (v.list) {
    const want = new Set(v.list);
    const wrong = nums.filter((x) => !want.has(x));
    const missing = v.list.filter((x) => !nums.includes(x));
    if (wrong.length) return { status: 'incorrect', message: `${wrong.join(', ')} ${wrong.length === 1 ? "isn't" : "aren't"} in the list.` };
    if (missing.length) return { status: 'partial', message: `Right so far, but ${missing.length} ${missing.length === 1 ? 'is' : 'are'} missing.` };
    return { status: 'correct', message: 'Correct! All of them.' };
  }
  // HCF / LCM: "12", or "HCF 12, LCM 360"
  const hcfM = /(?:hcf|gcf|gcd)\D*(\d+)/.exec(text);
  const lcmM = /lcm\D*(\d+)/.exec(text);
  const h = hcfM ? Number(hcfM[1]) : v.lcm === undefined ? nums[0] : v.hcf !== undefined && nums.length === 2 ? nums[0] : undefined;
  const l = lcmM ? Number(lcmM[1]) : v.hcf === undefined ? nums[0] : v.lcm !== undefined && nums.length === 2 ? nums[1] : undefined;
  const okH = v.hcf === undefined || h === v.hcf;
  const okL = v.lcm === undefined || l === v.lcm;
  if (okH && okL) return { status: 'correct', message: 'Correct!' };
  if (v.hcf !== undefined && v.lcm !== undefined && (okH || okL)) return { status: 'partial', message: okH ? 'The GCF is right; check the LCM.' : 'The LCM is right; check the GCF.' };
  // Mixed them up? Work both out from the numbers
  const realH = sol.numbers.reduce((a, b) => gcd(a, b));
  const realL = sol.numbers.reduce((a, b) => (a * b) / gcd(a, b));
  if (v.hcf !== undefined && h === realL) return { status: 'incorrect', message: "That's the LCM. The GCF is the biggest number that divides into both." };
  if (v.lcm !== undefined && l === realH) return { status: 'incorrect', message: "That's the GCF. The LCM is the smallest number both go into." };
  return { status: 'incorrect', message: 'Not quite. Use the Venn diagram.' };
}
