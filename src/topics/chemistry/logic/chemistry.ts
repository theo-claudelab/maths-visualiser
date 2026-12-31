import type { BalanceProblem } from './balance';
import { BalanceError, similarBalance, solveBalance } from './balance';
import type { CompoundProblem } from './compounds';
import { similarCompound, solveCompound } from './compounds';
import type { MolesProblem } from './moles';
import { MolesError, similarMoles, solveMoles } from './moles';

export type ChemistryProblem = BalanceProblem | CompoundProblem | MolesProblem;
export class ChemistryError extends Error {}

export function solveChemistry(input: string): ChemistryProblem | null {
  try {
    const named = /^(?:what(?:'s| is) |find |write )?(?:the )?(?:chemical )?formula (?:of|for) (.+?)[?.]*$/i.exec(input.trim().replace(/\s+/g, ' '));
    return (named && solveCompound(named[1])) || solveMoles(input) || solveBalance(input);
  } catch (e) {
    if (e instanceof BalanceError || e instanceof MolesError) throw new ChemistryError(e.message);
    throw e;
  }
}
export const similarChemistry = (p: ChemistryProblem, rand: () => number) => (p.kind === 'balance' ? similarBalance(rand) : p.kind === 'compound' ? similarCompound(rand) : similarMoles(p, rand));
