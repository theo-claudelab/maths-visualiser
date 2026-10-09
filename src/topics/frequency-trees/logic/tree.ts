import { Fraction } from '@/core/math/fraction';
import type { Step } from '@/core/steps/types';

/**
 * A two-level frequency tree:
 *
 *            ┌ b0c0      t0 = b0c0 + b1c0  (optional "in total" facts)
 *      ┌ b0 ─┤
 *      │     └ b0c1      t1 = b0c1 + b1c1
 * root ┤
 *      │     ┌ b1c0
 *      └ b1 ─┤
 *            └ b1c1
 */
export type NodeId = 'root' | 'b0' | 'b1' | 'b0c0' | 'b0c1' | 'b1c0' | 'b1c1' | 't0' | 't1';
export const TREE_NODES: NodeId[] = ['root', 'b0', 'b1', 'b0c0', 'b0c1', 'b1c0', 'b1c1'];

export interface TreeLabels {
  root: string;
  b0: string;
  b1: string;
  c0: string;
  c1: string;
}

export interface TreeInput {
  labels: TreeLabels;
  /** What the user typed in each box: "35", "3/5" (of the branch before), "40%", or blank. */
  values: Partial<Record<NodeId, string>>;
}

export const PARENT: Partial<Record<NodeId, NodeId>> = {
  b0: 'root',
  b1: 'root',
  b0c0: 'b0',
  b0c1: 'b0',
  b1c0: 'b1',
  b1c1: 'b1',
  t0: 'root',
  t1: 'root',
};

const SIBLING: Partial<Record<NodeId, NodeId>> = { b0: 'b1', b1: 'b0', b0c0: 'b0c1', b0c1: 'b0c0', b1c0: 'b1c1', b1c1: 'b1c0', t0: 't1', t1: 't0' };

/** Every "these parts add up to that total" relationship in the tree. */
const SUMS: { total: NodeId; parts: [NodeId, NodeId] }[] = [
  { total: 'root', parts: ['b0', 'b1'] },
  { total: 'b0', parts: ['b0c0', 'b0c1'] },
  { total: 'b1', parts: ['b1c0', 'b1c1'] },
  { total: 't0', parts: ['b0c0', 'b1c0'] },
  { total: 't1', parts: ['b0c1', 'b1c1'] },
  { total: 'root', parts: ['t0', 't1'] },
];

export type Entry = { kind: 'blank' } | { kind: 'count'; n: Fraction } | { kind: 'share'; f: Fraction; raw: string } | { kind: 'error'; message: string };

export function parseEntry(raw: string | undefined): Entry {
  const t = (raw ?? '').trim().replace(/\s+/g, '');
  if (!t || t === '?') return { kind: 'blank' };
  const pct = /^(\d+(?:\.\d+)?)%$/.exec(t);
  if (pct) return { kind: 'share', f: Fraction.parse(pct[1]).div(100), raw: `${pct[1]}\\%` };
  const fr = /^(\d+)\/(\d+)$/.exec(t);
  if (fr) {
    if (fr[2] === '0') return { kind: 'error', message: 'A fraction cannot have 0 on the bottom.' };
    const f = Fraction.of(BigInt(fr[1]), BigInt(fr[2]));
    return { kind: 'share', f, raw: `\\frac{${fr[1]}}{${fr[2]}}` };
  }
  if (/^\d+$/.test(t)) return { kind: 'count', n: Fraction.parse(t) };
  return { kind: 'error', message: `"${raw}" isn't a whole number, fraction or percentage.` };
}

export interface TreeStepInfo {
  /** The box this step fills in (if any). */
  fills?: NodeId;
  value?: Fraction;
  /** Boxes used to work it out, highlighted while the step is on screen. */
  uses: NodeId[];
}

export interface TreeSolution {
  steps: Step[];
  info: TreeStepInfo[];
  /** Values known at the start (from counts typed in). */
  given: Partial<Record<NodeId, Fraction>>;
  /** Every value worked out by the end. */
  values: Partial<Record<NodeId, Fraction>>;
  complete: boolean;
  problems: string[];
}

export function nodeName(id: NodeId, l: TreeLabels): string {
  switch (id) {
    case 'root':
      return `all the ${l.root}`;
    case 'b0':
      return l.b0;
    case 'b1':
      return l.b1;
    case 'b0c0':
      return `${l.b0} → ${l.c0}`;
    case 'b0c1':
      return `${l.b0} → ${l.c1}`;
    case 'b1c0':
      return `${l.b1} → ${l.c0}`;
    case 'b1c1':
      return `${l.b1} → ${l.c1}`;
    case 't0':
      return `${l.c0} in total`;
    case 't1':
      return `${l.c1} in total`;
  }
}

export function solveTree(input: TreeInput): TreeSolution {
  const { labels } = input;
  const known: Partial<Record<NodeId, Fraction>> = {};
  const shares: Partial<Record<NodeId, { f: Fraction; raw: string }>> = {};
  const problems: string[] = [];

  for (const id of [...TREE_NODES, 't0', 't1'] as NodeId[]) {
    const e = parseEntry(input.values[id]);
    if (e.kind === 'count') known[id] = e.n;
    else if (e.kind === 'share') {
      if (id === 'root') problems.push('The total at the start must be a number, not a fraction.');
      else shares[id] = { f: e.f, raw: e.raw };
    } else if (e.kind === 'error') problems.push(e.message);
  }
  const given = { ...known };
  const steps: Step[] = [];
  const info: TreeStepInfo[] = [];
  const name = (id: NodeId) => nodeName(id, labels);
  const fill = (id: NodeId, value: Fraction, uses: NodeId[], step: Step) => {
    known[id] = value;
    steps.push(step);
    info.push({ fills: id, value, uses });
  };

  for (let guard = 0; guard < 30; guard++) {
    let progressed = false;

    // 1. A share of something we know: "3/5 of 35"
    for (const [id, s] of Object.entries(shares) as [NodeId, { f: Fraction; raw: string }][]) {
      const parent = PARENT[id]!;
      if (known[id] || !known[parent]) continue;
      const value = s.f.mul(known[parent]!);
      fill(id, value, [parent], {
        title: `Work out ${s.raw.includes('%') ? `$${s.raw}$` : `$${s.raw}$`} of $${known[parent]!.toLatex()}$`,
        latex: `${s.raw} \\times ${known[parent]!.toLatex()} = ${value.toLatex()}`,
        explanation: `The ${s.raw.includes('%') ? 'percentage' : 'fraction'} on the **${name(id)}** branch is a share of the **${name(parent)}**, so multiply.`,
        hint: `"Of" means multiply. What is $${s.raw}$ of $${known[parent]!.toLatex()}$?`,
      });
      progressed = true;
      break;
    }
    if (progressed) continue;

    // 2. Parts add up to a total: find the one missing number
    for (const { total, parts } of SUMS) {
      const ids = [total, ...parts];
      const missing = ids.filter((i) => !known[i]);
      if (missing.length !== 1) continue;
      const m = missing[0];
      if (m === total) {
        const value = known[parts[0]]!.add(known[parts[1]]!);
        fill(m, value, parts, {
          title: `Find the number for **${name(m)}**`,
          latex: `${known[parts[0]]!.toLatex()} + ${known[parts[1]]!.toLatex()} = ${value.toLatex()}`,
          explanation: `The branches coming out of a box add up to that box, so add **${name(parts[0])}** and **${name(parts[1])}**.`,
          hint: 'Two branches split one group. If you know both branches, what is the group?',
        });
      } else {
        const other = parts[0] === m ? parts[1] : parts[0];
        const value = known[total]!.sub(known[other]!);
        fill(m, value, [total, other], {
          title: `Find the number for **${name(m)}**`,
          latex: `${known[total]!.toLatex()} - ${known[other]!.toLatex()} = ${value.toLatex()}`,
          explanation:
            total === 't0' || total === 't1'
              ? `In total, ${known[total]!.toLatex()} are **${name(total).replace(' in total', '')}**. Take away the **${name(other)}** to find the rest.`
              : `**${name(m)}** and **${name(other)}** make up **${name(total)}**, so subtract.`,
          hint: 'The two branches add up to the box they come from. Which one is missing?',
        });
      }
      progressed = true;
      break;
    }
    if (progressed) continue;

    // 3. A branch is a share and its sibling is known: the sibling is the rest (1 − f), so work back to the total
    for (const [id, s] of Object.entries(shares) as [NodeId, { f: Fraction; raw: string }][]) {
      const parent = PARENT[id]!;
      const sib = SIBLING[id]!;
      if (known[parent] || known[id] || !known[sib] || s.f.gte(1)) continue;
      const rest = Fraction.ONE.sub(s.f);
      const value = known[sib]!.div(rest);
      fill(parent, value, [sib], {
        title: `Work backwards to find **${name(parent)}**`,
        latex: `${rest.toLatex()} \\text{ of the total} = ${known[sib]!.toLatex()} \\;\\Rightarrow\\; ${known[sib]!.toLatex()} \\div ${rest.toLatex()} = ${value.toLatex()}`,
        explanation: `If $${s.f.toLatex()}$ are **${name(id)}**, the other $${rest.toLatex()}$ are **${name(sib)}**. So $${rest.toLatex()}$ of the total is $${known[sib]!.toLatex()}$.`,
        hint: `What fraction is left for the other branch?`,
        tone: 'key',
      });
      progressed = true;
      break;
    }
    if (!progressed) break;
  }

  // Sanity checks: totals that disagree, negatives, non-whole numbers
  for (const { total, parts } of SUMS) {
    const [a, b, t] = [known[parts[0]], known[parts[1]], known[total]];
    if (a && b && t && !a.add(b).eq(t)) {
      problems.push(`${name(parts[0])} + ${name(parts[1])} = ${a.add(b)}, but ${name(total)} is ${t}. Check the numbers.`);
    }
  }
  for (const [id, v] of Object.entries(known) as [NodeId, Fraction][]) {
    if (v.isNegative()) problems.push(`${name(id)} comes out negative (${v}), so some numbers don't fit together.`);
    else if (!v.isInteger()) problems.push(`${name(id)} comes out as ${v}, which isn't a whole number. Check the fractions.`);
  }

  const missing = TREE_NODES.filter((id) => !known[id]);
  if (problems.length) {
    steps.push({ title: 'Something does not add up', explanation: problems[0], tone: 'warning' });
    info.push({ uses: [] });
  } else if (missing.length) {
    steps.push({
      title: 'Not enough information',
      explanation: `I can't work out ${missing.map((m) => `**${name(m)}**`).join(', ')} from what's given. Add another number.`,
      tone: 'warning',
    });
    info.push({ uses: [] });
  } else if (steps.length) {
    steps.push({ title: 'The tree is complete', explanation: 'Check: the two branches from each box always add up to that box.', tone: 'result' });
    info.push({ uses: [] });
  }

  return { steps, info, given, values: known, complete: missing.length === 0 && !problems.length, problems };
}

/** The values on screen after `revealed` steps. */
export function valuesAfter(sol: TreeSolution, revealed: number): Partial<Record<NodeId, Fraction>> {
  const out = { ...sol.given };
  sol.info.slice(0, revealed).forEach((i) => {
    if (i.fills && i.value) out[i.fills] = i.value;
  });
  return out;
}

export const emptyTree = (): TreeInput => ({
  labels: { root: 'people', b0: 'A', b1: 'B', c0: 'X', c1: 'Y' },
  values: {},
});
