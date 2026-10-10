import type { TopicModule } from './core/topic';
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

/**
 * Every kind of problem the box understands, asked in this order whether
 * they recognise the input, so the most specific come first.
 */
export const topics: TopicModule[] = [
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
  probability,
  numberLine,
  lines,
  simultaneous,
  graph,
  polynomials,
  quadratics,
  algebra,
  linear,
];

/** The order topics appear in the topic bar. */
export const showcase: TopicModule[] = [linear, algebra, rearranging, quadratics, polynomials, sequences, lines, pythagoras, trigonometry, area, simultaneous, graph, numberLine, averages, frequencyTables, frequencyTrees, probability, percentages, standardForm, factors, fractions, ratio, rounding, surds];
