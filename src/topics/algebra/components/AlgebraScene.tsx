import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { checkAlgebraAnswer } from '../logic/check';
import type { AlgebraSolution } from '../logic/algebra';

const PLACEHOLDER: Record<AlgebraSolution['kind'], string> = {
  simplify: 'Got an answer? e.g. 2a + 7b',
  expand: 'Got an answer? e.g. 6x - 15',
  factorise: 'Got an answer? e.g. 3(2x + 3)',
  substitute: 'Got an answer? Type the number',
  subject: 'Got an answer? e.g. x = (y - 2)/3',
};

export function AlgebraScene({ problem }: { problem: AlgebraSolution }) {
  const stepper = useStepper(problem.steps);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Stage stepper={stepper} start={problem.start} />
      {!(problem.kind === 'subject' && problem.subject?.squared) && <CheckBar placeholder={PLACEHOLDER[problem.kind]} check={(s) => checkAlgebraAnswer(s, problem)} />}
    </div>
  );
}
