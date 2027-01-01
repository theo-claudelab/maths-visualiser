import type { ReactNode } from 'react';
import type { Worked } from '../worked';
import { CheckBar } from '../ui/CheckBar';
import { Stage } from './Stage';
import type { Stepper } from './useStepper';
import { useStepper } from './useStepper';

/** A worked answer with a box to check your own, and a picture beside it that can follow the steps. */
export function WorkedScene({ problem, side, compact, intro }: { problem: Worked; side?: (stepper: Stepper) => ReactNode; compact?: boolean; intro?: string }) {
  const stepper = useStepper(problem.steps);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade min-w-0 space-y-5">
        <Stage stepper={stepper} start={problem.start} compact={compact} intro={intro} />
        <CheckBar placeholder={`Got an answer? e.g. ${problem.like}`} check={problem.check} />
      </div>
      {side && <div className="cascade min-w-0 space-y-5">{side(stepper)}</div>}
    </div>
  );
}
