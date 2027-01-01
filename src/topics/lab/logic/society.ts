import type { Worked } from '@/core/worked';
import { nearly, numberTex, right, threeFigures, unclear, words, wrong } from '@/core/worked';
import { LabError, checkNumber, round } from './shared';

const three = (v: number) => numberTex(threeFigures(v).value);

// ─── Hardy–Weinberg ─────────────────────────────────────────────────────────

export interface HardyProblem extends Worked {
  kind: 'hardy';
  p: number;
  q: number;
}
export function readHardy(input: string): HardyProblem | null {
  const s = input.trim().toLowerCase().replace(/²/g, '2').replace(/\^/g, '').replace(/\s+/g, ' ');
  if (!/hardy|\bq2\b|\bp2\b|allele frequenc/.test(s)) return null;
  const at = (re: RegExp) => { const m = re.exec(s); return m ? Number(m[1]) / (m[2] === '%' ? 100 : 1) : null; };
  const q2 = at(/(?:\bq2\b|recessive(?: phenotype| trait)?)(?: is| =|:)? ?(\d*\.?\d+) ?(%?)/) ?? at(/(\d*\.?\d+) ?(%)(?: of [a-z ]+?)?(?: show| have| are| with| express)?[a-z ]*recessive/);
  const p2 = at(/\bp2\b(?: is| =|:)? ?(\d*\.?\d+) ?(%?)/);
  const q1 = at(/\bq(?: is| =|:)? ?(\d*\.?\d+) ?(%?)/);
  const p1 = at(/\bp(?: is| =|:)? ?(\d*\.?\d+) ?(%?)/);
  const known = q2 !== null ? 'q^2' : p2 !== null ? 'p^2' : q1 !== null ? 'q' : p1 !== null ? 'p' : null;
  if (!known) return null;
  const given = (q2 ?? p2 ?? q1 ?? p1)!;
  if (!(given > 0 && given < 1)) throw new LabError('Frequencies go from 0 to 1.');
  const q = known === 'q^2' ? Math.sqrt(given) : known === 'q' ? given : 1 - (known === 'p^2' ? Math.sqrt(given) : given);
  const p = 1 - q;
  const r = (x: number) => round(x, 4);
  const [first, other] = known[0] === 'q' ? ['q', 'p'] : ['p', 'q'];
  const own = first === 'q' ? q : p;
  return {
    kind: 'hardy', p, q, start: [{ id: 'q', tex: `${known} = ${given}` }], say: 'Find the share of carriers (heterozygous) when', like: '0.48',
    check(a) { const c = checkNumber(2 * p * q, 'Not quite. Find p and q first, then work out 2pq.', 0.005); const res = c(/%/.test(a) ? String(parseFloat(a) / 100) : a); return res.status === 'incorrect' && Math.abs(parseFloat(a) - p * q) < 0.005 ? nearly("That's pq. There are two ways to be heterozygous, so double it.") : res; },
    steps: [
      { title: 'Know the two equations', latex: 'p + q = 1,\\qquad p^2 + 2pq + q^2 = 1', explanation: '**p** is the dominant allele and **q** the recessive one. The second equation is the people: AA, Aa and aa.', hint: 'One is about alleles, the other about individuals.', tone: 'key' },
      ...(known.length > 1 ? [{ title: 'Take the square root', latex: `${first} = \\sqrt{${given}} = ${r(own)}`, explanation: known === 'q^2' ? 'Only aa shows the recessive trait, so that share is $q^2$.' : 'AA is $p^2$.', hint: 'You know the square.' }] : []),
      { title: `Find ${other}`, latex: `${other} = 1 - ${r(own)} = ${r(1 - own)}`, explanation: 'The two alleles make up everything.', hint: 'They add up to 1.' },
      { title: 'Work out each genotype', latex: `\\begin{array}{l} \\mathrm{AA}: p^2 = ${r(p * p)} \\\\ \\mathrm{Aa}: 2pq = ${r(2 * p * q)} \\\\ \\mathrm{aa}: q^2 = ${r(q * q)} \\end{array}`, explanation: 'Check: they add up to 1.', hint: 'Put p and q into the second equation.' },
      { title: 'Answer', latex: `2pq = ${r(2 * p * q)} = ${round(200 * p * q, 2)}\\%${words(' carriers')}`, explanation: 'This only holds with no mutation, migration, selection or chance, and random mating. Real populations that drift from it are evolving.', tone: 'result' },
    ],
  };
}
export const similarHardy = (_: unknown, rand: () => number) => (rand() < 0.5 ? `hardy weinberg q² = ${round((Math.ceil(rand() * 9) / 10) ** 2, 2)}` : `hardy weinberg p = ${round(Math.ceil(rand() * 19) / 20, 2)}`);

// ─── Supply and demand ──────────────────────────────────────────────────────

export interface MarketProblem extends Worked {
  kind: 'market';
  /** Quantity = a + b × price. */
  demand: [number, number];
  supply: [number, number];
  price: number;
  quantity: number;
  /** A price set by the government, if asked about. */
  fixed: number | null;
}
function line(s: string): [number, number] | null {
  const t = s.replace(/−/g, '-').replace(/\s+/g, '').replace(/^(?:is|:|=)?(?:q[ds]?=)?/i, '');
  const m = /^([+-]?\d+(?:\.\d+)?)?(?:([+-]?)(\d*(?:\.\d+)?)\*?p)?$/i.exec(t);
  const back = /^([+-]?)(\d*(?:\.\d+)?)\*?p([+-]\d+(?:\.\d+)?)?$/i.exec(t);
  if (back) return [Number(back[3] ?? 0), Number(`${back[1]}${back[2] || 1}`)];
  return m && m[1] !== undefined && m[3] !== undefined && m[2] ? [Number(m[1]), Number(`${m[2]}${m[3] || 1}`)] : null;
}
export function readMarket(input: string): MarketProblem | null {
  const s = input.trim().replace(/[?]+$/, '');
  const d = /demand\b[^\d+\-−qp]*((?:is |= ?)?(?:q[ds]? ?= ?)?[-−+\d.\s*p]+)/i.exec(s);
  const u = /supply\b[^\d+\-−qp]*((?:is |= ?)?(?:q[ds]? ?= ?)?[-−+\d.\s*p]+)/i.exec(s);
  const [demand, supply] = [d && line(d[1].trim()), u && line(u[1].trim())];
  if (!demand || !supply) return null;
  if (demand[1] >= 0) throw new LabError('Demand should go down as the price goes up, like 100 - 2P.');
  if (supply[1] <= 0) throw new LabError('Supply should go up as the price goes up, like 20 + 2P.');
  const price = (demand[0] - supply[0]) / (supply[1] - demand[1]);
  const quantity = demand[0] + demand[1] * price;
  if (price <= 0 || quantity <= 0) throw new LabError("These two never meet at a price above 0.");
  const cap = /(?:price (?:floor|ceiling|cap|of|is|at)|at a price of)[^\d]*(\d+(?:\.\d+)?)/i.exec(s);
  const fixed = cap ? Number(cap[1]) : null;
  const t = ([a, b]: [number, number]) => `${a} ${b < 0 ? '-' : '+'} ${Math.abs(b) === 1 ? '' : Math.abs(b)}P`;
  const gap = supply[1] - demand[1];
  const at = (l: [number, number]) => l[0] + l[1] * (fixed ?? 0);
  return {
    kind: 'market', demand, supply, price, quantity, fixed, like: 'price 20, quantity 60',
    start: [{ id: 'q', tex: `Q_d = ${t(demand)},\\quad Q_s = ${t(supply)}` }], say: 'Find the equilibrium price and quantity:',
    check(a) {
      const xs = (a.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      if (!xs.length) return unclear('Type the price and quantity, like 20, 60.');
      const ok = (x: number, y: number) => Math.abs(x - y) <= Math.max(0.011, Math.abs(y) * 0.01);
      if (!ok(xs[0], price)) return wrong(ok(xs[0], quantity) ? "That's the quantity. Give the price first." : 'Not quite. Set demand equal to supply.');
      return xs.length < 2 ? nearly('Right price. What about the quantity?') : ok(xs[1], quantity) ? right() : wrong('The price is right. Put it back in for the quantity.');
    },
    steps: [
      { title: 'Set them equal', latex: `${t(demand)} = ${t(supply)}`, explanation: 'At **equilibrium**, people want exactly as much as sellers offer.', hint: 'What is true where the lines cross?', tone: 'key' },
      { title: 'Solve for the price', latex: `${round(demand[0] - supply[0], 4)} = ${round(gap, 4)}P \\;\\Rightarrow\\; P = ${three(price)}`, explanation: 'Get the P terms on one side and the numbers on the other.', hint: 'Collect the P terms.' },
      { title: 'Put it back in for the quantity', latex: `Q = ${demand[0]} - ${Math.abs(demand[1])} \\times ${three(price)} = ${three(quantity)}`, explanation: 'Either equation gives the same answer, so use the other to check.', hint: 'Use either equation.' },
      { title: 'Answer', latex: `P = ${three(price)},\\quad Q = ${three(quantity)}`, explanation: fixed === null ? 'Above this price there is a surplus, and below it a shortage.' : undefined, tone: 'result' },
      ...(fixed === null ? [] : [{ title: `At a price of ${fixed}`, latex: `Q_d = ${three(at(demand))},\\quad Q_s = ${three(at(supply))}`, explanation: fixed === price ? "That's the equilibrium, so nothing changes." : fixed > price ? `More is supplied than wanted: a **surplus** of ${threeFigures(at(supply) - at(demand)).value}.` : `More is wanted than supplied: a **shortage** of ${threeFigures(at(demand) - at(supply)).value}.`, hint: 'Put that price into both equations.', tone: 'result' as const }]),
    ],
  };
}
export const similarMarket = (_: unknown, rand: () => number) => { const [b, d, p] = [1 + Math.floor(rand() * 4), 1 + Math.floor(rand() * 4), 5 + Math.floor(rand() * 25)]; const s0 = 5 * Math.floor(rand() * 8); return `demand ${s0 + (b + d) * p} - ${b}P, supply ${s0} + ${d}P`; };
