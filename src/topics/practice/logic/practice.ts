import { say, by } from '@/core/region';
import { log } from '@/core/log';
import { storedList } from '@/core/stored';
import { active, mistakes } from '@/topics/mistakes/logic/mistakes';
import { SLIPS } from '@/topics/mistakes/logic/slips';
import { weakest } from '@/topics/progress/logic/progress';

export type Subject = 'Math' | 'Advanced math' | 'Science' | 'Computer science' | 'Languages' | 'English and social studies' | 'Society and arts';
export interface Skill { id: string; name: string; also?: string; subject: Subject }
const of = (subject: Subject, skills: Omit<Skill, 'subject'>[]): Skill[] => skills.map((s) => ({ ...s, subject }));
/** Topics with one clear answer to mark, by module id. `also` are other words for them. */
export const SKILLS: Skill[] = [
  ...of('Math', [
    { id: 'fractions', name: 'Fractions' },
    { id: 'percentages', name: 'Percentages', also: 'percent' },
    { id: 'ratio', name: 'Ratio', also: 'ratio and proportion,proportion' },
    { id: 'factors', name: 'Factors and primes', also: 'gcf and lcm,hcf and lcm,primes,lcm,gcf' },
    { id: 'rounding', name: 'Rounding', also: 'significant figures,decimal places,estimating' },
    { id: 'standard-form', name: 'Scientific notation', also: 'standard form' },
    { id: 'surds', name: 'Radicals', also: 'surds,square roots' },
    { id: 'algebra', name: 'Algebra', also: 'expanding,factoring,factorising,simplifying' },
    { id: 'linear', name: 'Equations and inequalities', also: 'inequalities,linear equations' },
    { id: 'quadratics', name: 'Quadratics', also: 'quadratic equations' },
    { id: 'polynomials', name: 'Cubics' },
    { id: 'simultaneous', name: 'Systems of equations', also: 'simultaneous equations' },
    { id: 'rearranging', name: 'Rearranging formulas', also: 'rearranging formulae,changing the subject,literal equations' },
    { id: 'sequences', name: 'Sequences', also: 'nth term' },
    { id: 'lines', name: 'Straight lines', also: 'lines,slope,slopes,gradients' },
    { id: 'pythagoras', name: 'Pythagorean theorem', also: 'pythagoras' },
    { id: 'trigonometry', name: 'Trigonometry' },
    { id: 'area', name: 'Area and volume', also: 'volume,perimeter' },
    { id: 'averages', name: 'Averages', also: 'mean median and mode' },
  ]),
  ...of('Advanced math', [
    { id: 'derivatives', name: 'Derivatives', also: 'derivative,differentiation' },
    { id: 'integrals', name: 'Integrals', also: 'integral,integration' },
    { id: 'limits', name: 'Limits', also: 'limit' },
    { id: 'logs', name: 'Logs and exponentials', also: 'logs,logarithms,exponentials,exponential equations' },
    { id: 'statistics', name: 'Statistics', also: 'stats,standard deviation,z-scores,box plots' },
  ]),
  ...of('Science', [
    { id: 'physics', name: 'Physics', also: 'physics equations,forces,electricity' },
    { id: 'circuits', name: 'Circuits', also: 'resistors' },
    { id: 'projectiles', name: 'Projectiles', also: 'projectile motion' },
    { id: 'half-life', name: 'Half-life', also: 'radioactive decay' },
    { id: 'physics-terms', name: 'Physics terms' },
    { id: 'atoms', name: 'Atoms and electrons', also: 'electron configuration,protons neutrons and electrons' },
    { id: 'chemistry', name: 'Chemistry', also: 'balancing equations,moles,stoichiometry' },
    { id: 'chemistry-sums', name: 'Chemistry equations', also: 'concentration' },
    { id: 'acids', name: 'Acids and pH', also: 'ph' },
    { id: 'empirical', name: 'Empirical formulas' },
    { id: 'chemistry-terms', name: 'Chemistry terms' },
    { id: 'biology', name: 'Biology', also: 'biology terms,cells' },
    { id: 'genetics', name: 'Genetics', also: 'punnett squares,dna' },
    { id: 'populations', name: 'Hardy-Weinberg', also: 'population genetics' },
    { id: 'biology-sums', name: 'Biology equations', also: 'magnification' },
  ]),
  ...of('Computer science', [
    { id: 'computing', name: 'Binary and logic', also: 'binary,hex,truth tables,computer science,computing' },
    { id: 'file-sizes', name: 'File sizes' },
    { id: 'computer-science', name: 'Computer science terms' },
  ]),
  ...of('Languages', [
    { id: 'spanish', name: 'Spanish verbs', also: 'spanish' },
    { id: 'french', name: 'French verbs', also: 'french' },
    { id: 'german', name: 'German verbs', also: 'german' },
  ]),
  ...of('English and social studies', [
    { id: 'english', name: 'English', also: 'english terms,literary terms,literary devices,grammar' },
    { id: 'us-history', name: 'History dates', also: 'history,us history,american history,history dates' },
    { id: 'geography', name: 'Geography', also: 'capitals,state capitals' },
    { id: 'geography-sums', name: 'Maps and population', also: 'map scale,population density' },
  ]),
  ...of('Society and arts', [
    { id: 'government', name: 'Government', also: 'civics,politics,us government' },
    { id: 'economics', name: 'Economics', also: 'economics terms,econ' },
    { id: 'economics-sums', name: 'Economics equations' },
    { id: 'markets', name: 'Supply and demand' },
    { id: 'psychology', name: 'Psychology', also: 'psych' },
    { id: 'arts', name: 'Art and music', also: 'art,music,art history' },
  ]),
];
/** A mix of one subject's topics. The languages don't get one: hardly anyone takes all three. */
export const MIXES: Skill[] = [
  { id: 'mixed', name: 'Mixed math', also: 'mixed,mix,everything,math,maths', subject: 'Math' },
  { id: 'mixed-advanced', name: 'Mixed advanced math', also: 'advanced math,calculus,precalculus,precalc,advanced', subject: 'Advanced math' },
  { id: 'mixed-science', name: 'Mixed science', also: 'science,sciences', subject: 'Science' },
];
/** Whatever's going worst at the moment, from the progress page. */
const WEAKEST: Skill = { id: 'weakest', name: 'My weakest topics', also: 'weakest,weakest topics,my weak topics,weak topics,my weakest', subject: 'Math' };
/** Questions like ones that went wrong: all of them, or one kind of slip. */
const MISSED: Skill[] = [{ id: 'mistakes', name: 'My mistakes', also: 'mistakes,past mistakes', subject: 'Math' }, ...Object.entries(SLIPS).map(([id, s]) => ({ id: `slip-${id}`, name: s.name, subject: 'Math' as const }))];
/** The kind of slip a round is about: undefined for all of them, null for an ordinary round. */
export const slipOf = (id: string): string | undefined | null => (id === 'mistakes' ? undefined : id.startsWith('slip-') ? id.slice(5) : null);
const ALL = [...MIXES, WEAKEST, ...SKILLS, ...MISSED];
/** The topics a round picks from. */
export const topicsIn = (id: string) => {
  if (slipOf(id) !== null) { const mine = SKILLS.filter((s) => active(mistakes.get()).some((m) => m.topic === s.id)); return mine.length ? mine : SKILLS.filter((s) => s.subject === 'Math'); }
  if (id === 'weakest') { const worst = weakest(log.get(), new Date()).map((s) => s.topic); const some = SKILLS.filter((s) => worst.includes(s.id)); return some.length ? some : SKILLS.filter((s) => s.subject === 'Math'); }
  const mix = MIXES.find((m) => m.id === id); return mix ? SKILLS.filter((s) => s.subject === mix.subject) : SKILLS.filter((s) => s.id === id); };

export interface PracticeQuery {
  /** null: still choosing. */
  topic: string | null;
}
export function readPractice(input: string): PracticeQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/&/g, 'and').replace(/\s+/g, ' ');
  if (/^(?:maths? |gcse )*(?:quiz|revision|practi[cs]e)$/.test(s)) return { topic: null };
  const m = /^(?:practi[cs]e|quiz(?: me)?|test me|revise)(?: (?:on|for|with))?(?: (?:some |my (?!weak)|gcse )?(.+?))?(?: questions?)?$/.exec(s);
  if (!m) return null;
  if (!m[1]) return { topic: null };
  const names = (k: { name: string; also?: string }) => [k.name.toLowerCase(), say(k.name).toLowerCase(), ...(k.also?.split(',') ?? [])];
  const all = ALL;
  const topic = all.find((k) => names(k).includes(m[1]) || k.id === m[1]) ?? all.find((k) => names(k).some((n) => n.startsWith(m[1])));
  return topic ? { topic: topic.id } : null;
}
export const nameOf = (id: string) => say(ALL.find((k) => k.id === id)?.name ?? id);
export const practiceQuestion = (id: string | null) => `${by('practice', 'practise')}${id ? ` ${id === 'mixed' ? 'mixed' : nameOf(id).toLowerCase()}` : ''}`;

export type Mark = 'right' | 'wrong';
export interface Asked {
  q: string;
  /** Module id. */
  topic: string;
  /** The question it was made from. */
  seed: string;
  /** null until it's answered. Only the first proper answer counts. */
  mark: Mark | null;
}
export interface Session {
  topic: string;
  length: number;
  /** When it's a second go at the ones that went wrong: questions to make new ones from. */
  from?: string[];
  asked: Asked[];
  /** The results are on show. */
  done?: boolean;
}
export const LENGTH = 10;

/** The round in progress and past bests, so looking something up in the middle doesn't lose your place. */
export const sessions = storedList<Session>('practice-session', []);
export interface Best { topic: string; right: number; of: number }
export const bests = storedList<Best>('practice-best', []);
/** Questions that went wrong and haven't been put right yet, newest first. */
export interface Weak { topic: string; q: string }
export const weak = storedList<Weak>('practice-weak', []);

/** Rounds finished, newest first: what a study plan goes by. */
export interface Finished { topic: string; day: number; right: number; of: number }
export const rounds = storedList<Finished>('practice-rounds', []);

export const score = (s: Session) => s.asked.filter((a) => a.mark === 'right').length;
export const finished = (s: Session) => s.asked.length >= s.length && s.asked.every((a) => a.mark);
export const secondGo = (s: Session): Session => {
  const from = s.asked.filter((a) => a.mark === 'wrong').map((a) => a.q);
  return { topic: s.topic, length: Math.min(LENGTH, Math.max(4, from.length * 2)), from, asked: [] };
};
