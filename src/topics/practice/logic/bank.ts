import { by, say, sayQuestion } from '@/core/region';
import { route } from '@/core/router';
import { similarQuestion } from '@/core/similar';
import type { CheckResult } from '@/core/steps/types';
import type { TopicModule } from '@/core/topic';
import type { Worked } from '@/core/worked';
import { topics } from '@/topics';
import { checkAlgebraAnswer } from '@/topics/algebra/logic/check';
import { checkArea } from '@/topics/area/logic/area';
import { checkAverages } from '@/topics/averages/logic/averages';
import { checkFactors } from '@/topics/factors/logic/factors';
import { checkFractions } from '@/topics/fractions/logic/fractions';
import { checkInequalityAnswer } from '@/topics/inequalities/logic/check';
import { checkLines } from '@/topics/lines/logic/lines';
import { checkPercent } from '@/topics/percentages/logic/percentages';
import { checkPolynomial } from '@/topics/polynomials/logic/check';
import { checkPythagoras } from '@/topics/pythagoras/logic/pythagoras';
import { checkQuadraticAnswer } from '@/topics/quadratics/logic/check';
import { checkRatio } from '@/topics/ratio/logic/ratio';
import { checkRearrange } from '@/topics/rearranging/logic/rearrange';
import { checkRounding } from '@/topics/rounding/logic/rounding';
import { checkSequence } from '@/topics/sequences/logic/sequences';
import { checkSimultaneous } from '@/topics/simultaneous/logic/simultaneous';
import { checkStandardForm } from '@/topics/standard-form/logic/standardForm';
import { checkSurds } from '@/topics/surds/logic/surds';
import { checkTrig } from '@/topics/trigonometry/logic/check';
import { topicsIn, weak } from './practice';
import type { Asked, Session } from './practice';

interface Skill {
  check: (answer: string, problem: any) => CheckResult;
  /** What to do, when the question doesn't say so itself. */
  say?: (q: string, problem: any) => string | undefined;
  /** What an answer looks like. */
  like: (problem: any) => string;
  /** Questions to make new ones from, instead of the topic's examples. */
  from?: string[];
  /** Questions where random numbers would spoil it (sin 37 isn't exact): swap for another in the same list instead. */
  sets?: string[][];
  /** Turns down new questions that came out silly. */
  fair?: (q: string) => boolean;
}
const bare = (q: string) => !/[a-z]{3,}/i.test(q);

/** "How many girls?" wants one number, though the working goes on to find the total. */
function checkOneOrAll(answer: string, p: any): CheckResult {
  const r = checkRatio(answer, p);
  if (p.kind !== 'fromPart' || r.status !== 'partial') return r;
  return checkRatio(answer, { ...p, values: p.values.slice(0, 1) });
}

/** The other subjects' problems say all this themselves. */
const worked: Skill = { check: (a, p: Worked) => p.check(a), say: (_, p: Worked) => p.say, like: (p: Worked) => p.like };
const verbs = (from: string[]): Skill => ({ ...worked, from });

const BANK: Record<string, Skill> = {
  derivatives: worked, integrals: worked, limits: worked, logs: worked, statistics: worked,
  physics: worked, chemistry: worked, 'chemistry-sums': worked, genetics: worked, 'biology-sums': worked, computing: worked, 'file-sizes': worked, 'geography-sums': worked,
  atoms: worked, acids: worked, empirical: worked, 'half-life': worked, circuits: worked, projectiles: worked, populations: worked, markets: worked, 'economics-sums': worked,
  'physics-terms': worked, 'chemistry-terms': worked, 'computer-science': worked, government: worked, economics: worked, psychology: worked, arts: worked,
  english: worked, 'us-history': worked, geography: worked, biology: worked,
  spanish: verbs(['yo form of hablar in the present', 'ellos form of comer in the preterite', 'tú form of vivir in the imperfect', 'nosotros form of tener in the future', 'él form of ser in the conditional', 'tú form of dormir in the present', 'yo form of hacer in the present perfect', 'él form of tener in the subjunctive']),
  french: verbs(['je form of parler in the present in French', 'nous form of finir in the present in French', 'tu form of avoir in the future in French', 'ils form of faire in the imparfait in French', 'il form of aller in the passé composé in French', 'je form of vouloir in the conditional in French', 'nous form of finir in the subjunctive in French']),
  german: verbs(['ich form of spielen in the present', 'du form of sprechen in the present', 'wir form of machen in the perfect', 'er form of lernen in the future', 'ihr form of sein in the present', 'ich form of gehen in the simple past']),
  fractions: { check: checkFractions, say: (q) => (bare(q) || /of/.test(q) ? 'Work out' : /^\d/.test(q) ? 'Write' : undefined), like: (p) => (p.wantFraction ? '11/12 or 1 3/4' : '24 or 0.375') },
  percentages: { check: checkPercent, say: (_, p) => ({ reverse: 'What was it before?', compound: 'How much is it worth at the end?', simple: 'How much is it worth at the end?', asPercent: 'Write', increase: undefined, decrease: undefined, change: 'Find the' }[p.kind as string]), like: (p) => (p.unit === 'percent' ? '25%' : p.unit === 'money' ? '$92.00' : '92') },
  ratio: { check: checkOneOrAll, like: (p) => (p.kind === 'oneToN' ? '1:2.5' : p.isRatio ? '2:3' : p.kind === 'share' || p.kind === 'difference' ? 'each amount, like 24, 36' : p.money ? '9.80' : '12'), fair: (q) => { const m = /^(\d+) .*[£$]([\d.]+)/.exec(q); return !m || Math.round(Number(m[2]) * 100) % Number(m[1]) === 0; } },
  factors: { check: checkFactors, say: (q) => (/^is/.test(q) ? undefined : 'Find the'), like: (p) => ({ primes: '2^3 × 3^2 × 5', isPrime: 'yes or no', factors: '1, 2, 3, 6', both: 'GCF 12, LCM 72' }[p.kind as string] ?? '12'), fair: (q) => !/^is \d*[024568] prime/.test(q) },
  rounding: { check: checkRounding, say: (q, p) => (p.kind === 'bounds' ? 'Find the' : /^\d/.test(q) ? 'Round' : undefined), like: (p) => (p.kind === 'bounds' ? '7.35 ≤ x < 7.45' : p.kind === 'estimate' ? '200' : '3.14') },
  'standard-form': { check: checkStandardForm, say: (q) => (/in standard|in scientific|as an/.test(q) ? 'Write' : 'Work out, in scientific notation'), like: (p) => (p.wantSF ? '4.5 × 10^4' : '45000') },
  surds: { check: checkSurds, say: (q) => (bare(q) ? (/^\d+\//.test(q) ? 'Rationalize the denominator' : 'Simplify fully') : undefined), like: () => '6√2', fair: (q) => !/√(?:1|4|9|16|25|36|49|64|81|100|121|144)(?!\d)/.test(q) },
  algebra: { check: checkAlgebraAnswer, say: (_, p) => (p.kind === 'substitute' ? 'Work out' : p.kind === 'simplify' ? 'Simplify' : undefined), like: (p) => ({ factorise: '3x(2x - 3)', substitute: '10', subject: 't = (v - u)/a' }[p.kind as string] ?? '2a + 7b') },
  linear: { check: (a, p) => checkInequalityAnswer(p.kind === 'equation' && !/[=<>≤≥]/.test(a) ? `${p.variable} = ${a}` : a, p.set, p.variable), say: () => 'Solve', like: (p) => (p.kind === 'equation' ? `${p.variable} = 5` : p.kind === 'double' ? `-2 < ${p.variable} ≤ 3` : `${p.variable} < 5`) },
  quadratics: { check: checkQuadraticAnswer, say: (q, p) => (p.kind === 'equation' ? 'Solve' : bare(q) ? 'Expand and simplify' : /^turning/.test(q) ? 'Find the' : undefined), like: (p) => (p.kind === 'square' ? '(x + 3)^2 - 4' : p.kind === 'equation' ? 'x = 2 or x = -3' : p.kind === 'factorise' ? '(x + 2)(x + 3)' : 'x^2 + 5x + 6') },
  polynomials: { check: checkPolynomial, say: (q) => (bare(q) ? 'Solve' : undefined), like: (p) => (p.kind === 'equation' ? 'x = 1, x = 2 or x = 3' : '(x - 1)(x + 2)(x + 3)'), from: ['x³ - 6x² + 11x - 6 = 0', 'factor x³ - 7x² + 7x + 15', 'x³ = 27'], sets: [['x³ = 8', 'x³ = 27', 'x³ = 64', 'x³ = 125', 'x³ = 216', 'x³ = 1000', 'x³ = -8', 'x³ = -27']] },
  simultaneous: { check: checkSimultaneous, say: () => 'Solve', like: () => 'x = 5, y = 1' },
  rearranging: { check: checkRearrange, like: (p) => `${p.subject} = …` },
  sequences: { check: checkSequence, say: (q) => (bare(q) ? 'Find the next term' : /^(?:nth|next|\d+th)/.test(q) ? 'Find the' : undefined), like: (p) => ({ nth: '4n - 1', next: '48, 96', first: '3, 7, 11, 15, 19', contains: 'yes or no' }[p.ask as string] ?? '79'), from: ['nth term of 3, 7, 11, 15', 'nth term of 20, 17, 14, 11', 'nth term of 2, 6, 12, 20, 30', 'next two terms of 3, 6, 12, 24', '20th term of 3, 7, 11, 15', 'is 151 in the sequence 3, 7, 11, 15?', 'first 5 terms of n² + 3'] },
  lines: { check: checkLines, say: (_, p) => ({ equation: 'Find the slope and where it crosses the y-axis', twoPoints: 'Find the equation of the line through', pointGradient: 'Find the equation of the line', parallel: 'Find the equation of the line', perpendicular: 'Find the equation of the line' }[p.kind as string]), like: (p) => (p.kind === 'equation' ? by('m = 2, b = 1', 'm = 2, c = 1') : 'y = 2x + 1'), from: ['y = 2x + 1', '2y + 4x = 8', '(1, 3) and (4, 9)', 'slope 3 through (2, 5)', 'parallel to y = 2x - 3 through (1, 6)', 'perpendicular to y = 2x + 1 through (4, 1)'] },
  pythagoras: { check: checkPythagoras, say: (_, p) => (p.kind === 'side' ? 'A right triangle. Find the missing side' : p.kind === 'distance' ? 'Find the' : undefined), like: (p) => (p.kind === 'check' ? 'yes or no' : '6.4 (1 decimal place) or √41'), from: ['shorter sides 5 and 7', 'hypotenuse 13, side 5', 'distance between (1, 2) and (7, 10)', 'is 5, 12, 13 a right triangle?'] },
  trigonometry: { check: checkTrig, say: (_, p) => ({ right: 'A right triangle', triangle: 'Triangle ABC', value: 'Write the exact value of', equation: 'Solve, from 0° to 360°' }[p.kind as string]), like: (p) => (p.kind === 'equation' ? '30, 150' : p.kind === 'value' ? '1/2 or √3/2' : '36.9, to 1 decimal place'), sets: [['sin 30', 'cos 60', 'tan 45', 'sin 60', 'cos 30', 'tan 60', 'sin 45', 'cos 45', 'tan 30', 'sin 0', 'cos 0', 'sin 90', 'cos 90'], ['sin x = 0.5', 'cos x = 0.5', 'tan x = 1', 'sin x = -0.5', 'cos x = -0.5', 'sin x = 1', 'cos x = 0', 'tan x = -1']] },
  area: { check: checkArea, say: () => 'Find the', like: () => '78.5 (1 decimal place) or 25π', from: ['area of a circle with radius 5 cm', 'area of a trapezoid parallel sides 3 and 5 height 4', 'circumference of a circle diameter 8', 'area of a sector radius 6 cm angle 60°', 'volume of a cylinder radius 3 height 10', 'surface area of a cone r = 3, h = 4', 'volume of a sphere radius 6 in terms of π', 'surface area of a rectangular prism 2cm by 3cm by 4cm'] },
  averages: { check: checkAverages, say: (_, p) => (p.kind === 'missing' ? 'Find x' : 'Find the'), like: (p) => (p.kind === 'missing' || p.measures.length === 1 ? '7' : 'mean 7, median 6, mode 5, range 8'), from: ['mean, median, mode and range of 4, 7, 7, 9, 12', 'median of 12, 5, 9, 3', 'mode of 2, 3, 3, 5, 5, 6', 'mean of 4, 7, 9, 12', 'range of 8, 3, 14, 6', 'mean of 6, 7, 9, 10 and x is 8'] },
};

/** "Simplify" isn't needed in front of "simplify √72". */
const starts = (say: string | undefined, q: string) => (say && q.toLowerCase().startsWith(say.split(' ')[0].toLowerCase()) ? undefined : say);
const moduleOf = (id: string) => topics.find((t) => t.id === id)!;

export interface Question {
  q: string;
  module: TopicModule;
  problem: unknown;
  say?: string;
  like: string;
  check: (answer: string) => CheckResult;
}
/** Everything needed to show and mark a question, or null if it can't be marked. */
export function open(q: string, topic: string): Question | null {
  const skill = BANK[topic];
  const r = route(q, topics);
  if (!skill || r.kind !== 'match' || r.module.id !== topic) return null;
  const p = r.problem as any;
  if (topic === 'algebra' && p.kind === 'subject' && p.subject?.squared) return null;
  return { q, module: r.module, problem: p, say: starts(say(skill.say?.(q, p) ?? '') || undefined, q), like: sayQuestion(skill.like(p)), check: (a) => skill.check(a, p) };
}
export const seedsOf = (topic: string) => (BANK[topic].from?.map(sayQuestion) ?? moduleOf(topic).examples.map((e) => e.input)).filter((q) => open(q, topic));

/** A new question like this one, or null if there isn't a good one. */
function fresh(seed: string, topic: string, used: Set<string>, rand: () => number): string | null {
  const skill = BANK[topic];
  const set = skill.sets?.find((qs) => qs.includes(seed));
  const make = () => (set ? set[Math.floor(rand() * set.length)] : similarQuestion(seed, topics, rand));
  for (let i = 0; i < 6; i++) {
    const q = make();
    if (q && !used.has(q) && (skill.fair?.(q) ?? true) && open(q, topic)) return q;
  }
  return null;
}

/** The next question for a round: not one already asked, and early on, like one that went wrong before. */
export function nextQuestion(s: Session, rand: () => number = Math.random): Asked {
  const pick = <T,>(from: T[]) => from[Math.floor(rand() * from.length)];
  const used = new Set(s.asked.map((a) => a.q));
  if (s.from?.length) {
    const seed = s.from[s.asked.length % s.from.length];
    const topic = topicOf(seed) ?? s.topic;
    const q = BANK[topic] && fresh(seed, topic, used, rand);
    if (q) return { q, topic, seed, mark: null };
  }
  const among = topicsIn(s.topic);
  const mixed = among.length > 1;
  const topic = mixed ? pick(among.filter((k) => !s.asked.slice(-Math.min(5, among.length - 1)).some((a) => a.topic === k.id))).id : s.topic;
  const old = s.asked.length < 3 && !s.from ? weak.get().filter((w) => among.some((k) => k.id === w.topic))[s.asked.length] : undefined;
  if (old) {
    const q = fresh(old.q, old.topic, used, rand);
    if (q) return { q, topic: old.topic, seed: old.q, mark: null };
  }
  // The kinds of question asked least so far this round, so it has some of each
  const times = (seed: string) => s.asked.filter((a) => a.seed === seed).length;
  const seeds = seedsOf(topic)
    .map((q) => ({ q, order: times(q) + rand() * 0.9 }))
    .sort((a, b) => a.order - b.order)
    .map((x) => x.q);
  for (const seed of seeds) {
    const q = fresh(seed, topic, used, rand);
    if (q) return { q, topic, seed, mark: null };
  }
  return { q: seeds[0], topic, seed: seeds[0], mark: null };
}
const topicOf = (q: string) => {
  const r = route(q, topics);
  return r.kind === 'match' ? r.module.id : null;
};
