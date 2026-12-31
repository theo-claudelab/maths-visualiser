import type { Line, Step } from '@/core/steps/types';
import type { Worked } from '@/core/worked';
import { nearly, pickFrom, right, unclear, wrong } from '@/core/worked';
import type { Atoms } from './formula';
import { atomsIn, formulaTex, plainFormula, pretty } from './formula';

export interface BalanceProblem extends Worked {
  kind: 'balance';
  left: string[];
  right: string[];
  /** The numbers in front after each step (the first is all ones). */
  stages: number[][];
}
export class BalanceError extends Error {}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** Smallest whole numbers that balance it, or null if none do. Solved exactly, as fractions. */
export function coefficients(left: Atoms[], right: Atoms[]): number[] | null {
  const all = [...left, ...right];
  const elements = [...new Set(all.flatMap((a) => Object.keys(a)))];
  type Q = [number, number];
  const q = (n: number, d = 1): Q => { const g = gcd(n, d) || 1; return d < 0 ? [-n / g, -d / g] : [n / g, d / g]; };
  const rows: Q[][] = elements.map((e) => all.map((a, i) => q((a[e] ?? 0) * (i < left.length ? 1 : -1))));
  const lead: number[] = [];
  let r = 0;
  for (let c = 0; c < all.length && r < rows.length; c++) {
    const p = rows.findIndex((row, i) => i >= r && row[c][0]);
    if (p < 0) continue;
    [rows[r], rows[p]] = [rows[p], rows[r]];
    const by = rows[r][c];
    rows[r] = rows[r].map((v) => q(v[0] * by[1], v[1] * by[0]));
    rows.forEach((row, i) => {
      if (i === r || !row[c][0]) return;
      const f = row[c];
      rows[i] = row.map((v, k) => q(v[0] * f[1] * rows[r][k][1] - f[0] * rows[r][k][0] * v[1], v[1] * f[1] * rows[r][k][1]));
    });
    lead.push(c);
    r++;
  }
  const free = all.map((_, i) => i).filter((i) => !lead.includes(i));
  if (free.length !== 1) return null;
  const out: Q[] = all.map(() => q(0));
  out[free[0]] = q(1);
  lead.forEach((c, i) => (out[c] = q(-rows[i][free[0]][0], rows[i][free[0]][1])));
  const lcm = out.reduce((n, [, d]) => (n * d) / gcd(n, d), 1);
  const whole = out.map(([n, d]) => (n * lcm) / d);
  const g = whole.reduce(gcd, 0);
  const done = whole.map((n) => n / g);
  return done.every((n) => Number.isInteger(n) && n > 0 && n < 100) ? done : null;
}

/** "2H2 + O2 -> 2H2O": the formulas on each side, and any numbers already in front. */
export function readEquation(input: string): { left: string[]; right: string[]; given: number[] } | null {
  const s = input.trim().replace(/^(?:please )?(?:balance|balanced|balancing)(?: the)?(?: (?:symbol|chemical))?(?: equation)?(?: for)?\s*:?\s*/i, '');
  const asked = s !== input.trim();
  const sides = s.split(/\s*(?:-+>|→|=>|⟶|⇌)\s*/);
  const parts = sides.length === 2 ? sides : asked ? s.split(/\s*=\s*/) : [];
  if (parts.length !== 2) return null;
  const given: number[] = [];
  const read = (side: string) =>
    side.split(/\s*\+\s*/).map((f) => {
      const m = /^(\d*)\s*(.+)$/.exec(f.trim());
      if (!m || !atomsIn(m[2])) return null;
      given.push(Number(m[1] || 1));
      return plainFormula(m[2]);
    });
  const [l, r] = parts.map(read);
  return l.includes(null) || r.includes(null) ? null : { left: l as string[], right: r as string[], given };
}

export function tally(p: { left: string[]; right: string[] }, numbers: number[]): { element: string; left: number; right: number }[] {
  const all = [...p.left, ...p.right].map((f) => atomsIn(f)!);
  const elements = [...new Set(all.flatMap((a) => Object.keys(a)))];
  const sum = (e: string, from: number, to: number) => all.slice(from, to).reduce((n, a, i) => n + (a[e] ?? 0) * numbers[from + i], 0);
  return elements.map((element) => ({ element, left: sum(element, 0, p.left.length), right: sum(element, p.left.length, all.length) }));
}

const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);
export function solveBalance(input: string): BalanceProblem | null {
  const eq = readEquation(input);
  if (!eq) return null;
  const { left, right: made } = eq;
  const names = [...left, ...made];
  if (new Set(names).size !== names.length) return null;
  const atoms = names.map((f) => atomsIn(f)!);
  const lone = tally(eq, names.map(() => 1)).find((t) => !t.left || !t.right);
  if (lone) throw new BalanceError(`There's ${lone.element} on only one side, so this can't balance. Check the formulas.`);
  const goal = coefficients(atoms.slice(0, left.length), atoms.slice(left.length));
  if (!goal) throw new BalanceError("I can't balance that one. Check the formulas.");

  const line = (n: number[], changed?: number): Line =>
    names.flatMap((f, i) => [
      ...(i === left.length ? [{ id: 'arrow', tex: '\\rightarrow' }] : i ? [{ id: `plus${i}`, tex: '+' }] : []),
      ...(n[i] > 1 ? [{ id: `n${i}`, tex: String(n[i]), tone: i === changed ? ('new' as const) : undefined }] : []),
      { id: `f${i}`, tex: formulaTex(f) },
    ]);
  const tex = (n: number[]) => line(n).map((t) => t.tex).join(' ');
  const off = (n: number[]) => tally(eq, n).filter((t) => t.left !== t.right);
  const stages = [names.map(() => 1)];
  const first = off(stages[0]);
  const steps: Step[] = [
    {
      title: 'Count the atoms on each side',
      latex: tex(stages[0]),
      frames: [line(stages[0])],
      explanation: first.length ? `${first.map((t) => `**${t.element}**: ${t.left} on the left, ${t.right} on the right`).join('. ')}. You can only change the big numbers in front, never the small ones: that would make a different chemical.` : 'Every element has the same number on both sides.',
      hint: 'Make a list of the elements, and count each one on the left and the right.',
    },
  ];
  let now = stages[0];
  const todo = new Set(goal.map((n, i) => (n > 1 ? i : -1)).filter((i) => i >= 0));
  while (todo.size) {
    // Next, whichever number settles the most elements; ties go to the biggest formula, like you'd do by hand
    const best = [...todo]
      .map((i) => ({ i, left: off(now.map((n, k) => (k === i ? goal[i] : n))).length, size: Object.keys(atoms[i]).length }))
      .sort((a, b) => a.left - b.left || b.size - a.size)[0].i;
    const before = off(now).map((t) => t.element);
    now = now.map((n, k) => (k === best ? goal[best] : n));
    todo.delete(best);
    stages.push(now);
    const still = off(now);
    const fixed = before.filter((e) => !still.some((t) => t.element === e));
    const counts = Object.entries(atoms[best]).map(([e, n]) => `${goal[best]} × ${n} = ${goal[best] * n} ${e}`);
    steps.push({
      title: `Put a $${goal[best]}$ in front of $${formulaTex(names[best])}$`,
      frames: [line(now, best)],
      latex: tex(now),
      explanation: `That makes ${list(counts)}. ${fixed.length ? `Now ${list(fixed)} ${fixed.length > 1 ? 'match' : 'matches'}. ` : ''}${still.length ? `Still to match: ${list(still.map((t) => `${t.element} (${t.left} and ${t.right})`))}.` : ''}`.trim(),
      hint: `Look at ${list(before)}. Which formula needs more?`,
    });
  }
  steps.push({ title: 'Answer', latex: tex(goal), explanation: stages.length > 1 ? 'Every element now has the same number of atoms on both sides.' : 'It was balanced already.', tone: 'result' });

  return {
    kind: 'balance',
    left,
    right: made,
    stages,
    steps,
    start: line(eq.given),
    say: 'Balance the equation',
    like: '2H2 + O2 → 2H2O, or just 2, 1, 2',
    check(s) {
      const typed = readEquation(s) ?? readEquation(s.replace(/=/g, '->'));
      let n = typed?.given;
      if (typed) {
        const order = [...typed.left, ...typed.right];
        if (typed.left.length !== left.length || order.length !== names.length || !names.every((f) => order.includes(f))) return wrong("The formulas have changed. Only put numbers in front: don't change the small ones.");
        n = names.map((f) => typed.given[order.indexOf(f)]);
      } else if (/^[\d\s,:]+$/.test(s.trim())) n = s.trim().split(/[\s,:]+/).map(Number);
      if (!n) return unclear(`Type the whole equation, or just the ${names.length} numbers in order.`);
      if (n.length !== names.length) return unclear(`There are ${names.length} numbers to give, using 1 where there isn't one.`);
      if (n.every((x, i) => x === goal[i])) return right();
      const bad = tally(eq, n).filter((t) => t.left !== t.right);
      if (!bad.length && n.every((x) => x > 0)) return nearly('It balances, but the numbers can all be made smaller.');
      return wrong(bad.length ? `Not balanced yet: ${bad.map((t) => `${t.element} has ${t.left} on the left and ${t.right} on the right`).join(', ')}.` : 'Not quite.');
    },
  };
}

export const REACTIONS = [
  'H2 + O2 -> H2O', 'CH4 + O2 -> CO2 + H2O', 'N2 + H2 -> NH3', 'Fe + O2 -> Fe2O3', 'Mg + O2 -> MgO', 'Na + H2O -> NaOH + H2', 'Al + Cl2 -> AlCl3', 'C3H8 + O2 -> CO2 + H2O', 'Mg + HCl -> MgCl2 + H2', 'Fe2O3 + CO -> Fe + CO2', 'H2O2 -> H2O + O2', 'Na + Cl2 -> NaCl', 'K + H2O -> KOH + H2',
  'CaCO3 + HCl -> CaCl2 + CO2 + H2O', 'Al + O2 -> Al2O3', 'C2H4 + O2 -> CO2 + H2O', 'NaOH + H2SO4 -> Na2SO4 + H2O', 'C6H12O6 + O2 -> CO2 + H2O', 'Li + O2 -> Li2O', 'Ca + H2O -> Ca(OH)2 + H2', 'Al + CuO -> Al2O3 + Cu', 'NH3 + O2 -> NO + H2O', 'Fe + Cl2 -> FeCl3', 'Mg(OH)2 + HCl -> MgCl2 + H2O',
  'C2H6 + O2 -> CO2 + H2O', 'AgNO3 + Cu -> Cu(NO3)2 + Ag', 'Cl2 + KBr -> KCl + Br2', 'CuCO3 + HNO3 -> Cu(NO3)2 + CO2 + H2O', 'SO2 + O2 -> SO3', 'Zn + HCl -> ZnCl2 + H2',
];
export const similarBalance = (rand: () => number) => `balance ${pickFrom(REACTIONS, rand)}`;
export const balanceText = (p: BalanceProblem) => `${p.left.map(pretty).join(' + ')} → ${p.right.map(pretty).join(' + ')}`;
