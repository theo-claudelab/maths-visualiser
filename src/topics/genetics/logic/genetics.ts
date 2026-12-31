import type { Step } from '@/core/steps/types';
import type { Worked } from '@/core/worked';
import { nearly, pickFrom, right, unclear, words, wrong } from '@/core/worked';

export interface CrossProblem extends Worked {
  kind: 'cross';
  /** What each parent can pass on: across the top, and down the side. */
  top: string[];
  side: string[];
  /** One row for each on the side. */
  grid: string[][];
  /** The genotype whose chance was asked for. */
  want: string | null;
}
export interface StrandProblem extends Worked {
  kind: 'dna' | 'rna' | 'protein';
  bases: string;
  /** What's opposite each base (or the amino acid for each three). */
  made: string[];
}
export type GeneticsProblem = CrossProblem | StrandProblem;
export class GeneticsError extends Error {}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** "Bb" → B, b; "AaBb" → AB, Ab, aB, ab. */
const gametes = (g: string) => (g.length === 2 ? [...g] : [g[0], g[1]].flatMap((a) => [g[2], g[3]].map((b) => a + b)));
/** Capital first: b from one side and B from the other is written Bb. */
const pair = (a: string, b: string) => [...a].map((c, i) => (c < b[i] ? c + b[i] : b[i] + c)).join('');
const shows = (g: string) => [...g.matchAll(/../g)].map(([p]) => p[0]).join('');
const count = (xs: string[]) => xs.reduce<Map<string, number>>((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
const genesOk = (g: string) => /^([A-Za-z])([A-Za-z])(?:([A-Za-z])([A-Za-z]))?$/.test(g) && g[0].toLowerCase() === g[1].toLowerCase() && (g.length === 2 || (g[2].toLowerCase() === g[3].toLowerCase() && g[0].toLowerCase() !== g[2].toLowerCase()));
const tidy = (g: string) => g.replace(/(.)(.)/g, (_, a: string, b: string) => (a > b ? b + a : a + b));

function solveCross(a: string, b: string, want: string | null): CrossProblem {
  const [p, q] = [tidy(a), tidy(b)];
  const [top, side] = [gametes(p), gametes(q)];
  const grid = side.map((s) => top.map((t) => pair(t, s)));
  const all = grid.flat();
  const n = all.length;
  const types = [...count(all)].sort(([x], [y]) => (x < y ? -1 : 1));
  const looks = [...count(all.map(shows))].sort(([x], [y]) => (x < y ? -1 : 1));
  const g = looks.reduce((d, [, c]) => gcd(c, d), 0);
  const ratio = looks.map(([, c]) => c / g);
  const trait = (s: string) => [...s].map((c) => (c < 'a' ? `the **${c}** trait` : `the recessive **${c}** trait`)).join(' and ');
  const frac = (c: number) => { const d = gcd(c, n); return c === 0 ? '0' : c === n ? '1' : `\\frac{${c / d}}{${n / d}}`; };
  const steps: Step[] = [
    { title: 'Write what each parent can pass on', latex: `${words(p)} \\rightarrow ${words([...new Set(top)].join(', '))} \\qquad ${words(q)} \\rightarrow ${words([...new Set(side)].join(', '))}`, explanation: p.length === 2 ? 'Each parent has two alleles, and passes on **one** of them.' : 'Each egg or sperm gets **one** allele from each pair, in every combination.', hint: 'Each parent passes on one allele from each pair.' },
    { title: 'Fill in the Punnett square', explanation: 'Put one parent across the top and the other down the side. Each box gets one from the top and one from the side, capital letter first.', hint: 'Combine the letter from the top with the one from the side.', tone: 'key' },
    { title: 'Count the genotypes', latex: types.map(([t, c]) => `${c}\\,${words(t)}`).join(' : '), explanation: `Out of ${n} boxes.`, hint: 'How many boxes have each pair of letters?' },
  ];
  let start = `${words(p)} \\times ${words(q)}`;
  if (want) {
    const c = all.filter((x) => x === want).length;
    start += `\\quad P(${words(want)})`;
    steps.push({ title: 'Answer', latex: `P(${words(want)}) = ${frac(c)} = ${(c / n) * 100}\\%`, explanation: `**${want}** is in ${c} of the ${n} boxes. That's the chance for **each** child, every time.`, tone: 'result' });
    return { kind: 'cross', top, side, grid, want, steps, start: [{ id: 'q', tex: start }], say: undefined, like: '25% or 1/4', check: (s) => markChance(s, c / n) };
  }
  steps.push({ title: 'Answer', latex: looks.length === 1 ? words(`all show ${looks[0][0]}`) : ratio.join(' : '), explanation: `One capital letter is enough to show the dominant trait. ${looks.map(([t, c]) => `${c} out of ${n} show ${trait(t)}`).join('; ')}.`, tone: 'result' });
  return {
    kind: 'cross', top, side, grid, want, steps, start: [{ id: 'q', tex: start }],
    say: looks.length > 1 ? 'Find the phenotype ratio, dominant first' : 'What fraction of the children show the dominant trait?',
    like: looks.length > 1 ? '3:1' : '100% or 0%',
    check(s) {
      if (looks.length === 1) return /^\s*all\b/i.test(s) ? right() : markChance(s, looks[0][0] < 'a' ? 1 : 0);
      const got = s.match(/\d+/g)?.map(Number);
      if (!got || got.length < 2) return unclear(`Write a ratio with ${ratio.length} numbers, like ${ratio.length === 2 ? '3:1' : '9:3:3:1'}.`);
      const d = got.reduce(gcd, 0) || 1;
      const low = got.map((x) => x / d);
      if (low.join() === ratio.join()) return right();
      if ([...low].sort().join() === [...ratio].sort().join()) return nearly('Right numbers, but put the dominant one first.');
      return wrong('Not quite. Any box with a capital letter shows the dominant trait.');
    },
  };
}
function markChance(s: string, want: number) {
  const m = /^\D*(\d+(?:\.\d+)?)\s*(?:(%|percent)|(?:\/|in|out of)\s*(\d+))?/i.exec(s);
  if (!m) return unclear('Write a percentage or a fraction, like 25% or 1/4.');
  const v = m[2] ? Number(m[1]) / 100 : m[3] ? Number(m[1]) / Number(m[3]) : Number(m[1]) > 1 ? Number(m[1]) / 100 : Number(m[1]);
  return Math.abs(v - want) < 0.001 ? right() : wrong('Not quite. Count the boxes, then divide by how many there are.');
}

const CODONS = 'UUU UUC=Phe|UUA UUG CUU CUC CUA CUG=Leu|AUU AUC AUA=Ile|AUG=Met|GUU GUC GUA GUG=Val|UCU UCC UCA UCG AGU AGC=Ser|CCU CCC CCA CCG=Pro|ACU ACC ACA ACG=Thr|GCU GCC GCA GCG=Ala|UAU UAC=Tyr|UAA UAG UGA=Stop|CAU CAC=His|CAA CAG=Gln|AAU AAC=Asn|AAA AAG=Lys|GAU GAC=Asp|GAA GAG=Glu|UGU UGC=Cys|UGG=Trp|CGU CGC CGA CGG AGA AGG=Arg|GGU GGC GGA GGG=Gly';
export const AMINO: Record<string, string> = Object.fromEntries(CODONS.split('|').flatMap((r) => { const [cs, a] = r.split('='); return cs.split(' ').map((c) => [c, a]); }));

function solveStrand(kind: StrandProblem['kind'], text: string): StrandProblem {
  const bases = text.toUpperCase().replace(/[^A-Z]/g, '');
  const from = kind === 'protein' ? 'AUGC' : 'ATGC';
  const odd = [...bases].find((b) => !from.includes(b));
  if (odd) throw new GeneticsError(kind === 'protein' ? `mRNA is only made of A, U, G and C${odd === 'T' ? '. It has U where DNA has T' : ''}.` : `DNA is only made of A, T, G and C${odd === 'U' ? '. U is only in RNA' : ''}.`);
  const start = [{ id: 'q', tex: words(bases) }];
  if (kind === 'protein') {
    if (bases.length < 3) throw new GeneticsError('You need at least three bases: each amino acid is coded by three.');
    const threes = bases.match(/.{3}/g)!;
    const stop = threes.findIndex((c) => AMINO[c] === 'Stop');
    const made = threes.slice(0, stop < 0 ? undefined : stop + 1).map((c) => AMINO[c]);
    const answer = made.filter((a) => a !== 'Stop');
    return {
      kind, bases, made, start, say: undefined, like: 'Met, Ala, Gly',
      steps: [
        { title: 'Split it into threes', latex: threes.map(words).join('\\;|\\;'), explanation: 'Every three bases is a **codon**.', hint: 'How many bases code for one amino acid?' },
        { title: 'Look up each codon', latex: made.map((a, i) => `${words(threes[i])} \\to ${words(a)}`).join(',\\; '), explanation: `Use a codon chart.${made[0] === 'Met' ? ' **AUG** is also the signal to start.' : ''}${stop >= 0 ? ` **${threes[stop]}** means stop, so nothing after it is used.` : ''}`, hint: 'Find each one in a codon chart.', tone: 'key' },
        { title: 'Answer', latex: words(answer.join(' – ') || 'Nothing: it starts with a stop'), tone: 'result' },
      ],
      check(s) {
        const got = s.match(/[A-Za-z]+/g)?.map((x) => x.slice(0, 3).toLowerCase()).filter((x) => x !== 'sto') ?? [];
        if (!got.length) return unclear('Type the amino acids, like Met, Ala.');
        return got.join() === answer.map((a) => a.toLowerCase()).join() ? right() : wrong('Not quite. Split it into threes, then look up each one.');
      },
    };
  }
  const to: Record<string, string> = kind === 'rna' ? { A: 'U', T: 'A', G: 'C', C: 'G' } : { A: 'T', T: 'A', G: 'C', C: 'G' };
  const made = [...bases].map((b) => to[b]);
  const answer = made.join('');
  return {
    kind, bases, made, start, say: undefined, like: kind === 'rna' ? 'AUGC' : 'ATGC',
    steps: [
      { title: 'Remember the pairs', latex: kind === 'rna' ? words('A–U,  T–A,  G–C') : words('A–T,  G–C'), explanation: kind === 'rna' ? 'mRNA uses **U** instead of T, so an A in the DNA pairs with U.' : 'A always pairs with T, and G with C.', hint: 'Which base goes with which?', tone: 'key' },
      { title: 'Match each base', latex: `\\begin{array}{${'c'.repeat(Math.min(bases.length, 30))}} ${[...bases].slice(0, 30).map(words).join(' & ')} \\\\ ${made.slice(0, 30).map(words).join(' & ')} \\end{array}`, explanation: 'Work along the strand one base at a time.', hint: 'Go one letter at a time.' },
      { title: 'Answer', latex: words(answer), explanation: kind === 'rna' ? 'This is taking the strand you gave as the **template** strand.' : 'The new strand runs the opposite way to the first.', tone: 'result' },
    ],
    check(s) {
      const got = s.toUpperCase().replace(/[^A-Z]/g, '');
      if (!got) return unclear('Type the bases, like ATGC.');
      if (got === answer) return right();
      if (kind === 'rna' && got.replace(/T/g, 'U') === answer) return nearly('Nearly: mRNA has U instead of T.');
      return got.length !== answer.length ? wrong(`It should be ${answer.length} bases long, the same as the first strand.`) : wrong('Not quite. Check each pair.');
    },
  };
}

const SEQ = '([ACGTUacgtu][ACGTUacgtu\\s-]{2,}[ACGTUacgtu])';
export function readGenetics(input: string): GeneticsProblem | null {
  const s = input.trim().replace(/[?.!]+$/, '').replace(/\s+/g, ' ');
  let m = /^(?:(?:draw )?(?:a |the )?(?:punnett? squares?|genetic cross|cross)(?: (?:for|of))? ?:? ?)?([A-Za-z]{2}|[A-Za-z]{4}) (?:x|×|and|crossed with) ([A-Za-z]{2}|[A-Za-z]{4})(?:,? ?(?:(?:what is |find )?(?:the )?(?:chance|probability|percent(?:age)?|odds) (?:of|for)|p) ?\(?([A-Za-z]{2}|[A-Za-z]{4})\)?)?$/i.exec(s);
  if (m) {
    const [, a, b, w] = m;
    const named = /pun|cross/i.test(s);
    if (!genesOk(a) || !genesOk(b) || a.toLowerCase() !== b.toLowerCase() || !/[A-Z]/.test(a + b)) {
      if (named) throw new GeneticsError('Write both parents with the same letters, like "Bb x bb" or "AaBb x AaBb".');
      return null;
    }
    if (w && w.toLowerCase() !== a.toLowerCase()) throw new GeneticsError(`Ask about the same letters as the parents, like "chance of ${a.toLowerCase()}".`);
    return solveCross(a, b, w ? tidy(w) : null);
  }
  m = new RegExp(`^(?:find |write |what is )?(?:the )?(?:complementary|matching|other|opposite)(?: dna)?(?: strand| bases?| sequence| dna)*(?: of| to| for)? ?:? ${SEQ}$`, 'i').exec(s);
  if (m) return solveStrand('dna', m[1]);
  m = new RegExp(`^(?:transcribe|(?:find |what is )?(?:the )?m-?rna (?:made )?(?:from|of|for)|(?:dna )?to m?rna)(?: (?:the )?(?:dna|template)(?: strand)?)? ?:? ${SEQ}(?: (?:to|into) m?rna)?$`, 'i').exec(s) ?? new RegExp(`^${SEQ} (?:to|into) m?rna$`, 'i').exec(s);
  if (m) return solveStrand('rna', m[1]);
  m = new RegExp(`^(?:find |what is |what are )?(?:the )?(?:amino acids?|protein|codons?)(?: sequence)?(?: made)?(?: from| for| of)? ?:? ${SEQ}$`, 'i').exec(s);
  return m ? solveStrand('protein', m[1]) : null;
}

export function similarGenetics(p: GeneticsProblem, rand: () => number): string {
  const strand = (from: string, n: number) => Array.from({ length: n }, () => pickFrom([...from], rand)).join('');
  if (p.kind === 'dna') return `complementary strand of ${strand('ATGC', 8)}`;
  if (p.kind === 'rna') return `mRNA from ${strand('ATGC', 9)}`;
  if (p.kind === 'protein') return `amino acids for AUG${Array.from({ length: 3 }, () => pickFrom(Object.keys(AMINO).filter((c) => AMINO[c] !== 'Stop'), rand)).join('')}`;
  if (p.kind !== 'cross') return '';
  const l = pickFrom([...'ABDEGHRT'], rand);
  const one = () => pickFrom([`${l}${l}`, `${l}${l.toLowerCase()}`, `${l}${l.toLowerCase()}`, `${l.toLowerCase()}${l.toLowerCase()}`], rand);
  if (p.top.length === 4) return pickFrom(['RrYy x RrYy', 'AaBb x AaBb', 'AaBb x aabb', 'RrYy x rryy', 'TtGg x TtGg'], rand);
  const [a, b] = [one(), one()];
  // Two of the same kind of pure parent has nothing to work out
  const fair = a[0] === a[1] && b[0] === b[1] ? `${l}${l.toLowerCase()}` : a;
  return `${fair} x ${b}${p.want ? `, chance of ${pickFrom([`${l}${l}`, `${l}${l.toLowerCase()}`, `${l.toLowerCase()}${l.toLowerCase()}`], rand)}` : ''}`;
}
