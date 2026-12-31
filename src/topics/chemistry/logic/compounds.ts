import type { Step } from '@/core/steps/types';
import type { Worked } from '@/core/worked';
import { nearly, pickFrom, right, unclear, words, wrong } from '@/core/worked';
import { formulaTex, plainFormula, pretty } from './formula';

interface Ion {
  name: string;
  formula: string;
  charge: number;
}
const ions = (s: string): Ion[] => s.split(';').map((r) => { const [name, formula, charge] = r.split(','); return { name, formula, charge: Number(charge) }; });
const POSITIVE = ions(
  'lithium,Li,1;sodium,Na,1;potassium,K,1;silver,Ag,1;ammonium,NH4,1;copper(i),Cu,1;magnesium,Mg,2;calcium,Ca,2;strontium,Sr,2;barium,Ba,2;zinc,Zn,2;copper(ii),Cu,2;iron(ii),Fe,2;lead(ii),Pb,2;aluminum,Al,3;iron(iii),Fe,3;aluminium,Al,3',
);
const NEGATIVE = ions('fluoride,F,-1;chloride,Cl,-1;bromide,Br,-1;iodide,I,-1;hydroxide,OH,-1;nitrate,NO3,-1;bicarbonate,HCO3,-1;hydrogencarbonate,HCO3,-1;oxide,O,-2;sulfide,S,-2;sulphide,S,-2;sulfate,SO4,-2;sulphate,SO4,-2;carbonate,CO3,-2;nitride,N,-3;phosphate,PO4,-3');

export interface Compound {
  plus: Ion;
  minus: Ion;
  formula: string;
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** "magnesium chloride" → the two ions and MgCl2. */
export function compoundOf(text: string): Compound | null {
  const m = /^([a-z]+(?: ?\(i{1,3}\))?) ([a-z]+)$/.exec(text.trim().toLowerCase());
  if (!m) return null;
  const metal = m[1].replace(' ', '');
  const plus = POSITIVE.find((x) => x.name === metal) ?? (metal === 'copper' || metal === 'lead' ? POSITIVE.find((x) => x.name === `${metal}(ii)`) : undefined);
  const minus = NEGATIVE.find((x) => x.name === m[2]);
  if (!plus || !minus) return null;
  const g = gcd(plus.charge, -minus.charge);
  const [a, b] = [-minus.charge / g, plus.charge / g];
  const part = (f: string, n: number) => (n === 1 ? f : /[A-Z].*[A-Z]|\d/.test(f) ? `(${f})${n}` : `${f}${n}`);
  return { plus, minus, formula: part(plus.formula, a) + part(minus.formula, b) };
}

export interface CompoundProblem extends Worked {
  kind: 'compound';
  compound: Compound;
  /** How many of each ion. */
  counts: [number, number];
}
const chargeTex = (n: number) => `${Math.abs(n) === 1 ? '' : Math.abs(n)}${n > 0 ? '+' : '-'}`;
const ionTex = (x: Ion) => `${formulaTex(x.formula)}^{${chargeTex(x.charge)}}`;
const tidyName = (s: string) => s.replace(/\((i+)\)/, (_, r: string) => `(${r.toUpperCase()})`);

export function solveCompound(text: string): CompoundProblem | null {
  const compound = compoundOf(text);
  if (!compound) return null;
  const { plus, minus, formula } = compound;
  const g = gcd(plus.charge, -minus.charge);
  const [a, b] = [-minus.charge / g, plus.charge / g];
  const steps: Step[] = [
    {
      title: 'Write down the ions',
      frames: [[{ id: 'p', tex: ionTex(plus) }, { id: 'm', tex: ionTex(minus) }]],
      latex: `${ionTex(plus)} \\quad ${ionTex(minus)}`,
      explanation: `${tidyName(plus.name)[0].toUpperCase()}${tidyName(plus.name).slice(1)} makes a ${plus.charge}+ ion, and ${minus.name} is ${-minus.charge}−.${minus.formula.length > 2 || minus.formula === 'OH' ? ` The ${minus.name} ion is a group of atoms that stay together.` : ''}`,
      hint: 'Use the group in the periodic table: group 1 is 1+, group 2 is 2+, group 16 is 2−, group 17 is 1−.',
    },
    {
      title: 'Balance the charges',
      frames: [
        [{ id: 'p', tex: ionTex(plus) }, { id: 'm', tex: ionTex(minus) }],
        [...Array.from({ length: a }, (_, i) => ({ id: i ? `p${i}` : 'p', tex: ionTex(plus), tone: i ? ('new' as const) : undefined })), ...Array.from({ length: b }, (_, i) => ({ id: i ? `m${i}` : 'm', tex: ionTex(minus), tone: i ? ('new' as const) : undefined }))],
      ],
      latex: `${a} \\times (${plus.charge}+) \\;\\text{and}\\; ${b} \\times (${-minus.charge}-)`,
      explanation: `A compound has no charge overall, so the pluses and minuses must match: $${a} \\times ${plus.charge} = ${a * plus.charge}$ and $${b} \\times ${-minus.charge} = ${-b * minus.charge}$.`,
      hint: 'How many of each ion make the total charge zero?',
      tone: 'key',
    },
    {
      title: 'Answer',
      frames: [[{ id: 'p', tex: formulaTex(formula) }]],
      latex: formulaTex(formula),
      explanation: `The small numbers say how many of each ion.${formula.includes('(') ? ' Parentheses go around a group when there is more than one of it.' : ''}${a === 1 && b === 1 ? ' One of each, so no numbers are needed.' : ''}`,
      tone: 'result',
    },
  ];
  return {
    kind: 'compound',
    compound,
    counts: [a, b],
    steps,
    start: [{ id: 'name', tex: words(tidyName(`${plus.name} ${minus.name}`)) }],
    like: 'CaCl2',
    check(s) {
      const given = plainFormula(s.replace(/\s+/g, ''));
      if (!given) return unclear('Type a formula, like CaCl2.');
      if (given === formula) return right(`Correct! ${pretty(formula)}`);
      if (given.toLowerCase() === formula.toLowerCase()) return nearly('Right atoms and numbers, but capitals matter: every element starts with one.');
      if (given.replace(/[()\d]/g, '') === formula.replace(/[()\d]/g, '')) return nearly('Right elements. Now make the charges add up to zero.');
      return wrong('Not quite. Write down each ion with its charge first.');
    },
  };
}
export const similarCompound = (rand: () => number) => {
  const plus = pickFrom(POSITIVE.slice(0, -1).filter((x) => x.name !== 'copper(i)'), rand);
  const minus = pickFrom(NEGATIVE.filter((x) => !/ph(?:ide|ate)$|sulph|nitride|hydrogencarb/.test(x.name) || x.name === 'sulfate'), rand);
  return `formula of ${tidyName(plus.name)} ${minus.name}`;
};
