import type { Node } from '@/core/math/ast';
import { Fraction } from '@/core/math/fraction';
import { nodeToLatex } from '@/core/math/latex';
import { evaluate } from '@/core/math/linear';
import { ParseError, parseExpression } from '@/core/math/parser';
import { termTex } from '@/core/math/poly';
import type { CheckResult, Line, Step } from '@/core/steps/types';

export class SequenceError extends Error {
  name = 'SequenceError';
}

export type Pattern = 'linear' | 'quadratic' | 'geometric' | 'fibonacci' | 'rule';
export type Ask = 'nth' | 'next' | 'kth' | 'contains' | 'first';

/** One row of the difference table: values sit between the cells of the row above when `offset` is set. */
export interface Row {
  label: string;
  values: string[];
  offset?: boolean;
  /** Step index at which this row appears. */
  at: number;
  tone?: 'diff' | 'second' | 'compare' | 'left' | 'next';
  /** Start this many cells in (e.g. under the 3rd term). */
  shift?: number;
  /** Cells from here on are new terms, shown from step `newAt`. */
  newFrom?: number;
  newAt?: number;
}

export interface SequenceSolution {
  pattern: Pattern;
  ask: Ask;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  rows: Row[];
  /** The nth term as a function, for checking and for more terms. */
  term: (n: number) => Fraction;
  nthTex?: string;
  /** What the answer is, for checking. */
  expected: { kind: 'expr' } | { kind: 'numbers'; values: Fraction[] } | { kind: 'contains'; yes: boolean; position?: number };
}

const n = (f: Fraction) => f.toLatex({ decimals: true });
const signed = (f: Fraction) => (f.isNegative() ? `-${n(f.abs())}` : `+${n(f)}`);
const diffs = (xs: Fraction[]) => xs.slice(1).map((x, i) => x.sub(xs[i]));
const allSame = (xs: Fraction[]) => xs.length > 0 && xs.every((x) => x.eq(xs[0]));
const ORD = (k: number) => `${k}${k % 100 >= 11 && k % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][k % 10] ?? 'th')}`;
const WORD_NUM: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

// ─── Reading ────────────────────────────────────────────────────────────────

export interface SequenceRequest {
  terms?: Fraction[];
  rule?: Node;
  ask: Ask;
  k?: number;
  target?: Fraction;
  count: number;
}

const LIST = /(-?\d+(?:\.\d+)?)(?:\s*,\s*-?\d+(?:\.\d+)?){2,}(?:\s*,?\s*(?:\.{3}|…))?/;

export function readSequence(input: string): SequenceRequest | null {
  const t = input.toLowerCase().replace(/[−–]/g, '-').replace(/\s+/g, ' ').trim();
  const keyword = /\bsequences?\b|\bnth\b|\bn-?th\b|\bterms?\b|\bnext\b|\bpattern\b|\.{3}|…/.test(t);
  const listM = LIST.exec(t);
  // A rule in n: "4n - 1", "n² + 3", "2 × 3^(n-1)". Blank out words so letters in them don't count.
  const ruleText = t
    .replace(/\b(?:\d+(?:st|nd|rd|th))\b/g, '|')
    .replace(/\b[a-z]{2,}\b/g, '|')
    .split(/[|,:;?]/)
    .map((s) => s.trim())
    .find((s) => /(?:^|[^a-z])n(?:$|[^a-z])/.test(s) && /^[-+\d\sn²³^().*/×]+$/.test(s) && !/^-?\d+$/.test(s));
  if (!keyword) {
    // A bare list only counts with a trailing "…" (otherwise it's data for frequency tables)
    if (!listM || !/\.{3}|…/.test(listM[0])) return null;
  }
  if (!listM && !ruleText) return null;

  const k = /\b(\d+)(?:st|nd|rd|th)\s+term\b/.exec(t)?.[1];
  const target = /\bis\s+(-?\d+(?:\.\d+)?)\s+(?:in|a term|a member|part|one of)\b/.exec(t)?.[1] ?? /\b(-?\d+(?:\.\d+)?)\s+(?:is\s+)?(?:in|a term of)\s+(?:the|this)\s+sequence/.exec(t)?.[1];
  const countM = /\b(?:next|first)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+terms?\b/.exec(t);
  const count = countM ? (WORD_NUM[countM[1]] ?? Number(countM[1])) : /\bnext\s+term\b/.test(t) ? 1 : 0;
  const ask: Ask = target ? 'contains' : k ? 'kth' : /\bnext\b/.test(t) ? 'next' : /\bfirst\b/.test(t) || (!listM && !/\bnth\b/.test(t)) ? 'first' : 'nth';

  let rule: Node | undefined;
  if (ruleText && (!listM || /\bnth term (?:is|=)|rule (?:is|=)|terms? of/.test(t))) {
    try {
      rule = parseExpression(ruleText.replace(/×/g, '*'));
    } catch (e) {
      if (e instanceof ParseError) throw new SequenceError(`I couldn't read the rule "${ruleText}".`);
      throw e;
    }
  }
  const terms =
    listM && !rule
      ? listM[0]
          .replace(/\.{3}|…/g, '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => Fraction.parse(s))
      : undefined;
  if (!terms && !rule) return null;
  if (terms && terms.length < 3) throw new SequenceError('Give at least three terms, like "3, 7, 11, 15".');
  return {
    terms,
    rule,
    ask,
    k: k ? Number(k) : undefined,
    target: target ? Fraction.parse(target) : undefined,
    count: count || (ask === 'first' ? 5 : 2),
  };
}

// ─── Solving ────────────────────────────────────────────────────────────────

export function solveSequence(input: string): SequenceSolution {
  const req = readSequence(input);
  if (!req) throw new SequenceError('Try "nth term of 3, 7, 11, 15" or "first 5 terms of 4n − 1".');
  return req.rule ? fromRule(req, req.rule) : fromTerms(req, req.terms!);
}

function fromTerms(req: SequenceRequest, terms: Fraction[]): SequenceSolution {
  const start: Line = [{ id: 'q', tex: terms.map(n).join(',\\; ') + ',\\; \\ldots' }];
  const steps: Step[] = [];
  const rows: Row[] = [{ label: 'term', values: terms.map(n), at: -1 }];
  const d1 = diffs(terms);
  const d2 = diffs(d1);
  let pattern: Pattern;
  let term: (k: number) => Fraction;
  let nthTex: string | undefined;

  if (allSame(d1)) {
    // Linear: dn + c
    pattern = 'linear';
    const d = d1[0];
    const c = terms[0].sub(d);
    term = (k) => d.mul(k).add(c);
    // Falling sequences read better constant first: 23 − 3n
    nthTex = d.isNegative() && c.gt(0) ? `${n(c)} ${termTex(d, 1, 'n', false)}` : [termTex(d, 1, 'n', true), c.isZero() ? '' : termTex(c, 0, 'n', d.isZero())].join(' ').trim() || '0';
    rows.push({
      label: 'difference',
      values: d1.map(signed),
      offset: true,
      at: 0,
      tone: 'diff',
    });
    steps.push({
      title: `Find the difference: it goes ${d.isNegative() ? 'down' : 'up'} by $${n(d.abs())}$ each time`,
      latex: `\\text{difference} = ${n(d)}`,
      explanation: `The gap between each term and the next is always $${n(d)}$, so this is a **linear** (arithmetic) sequence.`,
      hint: 'What do you add each time?',
      tone: 'key',
    });
    if (req.ask === 'nth' || req.ask === 'kth' || req.ask === 'contains') {
      const times = terms.map((_, i) => d.mul(i + 1));
      rows.push({
        label: `${termTex(d, 1, 'n', true)}`,
        values: times.map(n),
        at: 1,
        tone: 'compare',
      });
      steps.push({
        title: `Compare it with the $${n(d)}$ times table: $${termTex(d, 1, 'n', true)}$`,
        latex: `${termTex(d, 1, 'n', true)}: \\; ${times.map(n).join(',\\; ')}`,
        explanation: `Going up in $${n(d)}$s means it's linked to the $${n(d)}$ times table, so the nth term starts with $${termTex(d, 1, 'n', true)}$.`,
        hint: `Write out the ${n(d)} times table underneath.`,
      });
      rows.push({
        label: 'adjust',
        values: terms.map(() => signed(c)),
        at: 2,
        tone: 'left',
      });
      steps.push({
        title: c.isZero() ? 'Nothing to adjust' : `Each term is $${n(c.abs())}$ ${c.isNegative() ? 'less' : 'more'} than that`,
        frames: [[{ id: 'q', tex: `\\text{nth term} = ${nthTex}`, tone: 'new' }]],
        latex: `\\text{nth term} = ${nthTex}`,
        explanation: c.isZero()
          ? 'The terms are exactly the times table.'
          : `$${n(terms[0])} = ${n(d)} ${signed(c).replace(/^\+/, '+ ').replace(/^-/, '- ')}$, and the same for every term, so ${c.isNegative() ? 'take away' : 'add'} $${n(c.abs())}$.`,
        hint: `How far is each term from the ${n(d)} times table?`,
        tone: 'key',
      });
      steps.push({
        title: 'Check with the first term',
        latex: `n = 1: \\; ${nthTex.replace(/n/g, '(1)').replace(/(\d)\(1\)/g, '$1 \\times 1')} = ${n(term(1))} \\;\\checkmark`,
        explanation: `It gives $${n(terms[0])}$, the first term. It's worth checking another, too: $n = 2$ gives $${n(term(2))}$.`,
      });
    }
  } else if (terms.length >= 4 && allSame(d2) && !d2[0].isZero()) {
    // Quadratic: an² + bn + c, with a = second difference ÷ 2
    pattern = 'quadratic';
    const a = d2[0].div(2);
    const sq = terms.map((_, i) => a.mul((i + 1) ** 2));
    const left = terms.map((x, i) => x.sub(sq[i]));
    const b = left[1].sub(left[0]);
    const c = left[0].sub(b);
    term = (k) =>
      a
        .mul(k * k)
        .add(b.mul(k))
        .add(c);
    nthTex = [termTex(a, 2, 'n', true), b.isZero() ? '' : termTex(b, 1, 'n', false), c.isZero() ? '' : termTex(c, 0, 'n', false)].filter(Boolean).join(' ');
    const linTex = [b.isZero() ? '' : termTex(b, 1, 'n', true), c.isZero() ? '' : termTex(c, 0, 'n', b.isZero())].filter(Boolean).join(' ') || '0';
    rows.push({
      label: '1st difference',
      values: d1.map(signed),
      offset: true,
      at: 0,
      tone: 'diff',
    });
    rows.push({
      label: '2nd difference',
      values: d2.map(signed),
      offset: true,
      at: 1,
      tone: 'second',
    });
    steps.push({
      title: "Find the differences: they aren't the same",
      latex: `\\text{1st differences: } ${d1.map(n).join(',\\; ')}`,
      explanation: 'The gaps change, so it isn’t linear. Look at how the gaps themselves change.',
      hint: 'Work out the gaps, then the gaps between those.',
    });
    steps.push({
      title: `The second difference is always $${n(d2[0])}$: it's quadratic`,
      latex: `\\text{2nd difference} = ${n(d2[0])} \\;\\Rightarrow\\; ${n(d2[0])} \\div 2 = ${n(a)}, \\text{ so } ${termTex(a, 2, 'n', true)}`,
      explanation: `A constant second difference means an $n^2$ term. Its number is **half** the second difference: $${n(d2[0])} \\div 2 = ${n(a)}$.`,
      hint: 'Halve the second difference.',
      tone: 'key',
    });
    rows.push({
      label: termTex(a, 2, 'n', true),
      values: sq.map(n),
      at: 2,
      tone: 'compare',
    });
    rows.push({
      label: 'what’s left',
      values: left.map(n),
      at: 2,
      tone: 'left',
    });
    steps.push({
      title: `Take away $${termTex(a, 2, 'n', true)}$ from each term`,
      latex: `${left.map(n).join(',\\; ')} \\;\\Rightarrow\\; ${linTex}`,
      explanation: `What's left is a linear sequence: ${allSame([left[0]]) ? '' : ''}it goes up by $${n(b)}$, so it's $${linTex}$.`,
      hint: `Subtract ${termTex(a, 2, 'n', true)} and find the nth term of what's left.`,
    });
    steps.push({
      title: 'Put the two parts together',
      frames: [[{ id: 'q', tex: `\\text{nth term} = ${nthTex}`, tone: 'new' }]],
      latex: `\\text{nth term} = ${nthTex}`,
      explanation: `Check: $n = 1$ gives $${n(term(1))}$ ✓, $n = 2$ gives $${n(term(2))}$ ✓.`,
      tone: 'key',
    });
  } else if (terms.every((x) => !x.isZero()) && allSame(terms.slice(1).map((x, i) => x.div(terms[i])))) {
    // Geometric: a × r^(n−1)
    pattern = 'geometric';
    const r = terms[1].div(terms[0]);
    const a = terms[0];
    term = (k) => a.mul(r.pow(k - 1));
    const rTex = r.isNegative() || !r.isInteger() ? `\\left(${n(r)}\\right)` : n(r);
    nthTex = `${a.eq(1) ? '' : `${n(a)} \\times `}${rTex}^{n-1}`;
    rows.push({
      label: 'multiply by',
      values: terms.slice(1).map(() => `\\times ${n(r)}`),
      offset: true,
      at: 0,
      tone: 'diff',
    });
    steps.push({
      title: `Each term is multiplied by $${n(r)}$`,
      latex: `\\text{ratio} = ${n(terms[1])} \\div ${n(terms[0])} = ${n(r)}`,
      explanation: `The differences aren't the same, but dividing each term by the one before always gives $${n(r)}$. This is a **geometric** sequence.`,
      hint: 'Divide a term by the one before it.',
      tone: 'key',
    });
    if (req.ask === 'nth' || req.ask === 'kth' || req.ask === 'contains')
      steps.push({
        title: 'Write the nth term',
        frames: [[{ id: 'q', tex: `\\text{nth term} = ${nthTex}`, tone: 'new' }]],
        latex: `\\text{nth term} = ${nthTex}`,
        explanation: `Start at $${n(a)}$ and multiply by $${n(r)}$ once for each step after the first: that's $n - 1$ times.`,
        hint: 'First term × ratio to the power n − 1.',
      });
  } else if (terms.slice(2).every((x, i) => x.eq(terms[i].add(terms[i + 1])))) {
    pattern = 'fibonacci';
    const memo = [...terms];
    term = (k) => {
      while (memo.length < k) memo.push(memo[memo.length - 1].add(memo[memo.length - 2]));
      return memo[k - 1];
    };
    rows.push({
      label: 'add the two before',
      values: terms.slice(2).map((_, i) => `${n(terms[i])}+${n(terms[i + 1])}`),
      at: 0,
      tone: 'diff', shift: 2,
    });
    steps.push({
      title: 'Each term is the two before it added together',
      latex: terms
        .slice(2, 5)
        .map((x, i) => `${n(terms[i])} + ${n(terms[i + 1])} = ${n(x)}`)
        .join(',\\quad '),
      explanation: 'This is a **Fibonacci-type** sequence. There’s no simple nth term to find, but you can keep it going.',
      tone: 'key',
    });
    if (req.ask === 'nth') req = { ...req, ask: 'next' };
  } else {
    throw new SequenceError(
      d2.length && !allSame(d2) ? "I can't find a pattern: the differences, second differences and ratios all change. Check the terms?" : "I can't find a pattern in those terms. Give a few more?",
    );
  }
  return finish(req, pattern, terms, term, nthTex, start, steps, rows);
}

function fromRule(req: SequenceRequest, rule: Node): SequenceSolution {
  const ruleTex = nodeToLatex(rule);
  const term = (k: number) => {
    try {
      return evaluate(rule, { n: Fraction.of(k) });
    } catch {
      throw new SequenceError('The rule should only use n, like "4n − 1" or "n² + 3".');
    }
  };
  term(1);
  const start: Line = [{ id: 'q', tex: `\\text{nth term} = ${ruleTex}` }];
  const steps: Step[] = [];
  const rows: Row[] = [];
  const shown = Math.max(req.ask === 'first' ? req.count : 5, 3);
  const terms = Array.from({ length: shown }, (_, i) => term(i + 1));
  if (req.ask === 'first') {
    terms.forEach((x, i) =>
      steps.push({
        title: `$n = ${i + 1}$`,
        latex: `${ruleTex.replace(/\bn\b|n(?=[\^+\-\s}]|$)/g, `(${i + 1})`)} = ${n(x)}`,
        explanation: i === 0 ? 'Put $n = 1$ in for the 1st term, $n = 2$ for the 2nd, and so on.' : undefined,
        hint: i === 0 ? 'Swap n for 1.' : undefined,
      }),
    );
    rows.push({ label: 'n', values: terms.map((_, i) => `${i + 1}`), at: -1 }, { label: 'term', values: terms.map(n), at: 0, tone: 'next' });
    const answer = terms.map(n).join(',\\; ');
    steps.push({ title: 'Answer', latex: answer, tone: 'result' });
    return {
      pattern: 'rule',
      ask: 'first',
      question: `\\text{First ${shown} terms of } ${ruleTex}`,
      start,
      steps,
      answer,
      rows,
      term,
      nthTex: ruleTex,
      expected: { kind: 'numbers', values: terms },
    };
  }
  rows.push({ label: 'term', values: terms.map(n), at: -1 });
  return finish(req, 'rule', terms, term, ruleTex, start, steps, rows);
}

/** The bit every question shares: answer what was asked (nth term, next terms, a term, whether a number is in it). */
function finish(req: SequenceRequest, pattern: Pattern, terms: Fraction[], term: (k: number) => Fraction, nthTex: string | undefined, start: Line, steps: Step[], rows: Row[]): SequenceSolution {
  const question = start[0].tex;
  const at = () => steps.length;
  if (req.ask === 'next' || (req.ask === 'nth' && !nthTex)) {
    const next = Array.from({ length: req.count }, (_, i) => term(terms.length + i + 1));
    rows[0] = {
      ...rows[0],
      values: [...rows[0].values, ...next.map(n)],
      newFrom: rows[0].values.length,
      newAt: steps.length,
    };
    steps.push({
      title: `The next ${req.count === 1 ? 'term' : `${req.count} terms`}`,
      frames: [
        [
          {
            id: 'q',
            tex: [...terms, ...next].map(n).join(',\\; '),
            tone: 'new',
          },
        ],
      ],
      latex: next.map(n).join(',\\; '),
      explanation:
        pattern === 'linear'
          ? 'Keep adding the difference.'
          : pattern === 'quadratic'
            ? 'Keep the second difference going: it tells you the next first difference.'
            : pattern === 'geometric'
              ? 'Keep multiplying by the ratio.'
              : pattern === 'fibonacci'
                ? 'Keep adding the last two terms.'
                : 'Use the rule.',
      hint: 'Continue the pattern.',
    });
    const answer = next.map(n).join(',\\; ');
    steps.push({ title: 'Answer', latex: answer, tone: 'result' });
    return {
      pattern,
      ask: 'next',
      question,
      start,
      steps,
      answer,
      rows,
      term,
      nthTex,
      expected: { kind: 'numbers', values: next },
    };
  }
  if (req.ask === 'kth' && req.k) {
    const k = req.k;
    const v = term(k);
    steps.push({
      title: `Put $n = ${k}$ into the nth term`,
      frames: [[{ id: 'q', tex: `\\text{${ORD(k)} term} = ${n(v)}`, tone: 'new' }]],
      latex: `${nthTex!.replace(/\bn\b|n(?=[\^+\-\s}]|$)/g, `(${k})`)} = ${n(v)}`,
      explanation: `The ${ORD(k)} term is when $n = ${k}$. (Much quicker than writing out ${k} terms!)`,
      hint: `Swap n for ${k}.`,
      tone: 'key',
    });
    const answer = `\\text{${ORD(k)} term} = ${n(v)}`;
    steps.push({ title: 'Answer', latex: answer, tone: 'result' });
    void at;
    return {
      pattern,
      ask: 'kth',
      question,
      start,
      steps,
      answer,
      rows,
      term,
      nthTex,
      expected: { kind: 'numbers', values: [v] },
    };
  }
  if (req.ask === 'contains' && req.target) {
    const x = req.target;
    let position: number | undefined;
    let tex: string;
    let why: string;
    if (pattern === 'linear' || (pattern === 'rule' && isLinear(term))) {
      const d = term(2).sub(term(1));
      const c = term(1).sub(d);
      const k = x.sub(c).div(d);
      position = k.isInteger() && k.gte(1) ? Number(k.n) : undefined;
      tex = `${nthTex} = ${n(x)} \\;\\Rightarrow\\; n = ${n(k)}`;
      why = position ? `$n$ comes out as a whole number, so ${n(x)} is the ${ORD(position)} term.` : `$n$ isn't a positive whole number, so no term equals $${n(x)}$.`;
    } else {
      // Step through the terms until they pass the number
      const up = term(5).gt(term(4));
      let k = 1;
      while (k < 100000 && (up ? term(k).lt(x) : term(k).gt(x))) k++;
      position = term(k).eq(x) ? k : undefined;
      tex = position ? `\\text{${ORD(k)} term} = ${n(x)}` : `\\text{${ORD(k - 1)} term} = ${n(term(k - 1))}, \\; \\text{${ORD(k)} term} = ${n(term(k))}`;
      why = position ? `The ${ORD(k)} term is exactly $${n(x)}$.` : `It jumps from $${n(term(k - 1))}$ to $${n(term(k))}$, straight past $${n(x)}$.`;
    }
    steps.push({
      title: `Set the nth term equal to $${n(x)}$`,
      latex: tex,
      explanation: why,
      hint: 'Solve nth term = the number. Is n a whole number?',
      tone: 'key',
    });
    const answer = position ? `\\text{Yes: } ${n(x)} \\text{ is the ${ORD(position)} term}` : `\\text{No: } ${n(x)} \\text{ is not in the sequence}`;
    steps.push({ title: 'Answer', latex: answer, tone: 'result' });
    return {
      pattern,
      ask: 'contains',
      question,
      start,
      steps,
      answer,
      rows,
      term,
      nthTex,
      expected: { kind: 'contains', yes: !!position, position },
    };
  }
  const answer = `\\text{nth term} = ${nthTex}`;
  steps.push({
    title: 'Answer',
    latex: answer,
    explanation: `For more terms, put $n = ${terms.length + 1}, ${terms.length + 2}, \\ldots$ into it: $${n(term(terms.length + 1))}, ${n(term(terms.length + 2))}, \\ldots$`,
    tone: 'result',
  });
  return {
    pattern,
    ask: 'nth',
    question,
    start,
    steps,
    answer,
    rows,
    term,
    nthTex,
    expected: { kind: 'expr' },
  };
}

const isLinear = (term: (k: number) => Fraction) =>
  term(3)
    .sub(term(2))
    .eq(term(2).sub(term(1))) &&
  term(5)
    .sub(term(4))
    .eq(term(2).sub(term(1)));

// ─── Checking ───────────────────────────────────────────────────────────────

export function checkSequence(input: string, sol: SequenceSolution): CheckResult {
  const t = input.toLowerCase().replace(/[−–]/g, '-').trim();
  if (!t) return { status: 'invalid', message: 'Type your answer first.' };
  const e = sol.expected;
  if (e.kind === 'contains') {
    const yes = /\byes\b|\bis\b(?! not)|\bit is\b/.test(t) && !/\bno\b|\bnot\b/.test(t);
    const no = /\bno\b|\bnot\b/.test(t);
    if (!yes && !no)
      return {
        status: 'invalid',
        message: 'Answer yes or no (and which term, if yes).',
      };
    if (yes !== e.yes)
      return {
        status: 'incorrect',
        message: 'Not quite. Set the nth term equal to the number and solve for n.',
      };
    if (e.yes) {
      const pos = /\d+/.exec(t.replace(/^.*?\b(?:yes|is)\b/, ''))?.[0];
      if (pos && Number(pos) !== e.position)
        return {
          status: 'partial',
          message: `Yes is right, but it's the ${ORD(e.position!)} term.`,
        };
    }
    return { status: 'correct', message: 'Correct!' };
  }
  if (e.kind === 'numbers') {
    const got = [...t.matchAll(/-?\d+(?:\.\d+)?(?:\s*\/\s*\d+)?/g)].map((m) =>
      m[0].includes('/') ? Fraction.parse(m[0].split('/')[0]).div(Fraction.parse(m[0].split('/')[1])) : Fraction.parse(m[0]),
    );
    if (!got.length) return { status: 'invalid', message: 'Type the number(s).' };
    const right = e.values.filter((v, i) => got[i]?.eq(v)).length;
    if (right === e.values.length) return { status: 'correct', message: 'Correct!' };
    if (right)
      return {
        status: 'partial',
        message: `The first ${right} ${right === 1 ? 'is' : 'are'} right.`,
      };
    return { status: 'incorrect', message: 'Not quite. Check the pattern.' };
  }
  // An nth term: compare values for n = 1…6
  let node: Node;
  try {
    node = parseExpression(t.replace(/^(?:nth term|t_?n|u_?n)\s*=\s*/, '').replace(/×/g, '*'));
  } catch {
    return {
      status: 'invalid',
      message: 'Write it in terms of n, like 4n - 1.',
    };
  }
  try {
    const same = [1, 2, 3, 4, 5, 6].every((k) => evaluate(node, { n: Fraction.of(k) }).eq(sol.term(k)));
    if (same) return { status: 'correct', message: 'Correct!' };
    const first = evaluate(node, { n: Fraction.of(1) });
    const step = evaluate(node, { n: Fraction.of(2) }).sub(first);
    if (sol.pattern === 'linear' && step.eq(sol.term(2).sub(sol.term(1))))
      return {
        status: 'partial',
        message: 'The number in front of n is right. Check the number on the end with n = 1.',
      };
    return {
      status: 'incorrect',
      message: 'Not quite. Try n = 1 in your answer: it should give the first term.',
    };
  } catch {
    return {
      status: 'invalid',
      message: 'Write it in terms of n, like 4n - 1.',
    };
  }
}
