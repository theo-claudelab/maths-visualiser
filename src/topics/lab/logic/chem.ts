import type { Worked } from '@/core/worked';
import { nearly, numberTex, pickFrom, right, unclear, words, wrong } from '@/core/worked';
import { AR, atomsIn, formulaTex, massOf, pretty } from '@/topics/chemistry/logic/formula';
import { LabError, NUMBER, checkNumber, num, round } from './shared';

// ─── pH ─────────────────────────────────────────────────────────────────────

const ACIDS: Record<string, number> = { HCl: 1, HBr: 1, HI: 1, HNO3: 1, HClO4: 1, H2SO4: 2 };
const BASES: Record<string, number> = { NaOH: 1, KOH: 1, LiOH: 1, 'Ca(OH)2': 2, 'Ba(OH)2': 2 };
const CALLED: Record<string, string> = { 'hydrochloric acid': 'HCl', 'nitric acid': 'HNO3', 'sulfuric acid': 'H2SO4', 'sulphuric acid': 'H2SO4', 'sodium hydroxide': 'NaOH', 'potassium hydroxide': 'KOH' };
const WEAK = /^(?:CH3COOH|HF|NH3|H2CO3|H3PO4|acetic acid|ethanoic acid|vinegar|ammonia)$/i;
export interface PhProblem extends Worked {
  kind: 'ph';
  ph: number;
}
const H = '[\\mathrm{H}^+]';
const OH = '[\\mathrm{OH}^-]';
const sci = (v: number) => { const [m, e] = v.toExponential(2).split('e'); return Number(e) >= -2 ? numberTex(Number(v.toPrecision(3))) : `${Number(m)} \\times 10^{${Number(e)}}`; };
const feel = (ph: number) => (ph < 6.995 ? 'acidic' : ph > 7.005 ? 'basic' : 'neutral');
const near = (ph: number) => ([[1.5, 'stomach acid'], [2.7, 'lemon juice'], [3.5, 'orange juice'], [4.6, 'tomatoes'], [5.6, 'black coffee or rain'], [6.7, 'milk'], [7.4, 'pure water or blood'], [8.6, 'seawater or baking soda'], [11, 'soap'], [12.4, 'ammonia cleaner'], [13.2, 'bleach'], [99, 'drain cleaner']] as [number, string][]).find(([m]) => ph < m)![1];

export function readPh(input: string): PhProblem | null {
  const s = input.trim().replace(/[?]+$/, '').replace(/−/g, '-').replace(/\s+/g, ' ').replace(/^(?:what(?:'s| is)|find|calculate) (?:the )?/i, '').replace(/₂/g, '2').replace(/₃/g, '3').replace(/₄/g, '4').replace(/⁺/g, '+').replace(/⁻(?!\d|[⁰¹²³⁴⁵⁶⁷⁸⁹])/g, '-');
  const solution = new RegExp(`^(pH|pOH) of (?:an? )?(${NUMBER}) ?(?:M|mol/L|mol/dm3|mol/dm³|molar|mol dm-3) (?:solution of )?(.+?)(?: solution)?$`, 'i').exec(s);
  const ions = new RegExp(`^(pH|pOH)?(?: of| when| if| for)?(?: a solution with)? ?\\[?(H3O|H|OH)\\^?[+-]?\\]? ?(?:=|of|is|concentration) ?(${NUMBER}) ?(?:M|mol/L|mol/dm3|mol/dm³)?$`, 'i').exec(s);
  const back = new RegExp(`^(?:the )?\\[?(H|H3O|OH|hydrogen ion|hydronium|hydroxide)\\^?[+-]?\\]?(?: concentration)? (?:of|at|for|when|from|if)(?: a solution with)?(?: the)? pH ?(?:is|of|=)? ?(\\d+(?:\\.\\d+)?)$`, 'i').exec(s) ?? null;
  const ratio = /^(?:how (?:many times )?(?:much )?more (?:acidic|basic) is )pH (\d+(?:\.\d+)?) than pH (\d+(?:\.\d+)?)$/i.exec(input.trim().replace(/[?]+$/, ''));
  const line = (title: string, latex: string, explanation: string, hint?: string, tone?: 'key' | 'result') => ({ title, latex, explanation, hint, tone });
  const limit = (ph: number) => { if (ph < -1.5 || ph > 15.5) throw new LabError("That's stronger than any real solution. Check the concentration."); };
  const end = (ph: number) => line('Answer', `\\mathrm{pH} = ${round(ph, 2)}`, `That's **${feel(ph)}**, like ${near(ph)}.`, undefined, 'result');
  if (ratio) {
    const [x, y] = [Number(ratio[1]), Number(ratio[2])];
    const times = 10 ** Math.abs(x - y);
    return { kind: 'ph', ph: x, start: [{ id: 'q', tex: `\\mathrm{pH}\\ ${x}${words(' and ')}\\mathrm{pH}\\ ${y}` }], like: '100', say: 'Work out', check: checkNumber(Number(times.toPrecision(3)), 'Not quite. Each step of pH is ten times.'), steps: [line('Find the difference', `${Math.max(x, y)} - ${Math.min(x, y)} = ${round(Math.abs(x - y), 2)}`, 'The **lower** pH is the more acidic one.', 'How many steps apart are they?'), line('Each step is ten times', `10^{${round(Math.abs(x - y), 2)}} = ${numberTex(Number(times.toPrecision(3)))}`, 'The pH scale is logarithmic, like earthquakes and decibels.', 'What is 10 to that power?', 'key'), line('Answer', `${numberTex(Number(times.toPrecision(3)))}${words(' times')}`, `pH ${Math.min(x, y)} is the more acidic.`, undefined, 'result')] };
  }
  if (back) {
    const ph = Number(back[2]);
    if (ph > 14) throw new LabError('pH usually runs from 0 to 14.');
    const oh = /^(?:OH|hydroxide)$/i.test(back[1]);
    const power = oh ? 14 - ph : ph;
    const v = 10 ** -power;
    return { kind: 'ph', ph, start: [{ id: 'q', tex: `\\mathrm{pH} = ${ph}` }], say: 'Find the', like: '3.2 × 10^-4', check: checkNumber(v, 'Not quite. It is 10 to the power of minus the pH.'), steps: [...(oh ? [line('Change pH to pOH', `\\mathrm{pOH} = 14 - ${ph} = ${round(power, 2)}`, 'The two always add up to 14 at 25 °C.', 'pH and pOH add up to what?')] : []), line('Undo the log', `${oh ? OH : H} = 10^{-${oh ? '\\mathrm{pOH}' : '\\mathrm{pH}'}} = 10^{-${round(power, 2)}}`, 'pH is minus the log of the concentration, so go back with a power of 10.', 'What is the opposite of a log?', 'key'), line('Answer', `${oh ? OH : H} = ${sci(v)}${words(' mol/L')}`, `The solution is **${feel(ph)}**, like ${near(ph)}.`, undefined, 'result')] };
  }
  if (ions) {
    const oh = /^OH$/i.test(ions[2]);
    const c = num(ions[3]);
    const p = -Math.log10(c);
    const ph = oh ? 14 - p : p;
    limit(ph);
    return { kind: 'ph', ph, start: [{ id: 'q', tex: `${oh ? OH : H} = ${sci(c)}` }], say: 'Find the pH when', like: '3.5', check: checkNumber(round(ph, 2), 'Not quite. Use minus the log.', 0.02), steps: [line('Use the equation', `${oh ? '\\mathrm{pOH}' : '\\mathrm{pH}'} = -\\log_{10} ${oh ? OH : H}`, 'The p means "minus the log of".', 'What does the p in pH mean?', 'key'), line('Put the number in', `-\\log_{10}(${sci(c)}) = ${round(p, 2)}`, 'Use the **log** button, not ln.', 'Which button is it?'), ...(oh ? [line('Change pOH to pH', `14 - ${round(p, 2)} = ${round(ph, 2)}`, 'The two add up to 14 at 25 °C.', 'pH and pOH add up to what?')] : []), end(ph)] };
  }
  if (!solution) return null;
  const c = num(solution[2]);
  const who = solution[3].trim();
  const f = CALLED[who.toLowerCase()] ?? [...Object.keys(ACIDS), ...Object.keys(BASES)].find((k) => k.toLowerCase() === who.toLowerCase());
  if (!f) {
    if (WEAK.test(who)) throw new LabError(`${/[a-z]{3}/.test(who) ? who : pretty(who)} is weak, so its pH also depends on its Ka. I can do strong acids and bases, like HCl and NaOH.`);
    return null;
  }
  const base = f in BASES;
  const each = base ? BASES[f] : ACIDS[f];
  const ion = c * each;
  const p = -Math.log10(ion);
  const ph = base ? 14 - p : p;
  limit(ph);
  const want = /oh/i.test(solution[1]) ? 14 - ph : ph;
  return {
    kind: 'ph', ph, start: [{ id: 'q', tex: `${sci(c)}${words(' M ')}${formulaTex(f)}` }], say: 'Find the', like: '2.3',
    check: checkNumber(round(want, 2), base ? 'Not quite. A base gives you pOH first: take it from 14.' : 'Not quite. Use minus the log of [H⁺].', 0.02),
    steps: [
      line(`Find ${base ? '[OH⁻]' : '[H⁺]'}`, `${base ? OH : H} = ${each > 1 ? `${each} \\times ` : ''}${sci(c)}${each > 1 ? ` = ${sci(ion)}` : ''}${words(' mol/L')}`, `${pretty(f)} is a strong ${base ? 'base' : 'acid'}, so it splits up completely.${each > 1 ? ` Each one gives **${each}** ions.` : ''}`, 'Does all of it split into ions?'),
      line('Take minus the log', `${base ? '\\mathrm{pOH}' : '\\mathrm{pH}'} = -\\log_{10}(${sci(ion)}) = ${round(p, 2)}`, 'The p means "minus the log of".', 'What does the p in pH mean?', 'key'),
      ...(base ? [line('Change pOH to pH', `\\mathrm{pH} = 14 - ${round(p, 2)} = ${round(ph, 2)}`, 'The two add up to 14 at 25 °C.', 'pH and pOH add up to what?')] : []),
      ...(/oh/i.test(solution[1]) ? [line('Answer', `\\mathrm{pOH} = ${round(14 - ph, 2)}`, `Its pH is ${round(ph, 2)}, like ${near(ph)}.`, undefined, 'result')] : [end(ph)]),
    ],
  };
}
export const similarPh = (_: unknown, rand: () => number) => pickFrom([() => `pH of ${pickFrom([0.1, 0.01, 0.001, 0.05, 0.02, 0.5, 0.2, 0.005], rand)} M ${pickFrom(['HCl', 'HNO3', 'NaOH', 'KOH', 'HBr'], rand)}`, () => `[H+] when pH is ${round(1 + rand() * 12, 1)}`, () => `pH when [H+] = ${Math.ceil(rand() * 9)} x 10^-${2 + Math.floor(rand() * 9)}`], rand)();

// ─── Empirical formulas ─────────────────────────────────────────────────────

export interface EmpiricalProblem extends Worked {
  kind: 'empirical';
  rows: { el: string; given: number; moles: number; ratio: number; n: number }[];
  formula: string;
}
const write = (rows: { el: string; n: number }[], k = 1) => rows.map((r) => `${r.el}${r.n * k > 1 ? r.n * k : ''}`).join('');
export function readEmpirical(input: string): EmpiricalProblem | null {
  const s = input.trim().replace(/[?.]+$/, '');
  if (!/\b(?:empirical|molecular) formula\b/i.test(s)) return null;
  const parts = [...s.matchAll(/(\d+(?:\.\d+)?) ?(%|g)(?: of)? ([A-Z][a-z]?)(?![a-z])/g)].map((m) => ({ el: m[3], given: Number(m[1]), unit: m[2] }));
  const alt = parts.length ? parts : [...s.matchAll(/(?<![a-zA-Z])([A-Z][a-z]?)[: ]+(\d+(?:\.\d+)?) ?(%|g)/g)].map((m) => ({ el: m[1], given: Number(m[2]), unit: m[3] }));
  if (alt.length < 2) return null;
  const bad = alt.find((p) => !(p.el in AR));
  if (bad) throw new LabError(`${bad.el} isn't an element I know.`);
  const total = alt.reduce((n, p) => n + p.given, 0);
  if (alt[0].unit === '%' && Math.abs(total - 100) > 1.5) throw new LabError(`The percentages should add up to 100. These come to ${round(total, 1)}.`);
  const raw = alt.map((p) => ({ el: p.el, given: p.given, moles: p.given / AR[p.el] }));
  const least = Math.min(...raw.map((r) => r.moles));
  const times = [1, 2, 3, 4, 5, 6].find((k) => raw.every((r) => Math.abs((r.moles / least) * k - Math.round((r.moles / least) * k)) < 0.06 * k ** 0.5)) ?? 1;
  const rows = raw.map((r) => ({ ...r, ratio: r.moles / least, n: Math.max(1, Math.round((r.moles / least) * times)) }));
  const empirical = write(rows);
  const own = massOf(atomsIn(empirical)!);
  const mass = Number(/(?:molar mass|molecular mass|mr|relative formula mass)(?: is| of| =)? ?(\d+(?:\.\d+)?)/i.exec(s)?.[1] ?? 0);
  const k = mass ? Math.round(mass / own) : 1;
  if (mass && (k < 1 || Math.abs(mass / own - k) > 0.08)) throw new LabError(`The molar mass should be a multiple of ${own}, the mass of ${pretty(empirical)}.`);
  const formula = write(rows, k);
  const unit = alt[0].unit === '%' ? '\\%' : '\\text{ g}';
  const canon = (f: string) => { const at = atomsIn(f); return at && Object.keys(at).sort().map((e) => e + at[e]).join(); };
  return {
    kind: 'empirical', rows, formula,
    start: [{ id: 'q', tex: alt.map((p) => `${p.given}${unit}\\ \\mathrm{${p.el}}`).join(',\\ ') }], say: `Find the ${mass ? 'molecular' : 'empirical'} formula`, like: 'CH2O',
    check(a) {
      const c = canon(a.trim());
      if (!c) return unclear('Type a formula, like CH2O.');
      if (c === canon(formula)) return right();
      if (mass && c === canon(empirical)) return nearly("That's the empirical formula. Now use the molar mass.");
      return wrong('Not quite. Divide each by its atomic mass, then by the smallest.');
    },
    steps: [
      ...(unit === '\\%' ? [{ title: 'Imagine you have 100 g', latex: alt.map((p) => `${p.given}${words(' g ')}\\mathrm{${p.el}}`).join(',\\ '), explanation: 'Then each percentage is just that many grams.', hint: 'What would 100 g of it contain?' }] : []),
      { title: 'Change grams to moles', latex: `\\begin{array}{l} ${rows.map((r) => `\\mathrm{${r.el}}: ${r.given} \\div ${AR[r.el]} = ${round(r.moles, 3)}`).join(' \\\\ ')} \\end{array}`, explanation: 'Divide each by its atomic mass, from the periodic table.', hint: 'What is each atomic mass?', tone: 'key' },
      { title: 'Divide by the smallest', latex: `\\begin{array}{l} ${rows.map((r) => `\\mathrm{${r.el}}: ${round(r.moles, 3)} \\div ${round(least, 3)} = ${round(r.ratio, 2)}`).join(' \\\\ ')} \\end{array}`, explanation: times === 1 ? 'They should be very close to whole numbers.' : `Not all whole numbers yet, so multiply them all by **${times}**: ${rows.map((r) => r.n).join(' : ')}.`, hint: 'Which is the smallest number of moles?' },
      { title: mass ? 'Empirical formula' : 'Answer', latex: formulaTex(empirical), explanation: 'The simplest whole-number ratio of atoms.', tone: mass ? undefined : 'result' },
      ...(mass ? [{ title: 'Use the molar mass', latex: `${mass} \\div ${own} = ${k}`, explanation: `One ${pretty(empirical)} weighs ${own}, so the real molecule is ${k} of them.`, hint: 'How many times bigger is the real molecule?' }, { title: 'Answer', latex: formulaTex(formula), explanation: `Every number multiplied by ${k}.`, tone: 'result' as const }] : []),
    ],
  };
}
const KNOWN = ['CH2O', 'C2H6O', 'CO2', 'Fe2O3', 'MgO', 'Al2O3', 'C3H8', 'CaCO3', 'NaCl', 'C2H5', 'SO3', 'P2O5', 'KNO3', 'Na2SO4', 'CuO', 'NH3'];
export const similarEmpirical = (_: unknown, rand: () => number) => {
  const at = atomsIn(pickFrom(KNOWN, rand))!;
  return `empirical formula of ${Object.entries(at).map(([k, n]) => `${round((AR[k] * n * 100) / massOf(at), 1)}% ${k}`).join(', ')}`;
};
