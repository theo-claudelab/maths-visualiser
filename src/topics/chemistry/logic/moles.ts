import type { Line, Step } from '@/core/steps/types';
import type { Worked } from '@/core/worked';
import { leadingNumber, nearly, numberTex, pickFrom, right, threeFigures, unclear, words, wrong } from '@/core/worked';
import { coefficients, readEquation } from './balance';
import { compoundOf } from './compounds';
import type { Atoms } from './formula';
import { AR, COMPOUNDS, atomsIn, formulaTex, massOf, plainFormula, pretty } from './formula';

export interface MolesProblem extends Worked {
  kind: 'mr' | 'percent' | 'moles' | 'mass' | 'reacting';
  /** What's being weighed, with its atoms, for the picture. */
  formula: string;
  atoms: Atoms;
}
export class MolesError extends Error {}

/** A formula, or a name we know the formula of. */
export function chemical(text: string): string | null {
  const s = text.trim().replace(/[?.]+$/, '').replace(/^(?:a |an |the )/, '');
  const named = COMPOUNDS[s.toLowerCase()] ?? compoundOf(s)?.formula;
  if (named) return named;
  return /^[A-Z(]/.test(s) && atomsIn(s) ? plainFormula(s) : null;
}

const sum = (atoms: Atoms) => Object.entries(atoms).map(([e, n]) => (n === 1 ? numberTex(AR[e]) : `(${n} \\times ${numberTex(AR[e])})`)).join(' + ');
const line = (id: string, tex: string): Line => [{ id, tex }];
const mr = (f: string) => `M(${formulaTex(f)})`;

/** Adding up the atomic masses: where every one of these starts. */
function massSteps(f: string, atoms: Atoms, prefix = ''): Step[] {
  const total = massOf(atoms);
  return [
    {
      title: `Count the atoms in $${formulaTex(f)}$`,
      latex: Object.entries(atoms).map(([e, n]) => `${n} \\times \\mathrm{${e}}`).join(' \\quad '),
      frames: [Object.entries(atoms).map(([e, n]) => ({ id: `${prefix}a${e}`, tex: `${n} \\times \\mathrm{${e}}` }))],
      explanation: `A small number belongs to the atom just before it${/\(/.test(f) ? ', and one after a parenthesis multiplies everything inside' : ''}. ${Object.keys(atoms).map((e) => `$\\mathrm{${e}} = ${AR[e]}$`).join(', ')}, from the periodic table.`,
      hint: 'How many of each atom are there? No number means 1.',
    },
    {
      title: 'Add up the masses',
      latex: `${mr(f)} = ${sum(atoms)} = ${numberTex(total)}`,
      frames: [line(`${prefix}mr`, `${mr(f)} = ${sum(atoms)}`), line(`${prefix}mr`, `${mr(f)} = ${numberTex(total)}`)],
      explanation: `The **molar mass** ($M$) is all the atomic masses added up: how many grams one mole weighs.`,
      hint: 'Multiply each atomic mass by how many there are, then add.',
      tone: 'key',
    },
  ];
}

/** Marks a number, allowing for rounding and a unit after it. */
function numberCheck(answer: number, unit: string, help: string): Worked['check'] {
  return (s) => {
    const n = leadingNumber(s.replace(/^.*=\s*/, ''));
    if (!n) return unclear('Type a number.');
    const rest = n.rest.trim().toLowerCase();
    if (rest && unit && ![unit.toLowerCase(), { g: 'grams', mol: 'moles', '%': 'percent' }[unit], { mol: 'mole' }[unit]].includes(rest)) return unclear(`Give your answer in ${unit}.`);
    if (Math.abs(n.value - answer) <= Math.max(Math.abs(answer) * 0.0051, 1e-9)) return right();
    if (Math.abs(n.value - answer) <= Math.abs(answer) * 0.03) return nearly("Very close. Don't round until the end.");
    return wrong(`Not quite. ${help}`);
  };
}
const about = (v: number) => { const r = threeFigures(v); return `${r.rounded ? '\\approx' : '='} ${numberTex(r.value)}`; };
const rounding = (v: number) => (threeFigures(v).rounded ? 'Rounded to 3 significant figures.' : undefined);

export function solveMoles(input: string): MolesProblem | null {
  const s = input.trim().replace(/[?]+$/, '').replace(/[₀-₉]/g, (c) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c))).replace(/\s+/g, ' ').replace(/^(?:find|calculate|work out|what is|what's|how many)(?: the)? /i, '');

  let m = /^(?:relative )?(?:formula|molecular|molar) mass (?:of|for) (.+)$/i.exec(s) ?? /^m_?r (?:of |for )?(.+)$/i.exec(s);
  if (m) {
    const f = chemical(m[1]);
    if (!f) return null;
    const atoms = atomsIn(f)!;
    const total = massOf(atoms);
    return {
      kind: 'mr', formula: f, atoms, steps: [...massSteps(f, atoms), { title: 'Answer', latex: `${mr(f)} = ${numberTex(total)}`, explanation: 'That is in grams per mole (g/mol).', tone: 'result' }],
      start: line('q', formulaTex(f)), like: '44 g/mol', check: numberCheck(total, 'g/mol', 'Count every atom, including the ones in parentheses.'),
    };
  }

  m = /^(?:percentage|percent|%)(?: by mass)?(?: of)? (?:mass of )?([a-z]+)(?: by mass)? in (.+)$/i.exec(s);
  if (m) {
    const f = chemical(m[2]);
    const e = m[1].length <= 2 && m[1] in AR ? m[1] : ELEMENT[m[1].toLowerCase()];
    if (!f || !e) return null;
    const atoms = atomsIn(f)!;
    if (!atoms[e]) throw new MolesError(`There's no ${m[1]} in ${pretty(f)}.`);
    const total = massOf(atoms);
    const part = AR[e] * atoms[e];
    const v = (part / total) * 100;
    return {
      kind: 'percent', formula: f, atoms,
      steps: [
        ...massSteps(f, atoms),
        { title: `Put $\\mathrm{${e}}$ over the total`, latex: `\\frac{${numberTex(part)}}{${numberTex(total)}} \\times 100`, explanation: `${atoms[e] === 1 ? `There is one $\\mathrm{${e}}$, with a mass of ${AR[e]}.` : `There are ${atoms[e]} of $\\mathrm{${e}}$: $${atoms[e]} \\times ${AR[e]} = ${part}$.`} Divide by the $M$, and multiply by 100 for a percentage.`, hint: `How much of the ${numberTex(total)} is $\\mathrm{${e}}$?` },
        { title: 'Answer', latex: `${about(v).replace(/^= /, '')}\\%`, explanation: rounding(v), tone: 'result' },
      ],
      start: line('q', `\\%\\ \\mathrm{${e}} \\text{ in } ${formulaTex(f)}`), like: '40%', check: numberCheck(v, '%', 'Divide the mass of that element by the whole molar mass.'),
    };
  }

  // Masses in a reaction: "mass of CO2 made from 10 g of CaCO3: CaCO3 -> CaO + CO2"
  m = /^mass of (.+?) (?:that is |is )?(?:made|produced|formed)?(?: by| when)?\s*(?:from|with|using|by) ([\d.,]+) ?g(?:rams)?(?: of)? ([^\s:;,]+)(?: is burned| reacts?)?\s*(?:[:;,]| in )\s*(.+)$/i.exec(s);
  if (m) {
    const eq = readEquation(m[4]);
    const [want, have] = [chemical(m[1]), chemical(m[3])];
    if (!eq || !want || !have) return null;
    const names = [...eq.left, ...eq.right];
    const n = coefficients(eq.left.map((f) => atomsIn(f)!), eq.right.map((f) => atomsIn(f)!));
    if (!n || !names.includes(want) || !names.includes(have)) throw new MolesError(!n ? "I can't balance that equation. Check the formulas." : 'Both chemicals need to be in the equation.');
    const [nw, nh] = [n[names.indexOf(want)], n[names.indexOf(have)]];
    const g = Number(m[2].replace(/,/g, ''));
    const [mw, mh] = [massOf(atomsIn(want)!), massOf(atomsIn(have)!)];
    const moles = g / mh;
    const got = (moles * nw) / nh;
    const v = got * mw;
    const side = (fs: string[], at: number) => fs.map((f, i) => `${n[at + i] > 1 ? n[at + i] : ''}${formulaTex(f)}`).join(' + ');
    const balanced = `${side(eq.left, 0)} \\rightarrow ${side(eq.right, eq.left.length)}`;
    return {
      kind: 'reacting', formula: have, atoms: atomsIn(have)!,
      steps: [
        { title: 'Balance the equation', latex: balanced, explanation: `So ${nh} mole${nh > 1 ? 's' : ''} of $${formulaTex(have)}$ go${nh > 1 ? '' : 'es'} with ${nw} mole${nw > 1 ? 's' : ''} of $${formulaTex(want)}$.`, hint: 'Make the atoms match on both sides first.' },
        { title: `Moles of $${formulaTex(have)}$`, latex: `\\frac{${numberTex(g)}}{${numberTex(mh)}} ${about(moles)}${words(' mol')}`, explanation: `Moles = mass ÷ $M$, and ${mr(have).replace(/^/, '$')} = ${numberTex(mh)}$.`, hint: 'Divide the mass you have by its $M$.', tone: 'key' },
        { title: `Moles of $${formulaTex(want)}$`, latex: nw === nh ? `${about(got).replace(/^= |^\\approx /, '')}${words(' mol')}` : `${numberTex(threeFigures(moles).value)} \\times \\frac{${nw}}{${nh}} ${about(got)}${words(' mol')}`, explanation: nw === nh ? 'The numbers in front are the same, so the moles are too.' : `Use the numbers in front: divide by ${nh}, multiply by ${nw}.`, hint: 'Use the big numbers in the balanced equation.' },
        { title: 'Change back to a mass', latex: `${numberTex(threeFigures(got).value)} \\times ${numberTex(mw)}`, explanation: `Mass = moles × $M$, and $${mr(want)} = ${numberTex(mw)}$.`, hint: 'Multiply by the $M$ of what you want.' },
        { title: 'Answer', latex: `${formulaTex(want)}: ${about(v).replace(/^= /, '')}${words(' g')}`, explanation: rounding(v), tone: 'result' },
      ],
      start: line('q', `${numberTex(g)}${words(' g ')}${formulaTex(have)} \\rightarrow \\ ?${words(' g ')}${formulaTex(want)}`), like: '4.4 g', check: numberCheck(v, 'g', 'Go mass → moles → moles → mass.'),
    };
  }

  m = /^(?:number of )?moles? (?:are )?(?:there )?(?:of .+ )?in ([\d.,]+) ?(k?g)(?:rams)?(?: of)? (.+)$/i.exec(s);
  if (m) {
    const f = chemical(m[3]);
    if (!f) return null;
    const atoms = atomsIn(f)!;
    const g = Number(m[1].replace(/,/g, '')) * (m[2].toLowerCase() === 'kg' ? 1000 : 1);
    const total = massOf(atoms);
    const v = g / total;
    if (!(v > 0)) return null;
    return {
      kind: 'moles', formula: f, atoms,
      steps: [...massSteps(f, atoms), { title: 'Divide the mass by it', latex: `${words('moles')} = \\frac{${words('mass')}}{M} = \\frac{${numberTex(g)}}{${numberTex(total)}}`, explanation: `One mole weighs ${numberTex(total)} g. How many of those are in ${numberTex(g)} g?`, hint: 'Moles = mass ÷ $M$.' }, { title: 'Answer', latex: `${about(v).replace(/^= /, '')}${words(' mol')}`, explanation: rounding(v), tone: 'result' }],
      start: line('q', `${numberTex(g)}${words(' g of ')}${formulaTex(f)}`), like: '0.5 mol', check: numberCheck(v, 'mol', 'Moles = mass ÷ molar mass.'),
    };
  }

  m = /^mass of ([\d.,]+) ?mol(?:es?|s)?(?: of)? (.+)$/i.exec(s);
  if (m) {
    const f = chemical(m[2]);
    if (!f) return null;
    const atoms = atomsIn(f)!;
    const n = Number(m[1].replace(/,/g, ''));
    const total = massOf(atoms);
    const v = Number((n * total).toPrecision(12));
    if (!(v > 0)) return null;
    return {
      kind: 'mass', formula: f, atoms,
      steps: [...massSteps(f, atoms), { title: 'Multiply by the moles', latex: `${words('mass')} = ${words('moles')} \\times M = ${numberTex(n)} \\times ${numberTex(total)}`, explanation: `One mole weighs ${numberTex(total)} g, and you have ${numberTex(n)} of them.`, hint: 'Mass = moles × $M$.' }, { title: 'Answer', latex: `${about(v).replace(/^= /, '')}${words(' g')}`, explanation: rounding(v), tone: 'result' }],
      start: line('q', `${numberTex(n)}${words(' mol of ')}${formulaTex(f)}`), like: '88 g', check: numberCheck(v, 'g', 'Mass = moles × molar mass.'),
    };
  }
  return null;
}
const ELEMENT: Record<string, string> = { hydrogen: 'H', carbon: 'C', nitrogen: 'N', oxygen: 'O', sodium: 'Na', magnesium: 'Mg', aluminium: 'Al', aluminum: 'Al', sulfur: 'S', sulphur: 'S', chlorine: 'Cl', potassium: 'K', calcium: 'Ca', iron: 'Fe', copper: 'Cu', zinc: 'Zn', silver: 'Ag', phosphorus: 'P', bromine: 'Br', iodine: 'I', lithium: 'Li', lead: 'Pb', barium: 'Ba', silicon: 'Si' };

const COMMON = ['H2O', 'CO2', 'CaCO3', 'MgO', 'NaCl', 'NH3', 'CH4', 'NaOH', 'H2SO4', 'HNO3', 'Ca(OH)2', 'CuSO4', 'Al2O3', 'Fe2O3', 'KOH', 'C2H5OH', 'MgCl2', 'NH4NO3', 'C6H12O6', 'SO2', 'Mg(NO3)2', 'Na2CO3', 'K2CO3', 'CuO', 'ZnO'];
const REACTING: [string, string, string][] = [
  ['MgO', 'Mg', 'Mg + O2 -> MgO'], ['CO2', 'CaCO3', 'CaCO3 -> CaO + CO2'], ['CaO', 'CaCO3', 'CaCO3 -> CaO + CO2'], ['H2O', 'CH4', 'CH4 + O2 -> CO2 + H2O'], ['CO2', 'C3H8', 'C3H8 + O2 -> CO2 + H2O'], ['Fe', 'Fe2O3', 'Fe2O3 + CO -> Fe + CO2'], ['NH3', 'H2', 'N2 + H2 -> NH3'], ['NaCl', 'Na', 'Na + Cl2 -> NaCl'], ['Al2O3', 'Al', 'Al + O2 -> Al2O3'],
];
export function similarMoles(p: MolesProblem, rand: () => number): string {
  const f = pickFrom(COMMON, rand);
  const total = massOf(atomsIn(f)!);
  const n = pickFrom([0.1, 0.2, 0.25, 0.5, 0.75, 1.5, 2, 2.5, 3, 4, 5], rand);
  switch (p.kind) {
    case 'mr':
      return `molar mass of ${f}`;
    case 'percent':
      return `percentage by mass of ${pickFrom(Object.keys(atomsIn(f)!), rand)} in ${f}`;
    case 'moles':
      return `moles in ${Number((n * total).toFixed(2))} g of ${f}`;
    case 'mass':
      return `mass of ${n} moles of ${f}`;
    case 'reacting': {
      const [want, have, eq] = pickFrom(REACTING, rand);
      return `mass of ${want} made from ${Number((n * massOf(atomsIn(have)!)).toFixed(2))} g of ${have}: ${eq}`;
    }
  }
}
