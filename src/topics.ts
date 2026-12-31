import { say, sayQuestion, uk } from './core/region';
import type { TopicModule } from './core/topic';
import { citations } from './topics/citations';
import { clocks } from './topics/clocks';
import { elements } from './topics/elements';
import { flashcards } from './topics/flashcards';
import { games } from './topics/games';
import { history } from './topics/history';
import { holidays } from './topics/holidays';
import { practice } from './topics/practice';
import { progress } from './topics/progress';
import { qr } from './topics/qr';
import { roman } from './topics/roman';
import { words } from './topics/words';
import { bill } from './topics/bill';
import { breathe } from './topics/breathe';
import { grapher } from './topics/grapher';
import { loan } from './topics/loan';
import { metronome } from './topics/metronome';
import { translate } from './topics/translate';
import { calculator } from './topics/calculator';
import { chance } from './topics/chance';
import { colour } from './topics/colour';
import { currency } from './topics/currency';
import { dates } from './topics/dates';
import { define } from './topics/define';
import { lookup } from './topics/lookup';
import { moon } from './topics/moon';
import { time } from './topics/time';
import { timer } from './topics/timer';
import { units } from './topics/units';
import { weather } from './topics/weather';
import { chemistry } from './topics/chemistry';
import { computing } from './topics/computing';
import { biology, english, geography, usHistory } from './topics/facts';
import { biologySums, chemistrySums, equations, fileSizes, geographySums, physics } from './topics/formulas';
import { genetics } from './topics/genetics';
import { french, german, spanish } from './topics/verbs';
import { derivatives, integrals, limits } from './topics/calculus';
import { logs } from './topics/logs';
import { statistics } from './topics/statistics';
import { algebra } from './topics/algebra';
import { factors } from './topics/factors';
import { fractions } from './topics/fractions';
import { frequencyTables } from './topics/frequency-tables';
import { frequencyTrees } from './topics/frequency-trees';
import { graph, linear, numberLine } from './topics/inequalities';
import { lines } from './topics/lines';
import { percentages } from './topics/percentages';
import { polynomials } from './topics/polynomials';
import { probability } from './topics/probability';
import { pythagoras } from './topics/pythagoras';
import { quadratics } from './topics/quadratics';
import { area } from './topics/area';
import { averages } from './topics/averages';
import { sequences } from './topics/sequences';
import { rearranging } from './topics/rearranging';
import { ratio } from './topics/ratio';
import { rounding } from './topics/rounding';
import { simultaneous } from './topics/simultaneous';
import { standardForm } from './topics/standard-form';
import { surds } from './topics/surds';
import { trigonometry } from './topics/trigonometry';

/** Everyday questions. Each only takes wording that's clearly its own, so they're asked before the maths. */
const everyday: TopicModule[] = [history, progress, flashcards, practice, citations, games, qr, words, roman, elements, holidays, clocks, translate, bill, loan, metronome, breathe, time, dates, timer, weather, units, currency, colour, chance, moon, define];

/** School subjects besides math. They need words or symbols of their own too, so they also go first. */
export const subjects: TopicModule[] = [chemistry, physics, chemistrySums, biologySums, geographySums, fileSizes, genetics, computing, equations, spanish, french, german, english, usHistory, geography, biology];

/**
 * Every kind of problem the box understands, asked in this order whether
 * they recognise the input, so the most specific come first.
 */
export const topics: TopicModule[] = [
  ...subjects,
  derivatives,
  integrals,
  limits,
  logs,
  statistics,
  ...everyday,
  rearranging,
  area,
  averages,
  sequences,
  rounding,
  surds,
  factors,
  fractions,
  ratio,
  standardForm,
  pythagoras,
  frequencyTables,
  frequencyTrees,
  percentages,
  trigonometry,
  grapher,
  probability,
  numberLine,
  lines,
  simultaneous,
  graph,
  polynomials,
  quadratics,
  algebra,
  linear,
  // For what's left: plain sums, then anything that reads like words
  calculator,
  lookup,
];

// Names and examples in the words people would use there
if (uk)
  for (const t of topics) {
    t.name = say(t.name);
    t.examples = t.examples.map((e) => ({ ...e, input: sayQuestion(e.input), ...(e.label && { label: sayQuestion(e.label) }) }));
  }

/** The topics as they appear in the topic bar and in the list of examples, a group at a time. */
export const groups: { name: string; topics: TopicModule[] }[] = [
  { name: 'Everyday', topics: [time, weather, calculator, currency, units, dates, timer, translate, holidays, clocks, bill, loan, moon] },
  { name: 'Tools', topics: [games, lookup, define, words, qr, roman, colour, chance, metronome, breathe] },
  { name: 'Study', topics: [practice, flashcards, progress, citations] },
  { name: 'Math', topics: [linear, algebra, rearranging, quadratics, polynomials, simultaneous, sequences, lines, grapher, graph, numberLine, pythagoras, trigonometry, area, percentages, fractions, ratio, factors, rounding, standardForm, surds, averages, frequencyTables, frequencyTrees, probability] },
  { name: 'Advanced math', topics: [derivatives, integrals, limits, logs, statistics] },
  { name: 'Science', topics: [equations, physics, chemistry, chemistrySums, elements, biology, genetics, biologySums, computing, fileSizes] },
  { name: 'Languages', topics: [spanish, french, german] },
  { name: 'English and social studies', topics: [english, usHistory, geography, geographySums] },
];
if (uk) for (const g of groups) g.name = say(g.name);
/** Every one of those in order. */
export const showcase: TopicModule[] = groups.flatMap((g) => g.topics);
