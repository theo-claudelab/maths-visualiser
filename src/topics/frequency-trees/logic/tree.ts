import { Fraction } from '@/core/math/fraction';
import type { Step } from '@/core/steps/types';

/**
 * A frequency tree with any number of levels and any number of branches at each level.
 *
 *                 ┌ walk
 *        ┌ boys ──┼ bus        Every box splits into one branch per category of the next level.
 *        │        └ car        Boxes are named by their path: "0" is boys, "0-2" is boys → car.
 *  80 ───┤
 *        │        ┌ walk       The last level also has "in total" boxes (t0, t1, …):
 *        └ girls ─┼ bus        t0 = boys → walk + girls → walk, and so on.
 *                 └ car
 */
export type NodeId = string;
export const ROOT = 'root';
export const MAX_LEVELS = 3;
export const MAX_BRANCHES = 6;

export interface TreeInput {
  /** What the whole group is called, e.g. "people". */
  root: string;
  /** The categories at each level: [["boys", "girls"], ["walk", "bus", "car"]]. */
  levels: string[][];
  /** What was typed in each box: "35", "3/5" (of the box before), "40%", or blank. */
  values: Record<NodeId, string>;
}

/** Every box in the tree, level by level: root, then 0, 1, then 0-0, 0-1, 1-0, 1-1… */
export function treeNodes(t: Pick<TreeInput, 'levels'>): NodeId[] {
  const out: NodeId[] = [ROOT];
  let layer: number[][] = [[]];
  for (const cats of t.levels) {
    layer = layer.flatMap((p) => cats.map((_, i) => [...p, i]));
    out.push(...layer.map((p) => p.join('-')));
  }
  return out;
}

export const totalIds = (t: Pick<TreeInput, 'levels'>): NodeId[] => (t.levels.length > 1 ? t.levels[t.levels.length - 1].map((_, j) => `t${j}`) : []);

const pathOf = (id: NodeId): number[] => (id === ROOT ? [] : id.split('-').map(Number));
export const depthOf = (id: NodeId) => (id.startsWith('t') ? -1 : pathOf(id).length);

export function parentOf(id: NodeId): NodeId {
  if (id.startsWith('t')) return ROOT;
  const p = pathOf(id);
  return p.length <= 1 ? ROOT : p.slice(0, -1).join('-');
}

export function childrenOf(t: Pick<TreeInput, 'levels'>, id: NodeId): NodeId[] {
  const p = pathOf(id);
  const cats = t.levels[p.length];
  return cats ? cats.map((_, i) => [...p, i].join('-')) : [];
}

/** The category label shown in a box ("walk"), or the root name. */
export function labelOf(t: TreeInput, id: NodeId): string {
  if (id === ROOT) return t.root;
  if (id.startsWith('t')) return t.levels[t.levels.length - 1][Number(id.slice(1))] ?? '';
  const p = pathOf(id);
  return t.levels[p.length - 1][p[p.length - 1]] ?? '';
}

/** A box's full name for explanations: "boys → walk", "all the people", "walk in total". */
export function nodeName(t: TreeInput, id: NodeId): string {
  if (id === ROOT) return `all the ${t.root}`;
  if (id.startsWith('t')) return `${labelOf(t, id)} in total`;
  return pathOf(id)
    .map((i, d) => t.levels[d][i])
    .join(' → ');
}

/** Every "these parts add up to that total" relationship in the tree. */
export function sums(t: Pick<TreeInput, 'levels'>): { total: NodeId; parts: NodeId[] }[] {
  const out: { total: NodeId; parts: NodeId[] }[] = [];
  for (const id of treeNodes(t)) {
    const kids = childrenOf(t, id);
    if (kids.length) out.push({ total: id, parts: kids });
  }
  const totals = totalIds(t);
  if (totals.length) {
    const leaves = treeNodes(t).filter((id) => id !== ROOT && pathOf(id).length === t.levels.length);
    totals.forEach((tid, j) => out.push({ total: tid, parts: leaves.filter((l) => pathOf(l).at(-1) === j) }));
    out.push({ total: ROOT, parts: totals });
  }
  return out;
}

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
  given: Record<NodeId, Fraction>;
  /** Every value worked out by the end. */
  values: Record<NodeId, Fraction>;
  complete: boolean;
  problems: string[];
}

const plus = (xs: Fraction[]) => xs.map((x) => x.toLatex()).join(' + ');

export function solveTree(input: TreeInput): TreeSolution {
  const nodes = treeNodes(input);
  const totals = totalIds(input);
  const relations = sums(input);
  const known: Record<NodeId, Fraction> = {};
  const shares: Record<NodeId, { f: Fraction; raw: string }> = {};
  const problems: string[] = [];

  for (const id of [...nodes, ...totals]) {
    const e = parseEntry(input.values[id]);
    if (e.kind === 'count') known[id] = e.n;
    else if (e.kind === 'share') {
      if (id === ROOT) problems.push('The total at the start must be a number, not a fraction.');
      else shares[id] = { f: e.f, raw: e.raw };
    } else if (e.kind === 'error') problems.push(e.message);
  }
  const given = { ...known };
  const steps: Step[] = [];
  const info: TreeStepInfo[] = [];
  const name = (id: NodeId) => nodeName(input, id);
  const fill = (id: NodeId, value: Fraction, uses: NodeId[], step: Step) => {
    known[id] = value;
    steps.push(step);
    info.push({ fills: id, value, uses });
  };

  for (let guard = 0; guard < 200; guard++) {
    let progressed = false;

    // 1. A share of something we know: "3/5 of 35"
    for (const [id, s] of Object.entries(shares)) {
      const parent = parentOf(id);
      if (known[id] || !known[parent]) continue;
      const value = s.f.mul(known[parent]);
      const pct = s.raw.includes('%');
      fill(id, value, [parent], {
        title: `Work out $${s.raw}$ of $${known[parent].toLatex()}$`,
        latex: `${s.raw} \\times ${known[parent].toLatex()} = ${value.toLatex()}`,
        explanation: `The ${pct ? 'percentage' : 'fraction'} on the **${name(id)}** branch is a share of **${name(parent)}**, so multiply.`,
        hint: `"Of" means multiply. What is $${s.raw}$ of $${known[parent].toLatex()}$?`,
      });
      progressed = true;
      break;
    }
    if (progressed) continue;

    // 2. Parts add up to a total: find the one missing number
    for (const { total, parts } of relations) {
      const missing = [total, ...parts].filter((i) => !known[i]);
      if (missing.length !== 1) continue;
      const m = missing[0];
      if (m === total) {
        const value = parts.reduce((a, p) => a.add(known[p]), Fraction.ZERO);
        fill(m, value, parts, {
          title: `Find the number for **${name(m)}**`,
          latex: `${plus(parts.map((p) => known[p]))} = ${value.toLatex()}`,
          explanation: `The branches coming out of a box add up to that box, so add ${parts.map((p) => `**${name(p)}**`).join(parts.length > 2 ? ', ' : ' and ')}.`,
          hint: 'The branches split one group. If you know all of them, what is the group?',
        });
      } else {
        const others = parts.filter((p) => p !== m);
        const value = others.reduce((a, p) => a.sub(known[p]), known[total]);
        fill(m, value, [total, ...others], {
          title: `Find the number for **${name(m)}**`,
          latex: `${known[total].toLatex()} - ${others.map((p) => known[p].toLatex()).join(' - ')} = ${value.toLatex()}`,
          explanation: total.startsWith('t')
            ? `In total, ${known[total].toLatex()} are **${labelOf(input, total)}**. Take away the others to find the rest.`
            : `The branches out of **${name(total)}** add up to it, so take away the ones you know.`,
          hint: 'The branches add up to the box they come from. Which one is missing?',
        });
      }
      progressed = true;
      break;
    }
    if (progressed) continue;

    // 3. Work back to an unknown total: the known branches are the share left over by the fraction branches
    for (const { total, parts } of relations) {
      if (known[total] || total.startsWith('t')) continue;
      const unknown = parts.filter((p) => !known[p]);
      const counted = parts.filter((p) => known[p]);
      if (!unknown.length || !counted.length || unknown.some((p) => !shares[p] || parentOf(p) !== total)) continue;
      const shared = unknown.reduce((a, p) => a.add(shares[p].f), Fraction.ZERO);
      if (shared.gte(1)) continue;
      const rest = Fraction.ONE.sub(shared);
      const have = counted.reduce((a, p) => a.add(known[p]), Fraction.ZERO);
      const value = have.div(rest);
      fill(total, value, counted, {
        title: `Work backwards to find **${name(total)}**`,
        latex: `${rest.toLatex()} \\text{ of the total} = ${have.toLatex()} \\;\\Rightarrow\\; ${have.toLatex()} \\div ${rest.toLatex()} = ${value.toLatex()}`,
        explanation: `${unknown.map((p) => `$${shares[p].raw}$ are **${name(p)}**`).join(' and ')}, so the other branches are the remaining $${rest.toLatex()}$, which is $${have.toLatex()}$.`,
        hint: 'What fraction is left for the other branches?',
        tone: 'key',
      });
      progressed = true;
      break;
    }
    if (!progressed) break;
  }

  // Sanity checks: totals that disagree, negatives, non-whole numbers
  for (const { total, parts } of relations) {
    if (!parts.every((p) => known[p]) || !known[total]) continue;
    const s = parts.reduce((a, p) => a.add(known[p]), Fraction.ZERO);
    if (!s.eq(known[total])) problems.push(`${parts.map(name).join(' + ')} = ${s}, but ${name(total)} is ${known[total]}. Check the numbers.`);
  }
  for (const [id, v] of Object.entries(known)) {
    if (v.isNegative()) problems.push(`${name(id)} comes out negative (${v}), so some numbers don't fit together.`);
    else if (!v.isInteger()) problems.push(`${name(id)} comes out as ${v}, which isn't a whole number. Check the fractions.`);
  }

  const missing = nodes.filter((id) => !known[id]);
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
    steps.push({ title: 'The tree is complete', explanation: 'Check: the branches from each box always add up to that box.', tone: 'result' });
    info.push({ uses: [] });
  }

  return { steps, info, given, values: known, complete: missing.length === 0 && !problems.length, problems };
}

/** The values on screen after `revealed` steps. */
export function valuesAfter(sol: TreeSolution, revealed: number): Record<NodeId, Fraction> {
  const out = { ...sol.given };
  sol.info.slice(0, revealed).forEach((i) => {
    if (i.fills && i.value) out[i.fills] = i.value;
  });
  return out;
}

export const emptyTree = (): TreeInput => ({ root: 'people', levels: [['A', 'B'], ['X', 'Y']], values: {} });

// ─── Changing the shape ─────────────────────────────────────────────────────

/** Add a branch at a level: every box at the level above gets one more. Numbers already typed stay put. */
export function addBranch(t: TreeInput, level: number): TreeInput {
  if (t.levels[level].length >= MAX_BRANCHES) return t;
  const letter = ['ABCDEF', 'XYZWVU', 'PQRSTU'][level]?.[t.levels[level].length] ?? `${t.levels[level].length + 1}`;
  const levels = t.levels.map((cats, d) => (d === level ? [...cats, letter] : cats));
  return { ...t, levels, values: keep(t.values, { ...t, levels }) };
}

/** Remove a branch (category) from a level, with its boxes and anything typed in them. */
export function removeBranch(t: TreeInput, level: number, index: number): TreeInput {
  if (t.levels[level].length <= 2) return t;
  const levels = t.levels.map((cats, d) => (d === level ? cats.filter((_, i) => i !== index) : cats));
  // Shift the paths of later branches down by one
  const values: Record<NodeId, string> = {};
  for (const [id, v] of Object.entries(t.values)) {
    if (id.startsWith('t')) {
      const j = Number(id.slice(1));
      if (level !== t.levels.length - 1) values[id] = v;
      else if (j !== index) values[`t${j > index ? j - 1 : j}`] = v;
      continue;
    }
    const p = pathOf(id);
    if (p.length > level && p[level] === index) continue;
    if (p.length > level && p[level] > index) p[level]--;
    values[p.length ? p.join('-') : ROOT] = v;
  }
  return { ...t, levels, values };
}

export function addLevel(t: TreeInput): TreeInput {
  if (t.levels.length >= MAX_LEVELS) return t;
  const names = [['A', 'B'], ['X', 'Y'], ['P', 'Q']][t.levels.length];
  // The old "in total" boxes belonged to the old last level
  const values = Object.fromEntries(Object.entries(t.values).filter(([id]) => !id.startsWith('t')));
  return { ...t, levels: [...t.levels, names], values };
}

export function removeLevel(t: TreeInput): TreeInput {
  if (t.levels.length <= 1) return t;
  const levels = t.levels.slice(0, -1);
  return { ...t, levels, values: keep(Object.fromEntries(Object.entries(t.values).filter(([id]) => !id.startsWith('t'))), { ...t, levels }) };
}

/** Drop typed values for boxes that no longer exist. */
function keep(values: Record<NodeId, string>, t: TreeInput): Record<NodeId, string> {
  const ok = new Set([...treeNodes(t), ...totalIds(t)]);
  return Object.fromEntries(Object.entries(values).filter(([id]) => ok.has(id)));
}
