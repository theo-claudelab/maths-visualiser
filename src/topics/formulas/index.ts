import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { EQUATIONS } from './logic/equations';
import type { SubjectId } from './logic/equations';
import { readFormula, similarFormula } from './logic/solve';
import type { FormulaProblem } from './logic/solve';

const FormulaScene = lazyScene(() => import('./components/FormulaScene'), 'FormulaScene');

/** Questions answered by picking an equation, rearranging it and putting the numbers in. */
const formulas = (id: string, name: string, subject: SubjectId): TopicModule<FormulaProblem> => ({
  id,
  name,
  examples: EQUATIONS.filter((e) => e.subject === subject).flatMap((e) => e.examples.map((input) => ({ input }))),
  recognise(input) {
    const problem = readFormula(input, subject);
    return problem && { problem };
  },
  Scene: FormulaScene,
  similar: (problem, _input, rand) => similarFormula(problem, rand),
});

export const physics = formulas('physics', 'Physics', 'physics');
export const chemistrySums = formulas('chemistry-sums', 'Chemistry equations', 'chemistry');
export const biologySums = formulas('biology-sums', 'Biology equations', 'biology');
export const geographySums = formulas('geography-sums', 'Maps and population', 'geography');
export const fileSizes = formulas('file-sizes', 'File sizes', 'computing');
