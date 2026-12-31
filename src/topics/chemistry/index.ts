import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { ChemistryError, solveChemistry, similarChemistry } from './logic/chemistry';
import type { ChemistryProblem } from './logic/chemistry';

const ChemistryScene = lazyScene(() => import('./components/ChemistryScene'), 'ChemistryScene');

export const chemistry: TopicModule<ChemistryProblem> = {
  id: 'chemistry',
  name: 'Chemistry',
  examples: [
    { input: 'balance CH4 + O2 -> CO2 + H2O' },
    { input: 'balance Fe + O2 -> Fe2O3' },
    { input: 'formula of calcium chloride' },
    { input: 'formula of aluminum sulfate' },
    { input: 'molar mass of Ca(OH)2' },
    { input: 'percentage by mass of N in NH4NO3' },
    { input: 'moles in 22 g of CO2' },
    { input: 'mass of 2 moles of H2O' },
    { input: 'mass of CO2 made from 25 g of CaCO3: CaCO3 -> CaO + CO2' },
  ],
  recognise(input) {
    try {
      const problem = solveChemistry(input);
      return problem && { problem, badge: ({ balance: 'Balancing equations', compound: 'Chemical formulas', mr: 'Molar mass', percent: 'Percent by mass', moles: 'Moles', mass: 'Moles to grams', reacting: 'Stoichiometry' } as const)[problem.kind] };
    } catch (e) {
      if (e instanceof ChemistryError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: ChemistryScene,
  similar: (problem, _input, rand) => similarChemistry(problem, rand),
};
