import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { GeneticsError, readGenetics, similarGenetics } from './logic/genetics';
import type { GeneticsProblem } from './logic/genetics';

const GeneticsScene = lazyScene(() => import('./components/GeneticsScene'), 'GeneticsScene');

export const genetics: TopicModule<GeneticsProblem> = {
  id: 'genetics',
  name: 'Genetics',
  examples: [
    { input: 'Bb x Bb' },
    { input: 'punnett square Tt x tt' },
    { input: 'Rr x Rr, chance of rr' },
    { input: 'AaBb x AaBb' },
    { input: 'complementary strand of ATGCCTA' },
    { input: 'mRNA from TACGGATTC' },
    { input: 'amino acids for AUGGCUUAA' },
  ],
  recognise(input) {
    try {
      const problem = readGenetics(input);
      return problem && { problem, badge: problem.kind === 'cross' ? 'Punnett square' : problem.kind === 'protein' ? 'Amino acids' : problem.kind === 'rna' ? 'mRNA' : 'DNA' };
    } catch (e) {
      if (e instanceof GeneticsError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: GeneticsScene,
  similar: (problem, _input, rand) => similarGenetics(problem, rand),
};
