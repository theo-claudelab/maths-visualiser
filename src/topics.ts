import { say, sayQuestion, uk } from './core/region';
import { route } from './core/router';
import type { TopicModule } from './core/topic';
import { air } from './topics/air';
import { classes } from './topics/classes';
import { day } from './topics/day';
import { habitsTopic } from './topics/habits';
import { essay } from './topics/essay';
import { setup } from './topics/setup';
import { week } from './topics/week';
import { homeworkTopic } from './topics/homework';
import { reminders } from './topics/reminders';
import { piano } from './topics/piano';
import { quakes } from './topics/quakes';
import { recipes } from './topics/recipes';
import { sky } from './topics/sky';
import { spending } from './topics/spending';
import { tuner } from './topics/tuner';
import { wear } from './topics/wear';
import { addonAnswers, addonsTopic } from './topics/addons';
import { alerts } from './topics/alerts';
import { boardsTopic } from './topics/boards';
import { combine } from './topics/combine';
import { compare } from './topics/compare';
import { mine } from './topics/mine';
import { sheetsTopic } from './topics/sheets';
import { shortcutsTopic } from './topics/shortcuts';
import { teachReads } from './topics/shortcuts/logic/shortcuts';
import { algorithms } from './topics/algorithms';
import { books } from './topics/books';
import { codes } from './topics/codes';
import { countries } from './topics/countries';
import { diagrams } from './topics/diagrams';
import { eggs } from './topics/eggs';
import { grades } from './topics/grades';
import { grammar } from './topics/grammar';
import { kitchen, sleep, trip } from './topics/handy';
import { acids, atoms, circuits, empirical, halfLife, markets, populations, projectiles } from './topics/lab';
import { timelines } from './topics/timelines';
import { vocab } from './topics/vocab';
import { citations } from './topics/citations';
import { clocks } from './topics/clocks';
import { elements } from './topics/elements';
import { flashcards } from './topics/flashcards';
import { games } from './topics/games';
import { history } from './topics/history';
import { holidays } from './topics/holidays';
import { season } from './topics/season';
import { mistakesTopic } from './topics/mistakes';
import { plan } from './topics/plan';
import { news } from './topics/news';
import { rooms } from './topics/rooms';
import { sync } from './topics/sync';
import { integrations } from './topics/integrations';
import { theoweb } from './topics/theoweb';
import { maps } from './topics/maps';
import { watch } from './topics/watch';
import { music } from './topics/music';
import { sports } from './topics/sports';
import { stocks } from './topics/stocks';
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
import { arts, biology, chemistryTerms, computerScience, economics, english, geography, government, physicsTerms, psychology, usHistory } from './topics/facts';
import { biologySums, chemistrySums, economicsSums, equations, fileSizes, geographySums, physics } from './topics/formulas';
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
const everyday: TopicModule[] = [rooms, sync, theoweb, integrations, season, news, sports, stocks, watch, music, maps, history, progress, mistakesTopic, plan, flashcards, practice, citations, games, qr, words, roman, elements, holidays, clocks, translate, bill, loan, metronome, breathe, sleep, trip, kitchen, grades, time, dates, timer, weather, units, currency, colour, chance, moon, define];

/** School subjects besides math. They need words or symbols of their own too, so they also go first. */
export const subjects: TopicModule[] = [
  // Pictures and tools, which need more particular wording than the facts after them
  atoms, acids, empirical, halfLife, circuits, projectiles, populations, markets, diagrams, algorithms, codes, timelines, books, grammar, vocab,
  chemistry, physics, chemistrySums, biologySums, geographySums, economicsSums, fileSizes, genetics, computing, equations, spanish, french, german,
  english, usHistory, geography, biology, physicsTerms, chemistryTerms, computerScience, economics, government, psychology, arts, countries,
];

/**
 * Every kind of problem the box understands, asked in this order whether
 * they recognise the input, so the most specific come first.
 */
export const topics: TopicModule[] = [
  // Your own words come before anyone else's
  shortcutsTopic,
  eggs,
  // Whole sentences, which the single things inside them would otherwise answer
  alerts, boardsTopic, mine, sheetsTopic, addonsTopic, combine, compare,
  setup, reminders, homeworkTopic, essay, week, day, classes, habitsTopic, spending, recipes, wear, air, sky, quakes, tuner, piano,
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
  addonAnswers,
  // For what's left: plain sums, then anything that reads like words
  calculator,
  lookup,
];

// A shortcut's steps are questions, so it has to know what counts as one
const asked = topics.filter((t) => t !== shortcutsTopic && t !== lookup);
teachReads((q) => route(q, asked).kind === 'match');

// Names and examples in the words people would use there
if (uk)
  for (const t of topics) {
    t.name = say(t.name);
    t.examples = t.examples.map((e) => ({ ...e, input: sayQuestion(e.input), ...(e.label && { label: sayQuestion(e.label) }) }));
  }

/** The topics as they appear in the topic bar and in the list of examples, a group at a time. */
export const groups: { name: string; topics: TopicModule[]; /** Topics that are pages of their own, so they open rather than showing examples. */ opens?: string[] }[] = [
  { name: 'Everyday', topics: [day, week, time, weather, wear, calculator, currency, units, dates, timer, translate, season, holidays, clocks, bill, loan, recipes, kitchen, trip, sleep, combine, moon] },
  { name: 'Live', topics: [news, sports, stocks, maps, watch, music, air, sky, quakes] },
  { name: 'Yours', topics: [integrations, addonsTopic, habitsTopic, reminders, spending, alerts, sheetsTopic, mine, shortcutsTopic, boardsTopic, setup, sync], opens: ['integrations', 'addons'] },
  { name: 'Tools', topics: [compare, rooms, games, lookup, define, words, qr, roman, colour, chance, tuner, piano, metronome, breathe] },
  { name: 'Study', topics: [homeworkTopic, classes, essay, practice, plan, mistakesTopic, flashcards, progress, grades, citations] },
  { name: 'Math', topics: [linear, algebra, rearranging, quadratics, polynomials, simultaneous, sequences, lines, grapher, graph, numberLine, pythagoras, trigonometry, area, percentages, fractions, ratio, factors, rounding, standardForm, surds, averages, frequencyTables, frequencyTrees, probability] },
  { name: 'Advanced math', topics: [derivatives, integrals, limits, logs, statistics] },
  { name: 'Science', topics: [diagrams, equations, physics, projectiles, circuits, halfLife, physicsTerms, elements, atoms, chemistry, chemistrySums, acids, empirical, chemistryTerms, biology, genetics, populations, biologySums] },
  { name: 'Computer science', topics: [algorithms, computing, codes, fileSizes, computerScience] },
  { name: 'English', topics: [grammar, books, english] },
  { name: 'Languages', topics: [vocab, spanish, french, german] },
  { name: 'History and geography', topics: [timelines, usHistory, countries, geography, geographySums] },
  { name: 'Society and arts', topics: [government, economics, economicsSums, markets, psychology, arts] },
];
if (uk) for (const g of groups) g.name = say(g.name);
/** Every one of those in order. */
export const showcase: TopicModule[] = groups.flatMap((g) => g.topics);
