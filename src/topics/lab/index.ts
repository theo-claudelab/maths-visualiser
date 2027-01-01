import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import type { Worked } from '@/core/worked';
import { readAtoms, similarAtoms } from './logic/atoms';
import type { ConfigProblem, ParticlesProblem } from './logic/atoms';
import { readEmpirical, readPh, similarEmpirical, similarPh } from './logic/chem';
import type { EmpiricalProblem, PhProblem } from './logic/chem';
import { readHalfLife, readProjectile, readResistors, similarHalfLife, similarProjectile, similarResistors } from './logic/physics';
import type { HalfLifeProblem, ProjectileProblem, ResistorProblem } from './logic/physics';
import { LabError } from './logic/shared';
import { readHardy, readMarket, similarHardy, similarMarket } from './logic/society';
import type { HardyProblem, MarketProblem } from './logic/society';

export type LabProblem = ConfigProblem | ParticlesProblem | PhProblem | EmpiricalProblem | HalfLifeProblem | ResistorProblem | ProjectileProblem | HardyProblem | MarketProblem;
const Scene = lazyScene(() => import('./components/LabScene'), 'LabScene');

/** One kind of worked question with a picture of its own. */
const lab = <P extends LabProblem & Worked>(id: string, name: string, examples: string[], read: (s: string) => P | null, similar: (p: P, rand: () => number) => string, badge?: (p: P) => string): TopicModule<P> => ({
  id,
  name,
  examples: examples.map((input) => ({ input })),
  recognise(input) {
    try {
      const problem = read(input);
      return problem && { problem, badge: badge?.(problem) };
    } catch (e) {
      if (e instanceof LabError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: Scene as unknown as TopicModule<P>['Scene'],
  similar: (p, _input, rand) => similar(p, rand),
});

export const atoms = lab('atoms', 'Atoms and electrons', ['electron configuration of iron', 'protons, neutrons and electrons in carbon-14', 'electrons in Na+'], readAtoms, similarAtoms, (p) => (p.kind === 'config' ? 'Electron configuration' : 'Atoms'));
export const acids = lab('acids', 'Acids and pH', ['pH of 0.01 M HCl', 'pH of 0.05 M NaOH', 'pH when [H+] = 3 x 10^-5', '[H+] when pH is 3.5', 'how many times more acidic is pH 3 than pH 5'], readPh, similarPh);
export const empirical = lab('empirical', 'Empirical formulas', ['empirical formula of 40% C, 6.7% H, 53.3% O', 'molecular formula of 40% C, 6.7% H, 53.3% O with molar mass 180', 'empirical formula of 52.2% C, 13.0% H, 34.8% O'], readEmpirical, similarEmpirical);
export const halfLife = lab('half-life', 'Half-life', ['half-life 5 days, 80 g, after 20 days', 'carbon-14 after 10000 years', 'caffeine 200 mg after 8 hours'], readHalfLife, similarHalfLife);
export const circuits = lab('circuits', 'Circuits', ['4, 6 and 12 ohm resistors in parallel', '10 and 20 ohm resistors in series with 12 V', '3 and 6 ohm resistors in parallel with 9 V'], readResistors, similarResistors, (p) => (p.way === 'series' ? 'Series circuit' : 'Parallel circuit'));
export const projectiles = lab('projectiles', 'Projectiles', ['projectile 20 m/s at 30 degrees', 'projectile 25 m/s at 45 degrees from 10 m', 'ball thrown horizontally at 15 m/s from 20 m'], readProjectile, similarProjectile);
export const populations = lab('populations', 'Hardy-Weinberg', ['hardy weinberg q² = 0.16', 'hardy weinberg p = 0.7', 'hardy weinberg q² = 0.09'], readHardy, similarHardy);
export const markets = lab('markets', 'Supply and demand', ['demand 100 - 2P, supply 20 + 2P', 'demand 100 - 2P, supply 20 + 2P, price ceiling 15', 'demand 60 - P, supply 10 + 4P'], readMarket, similarMarket);
