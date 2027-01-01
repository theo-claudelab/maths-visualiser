import type { Worked } from '@/core/worked';
import { nearly, pickFrom, right, unclear, words, wrong } from '@/core/worked';
import { ELEMENTS, findElement } from '@/topics/elements/logic/elements';
import type { Element } from '@/topics/elements/logic/elements';
import { LabError } from './shared';

/** The order subshells fill, and how many each holds. */
const ORDER = '1s 2s 2p 3s 3p 4s 3d 4p 5s 4d 5p 6s 4f 5d 6p 7s 5f 6d 7p'.split(' ');
const HOLDS: Record<string, number> = { s: 2, p: 6, d: 10, f: 14 };
/** Where an atom breaks the rule: what its last subshells really hold. */
const ODD: Record<string, Record<string, number>> = {
  Cr: { '4s': 1, '3d': 5 }, Cu: { '4s': 1, '3d': 10 }, Nb: { '5s': 1, '4d': 4 }, Mo: { '5s': 1, '4d': 5 }, Ru: { '5s': 1, '4d': 7 }, Rh: { '5s': 1, '4d': 8 }, Pd: { '5s': 0, '4d': 10 }, Ag: { '5s': 1, '4d': 10 },
  La: { '4f': 0, '5d': 1 }, Ce: { '4f': 1, '5d': 1 }, Gd: { '4f': 7, '5d': 1 }, Pt: { '6s': 1, '4f': 14, '5d': 9 }, Au: { '6s': 1, '4f': 14, '5d': 10 },
  Ac: { '5f': 0, '6d': 1 }, Th: { '5f': 0, '6d': 2 }, Pa: { '5f': 2, '6d': 1 }, U: { '5f': 3, '6d': 1 }, Np: { '5f': 4, '6d': 1 }, Cm: { '5f': 7, '6d': 1 }, Lr: { '5f': 14, '6d': 0, '7p': 1 },
};
const NOBLE = ['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn'];

export interface ConfigProblem extends Worked {
  kind: 'config';
  element: Element;
  filled: [sub: string, n: number][];
  shells: number[];
}
export interface ParticlesProblem extends Worked {
  kind: 'particles';
  element: Element;
  protons: number;
  neutrons: number;
  electrons: number;
  shells: number[];
}

export function fill(e: Element): [string, number][] {
  let left = e.number;
  const out: [string, number][] = [];
  for (const sub of ORDER) {
    if (!left) break;
    const n = Math.min(left, HOLDS[sub[1]]);
    out.push([sub, n]);
    left -= n;
  }
  for (const [sub, n] of Object.entries(ODD[e.symbol] ?? {})) {
    const at = out.find(([s]) => s === sub);
    if (at) at[1] = n;
    else out.push([sub, n]);
  }
  return out.filter(([, n]) => n);
}
const shellsOf = (filled: [string, number][]) => {
  const out: number[] = [];
  for (const [s, n] of filled) out[Number(s[0]) - 1] = (out[Number(s[0]) - 1] ?? 0) + n;
  return Array.from(out, (n) => n ?? 0);
};
const tex = (f: [string, number][]) => f.map(([s, n]) => `\\mathrm{${s}}^{${n}}`).join('\\, ');

export function solveConfig(e: Element): ConfigProblem {
  const filled = fill(e);
  const shells = shellsOf(filled);
  const before = [...NOBLE].reverse().map((s) => ELEMENTS.find((x) => x.symbol === s)!).find((n) => n.number < e.number);
  const core = before ? fill(before) : [];
  const rest = filled.filter(([s]) => !core.some(([c]) => c === s));
  const odd = ODD[e.symbol];
  const last = shells.length;
  return {
    kind: 'config', element: e, filled, shells,
    start: [{ id: 'q', tex: `${words(`${e.name}, `)}\\mathrm{${e.symbol}}` }], say: 'Write the', like: '1s2 2s2 2p6 3s1',
    steps: [
      { title: 'Count the electrons', latex: `${words('electrons')} = ${words('protons')} = ${e.number}`, explanation: `${e.name} is element number **${e.number}**, so a neutral atom has ${e.number} electron${e.number > 1 ? 's' : ''}.`, hint: 'Look up its atomic number.' },
      { title: 'Know the filling order', latex: ORDER.slice(0, Math.max(3, ORDER.indexOf(filled.at(-1)![0]) + 1)).map((s) => `\\mathrm{${s}}`).join(' \\to '), explanation: 'Lowest energy first. An **s** holds 2, a **p** holds 6, a **d** holds 10 and an **f** holds 14. Watch for 4s, which fills before 3d.', hint: 'Which subshell has the lowest energy?', tone: 'key' },
      { title: 'Fill them up', latex: tex(filled), explanation: odd ? `${e.name} is an exception: moving an electron makes a ${e.number < 58 || e.number > 77 ? 'd' : 'f'} subshell more stable than the usual order would give.` : `Keep going until all ${e.number} ${e.number > 1 ? 'are' : 'is'} used.`, hint: 'Fill each one before moving on.' },
      ...(before ? [{ title: 'Write it the short way', latex: `[\\mathrm{${before.symbol}}]\\, ${tex(rest)}`, explanation: `The inside is the same as ${before.name}, the noble gas before it.`, hint: 'Which noble gas comes before it?' }] : []),
      { title: 'Answer', latex: tex(filled), explanation: `That's ${shells.join(', ')} by shell, with **${shells[last - 1]}** in the outer one.`, tone: 'result' as const },
    ],
    check(s) {
      const t = s.toLowerCase().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).replace(/\^/g, '');
      const short = /\[([a-z]{2})\]/.exec(t);
      const given = [...(short ? fill(findElement(short[1]) ?? e).map(([x, n]) => [x, n] as [string, number]) : []), ...[...t.replace(/\[.*?\]/, '').matchAll(/([1-7][spdf]) ?(\d+)/g)].map((m) => [m[1], Number(m[2])] as [string, number])];
      if (!given.length) return unclear('Write it like 1s2 2s2 2p6.');
      const same = (x: [string, number][]) => x.map(([q, n]) => q + n).sort().join();
      if (same(given) === same(filled)) return right();
      const total = given.reduce((n, [, k]) => n + k, 0);
      return total === e.number ? nearly('Right number of electrons, but not in those subshells.') : wrong(`That's ${total} electrons. It needs ${e.number}.`);
    },
  };
}

/** Carbon-14, ²³Na⁺, Cl-. `mass` is left out for the usual one. */
export function solveParticles(e: Element, mass: number | null, charge: number): ParticlesProblem {
  const usual = mass === null;
  const A = mass ?? Math.round(Number(e.mass.replace(/[[\]]/g, '')));
  if (A < e.number || A > e.number * 3 + 2) throw new LabError(`${e.name} can't have a mass number of ${A}. It has ${e.number} protons.`);
  const electrons = e.number - charge;
  if (electrons < 0) throw new LabError(`${e.name} only has ${e.number} electrons to lose.`);
  const neutrons = A - e.number;
  const ion = charge ? `${Math.abs(charge) > 1 ? Math.abs(charge) : ''}${charge > 0 ? '+' : '-'}` : '';
  const symbol = `{}^{${A}}_{${e.number}}\\mathrm{${e.symbol}}${ion ? `^{${ion}}` : ''}`;
  const shells: number[] = [];
  if (charge <= 0) { const nearest = ELEMENTS[electrons - 1]; if (nearest) shells.push(...nearest.shells); }
  else { shells.push(...e.shells); for (let n = charge; n > 0 && shells.length;) { const take = Math.min(n, shells.at(-1)!); shells[shells.length - 1] -= take; n -= take; if (!shells.at(-1)) shells.pop(); } }
  return {
    kind: 'particles', element: e, protons: e.number, neutrons, electrons, shells,
    start: [{ id: 'q', tex: symbol }], say: 'Find the', like: '6 protons, 8 neutrons, 6 electrons',
    steps: [
      { title: 'Protons', latex: `${words('protons')} = ${e.number}`, explanation: `The atomic number. **Every** ${e.name.toLowerCase()} atom has ${e.number}: it's what makes it ${e.name.toLowerCase()}.`, hint: 'What is its atomic number?' },
      { title: 'Neutrons', latex: `${words('neutrons')} = ${A} - ${e.number} = ${neutrons}`, explanation: `Mass number minus protons.${usual ? ` Its average mass is ${e.mass.replace(/[[\]]/g, '')}, so this is for an atom with a mass number of ${A}.` : ''}`, hint: 'Take the protons away from the mass number.', tone: 'key' },
      { title: 'Electrons', latex: charge ? `${words('electrons')} = ${e.number} ${charge > 0 ? '-' : '+'} ${Math.abs(charge)} = ${electrons}` : `${words('electrons')} = ${words('protons')} = ${electrons}`, explanation: charge ? `A charge of ${ion} means it has ${charge > 0 ? '**lost**' : '**gained**'} ${Math.abs(charge)}. Electrons are negative.` : 'It has no charge, so they balance the protons.', hint: 'Is it charged?' },
      { title: 'Answer', latex: `${e.number}${words(' protons, ')}${neutrons}${words(' neutrons, ')}${electrons}${words(' electrons')}`, tone: 'result' },
    ],
    check(s) {
      const named = (w: string) => { const m = new RegExp(`(\\d+)\\s*${w}|${w}\\w*\\s*[:=]?\\s*(\\d+)`, 'i').exec(s); return m && Number(m[1] ?? m[2]); };
      const all = s.match(/\d+/g)?.map(Number) ?? [];
      const got = [named('p'), named('n'), named('e')].every((x) => x !== null) ? [named('p'), named('n'), named('e')] : all;
      if (got.length !== 3) return unclear('Type all three, like 6, 8, 6 (protons, neutrons, electrons).');
      const off = [e.number, neutrons, electrons].map((v, i) => v !== got[i]);
      const first = off.indexOf(true);
      return first < 0 ? right() : wrong(['Check the protons: they are the atomic number.', 'Check the neutrons: mass number minus protons.', 'Check the electrons: is it charged?'][first]);
    },
  };
}

const ATOM = '([a-z]+|[A-Z][a-z]?)';
export function readAtoms(input: string): ConfigProblem | ParticlesProblem | null {
  const s = input.trim().replace(/[?.]+$/, '').replace(/^(?:what(?:'s| is| are)|find|write|give) (?:the )?/i, '').replace(/\s+/g, ' ');
  const c = /^(?:the )?(?:full |ground state )?(?:electron(?:ic)? config(?:uration)?|spdf(?: notation)?)(?: (?:for|of))? (?:an? )?([a-z]+)$/i.exec(s) ?? /^([a-z]+) electron(?:ic)? config(?:uration)?$/i.exec(s);
  if (c) {
    const e = findElement(c[1]);
    return e && (e.name.toLowerCase() === c[1].toLowerCase() || c[1].length <= 2 || /^(?:alumin|c[a]?esium|sulph)/i.test(c[1])) ? solveConfig(e) : null;
  }
  const p = /^(?:how many )?(?:number of )?(?:protons|neutrons|electrons|subatomic particles)(?:(?:,| and|, and| or)? ?(?:protons|neutrons|electrons))*(?: are(?: there)?)? (?:in|of|for) (?:an? )?(?:atom of )?(.+)$/i.exec(s);
  if (!p) return null;
  const t = p[1].replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, (ch) => '0123456789+-'['⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻'.indexOf(ch)]).replace(/ (?:atom|ion)$/i, '');
  const m = new RegExp(`^(\\d{1,3})?${ATOM}(?:[- ](\\d{1,3}))?(?:\\^?\\(?([1-4]?)([+−-])([1-4]?)\\)?)?$`).exec(t) ?? new RegExp(`^(\\d{1,3})?${ATOM}(?:[- ](\\d{1,3}))?(?:\\^?\\(?([1-4]?)([+−-])([1-4]?)\\)?)?$`, 'i').exec(t);
  const e = m && findElement(m[2]);
  if (!m || !e || (m[2].length > 2 && e.name.toLowerCase() !== m[2].toLowerCase() && !/^(?:alumin|c[a]?esium|sulph)/i.test(m[2]))) return null;
  return solveParticles(e, m[1] || m[3] ? Number(m[1] || m[3]) : null, m[5] ? Number(m[4] || m[6] || 1) * (m[5] === '+' ? 1 : -1) : 0);
}
export const similarAtoms = (p: ConfigProblem | ParticlesProblem, rand: () => number) =>
  p.kind === 'config' ? `electron configuration of ${pickFrom(ELEMENTS.slice(2, 36), rand).name.toLowerCase()}` : `protons, neutrons and electrons in ${pickFrom(['carbon-14', 'carbon-13', 'oxygen-18', 'Na+', 'Cl-', 'Mg2+', 'O2-', 'uranium-238', 'uranium-235', 'iron-56', 'Al3+', 'chlorine-37', 'potassium-40', 'Ca2+', 'F-', 'gold-197', 'hydrogen-3', 'Li+'], rand)}`;
