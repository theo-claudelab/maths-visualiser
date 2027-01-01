import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { Panel } from '@/core/ui/primitives';
import { checkArea, isSolid } from '../logic/area';
import type { AreaSolution } from '../logic/area';
import { ShapeDiagram } from './ShapeDiagram';

export function AreaScene({ problem }: { problem: AreaSolution }) {
  const stepper = useStepper(problem.steps);
  const at = stepper.index;
  const placeholder = problem.value.p.isZero() ? 'Got an answer? Type a number' : 'Got an answer? e.g. 78.5 or 25π';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkArea(s, problem)} />
      </div>
      <Panel title={isSolid(problem.shape) ? 'The solid' : 'The shape'}>
        <ShapeDiagram shape={problem.shape} measure={problem.measure} dims={problem.dims} unit={problem.unit} focus={problem.focus[at] ?? []} filled={at >= problem.fillAt} />
      </Panel>
    </div>
  );
}
