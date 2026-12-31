import { WorkedScene } from '@/core/steps/WorkedScene';
import { Panel, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { QUANTITIES } from '../logic/equations';
import { equationTex, nameIn } from '../logic/solve';
import type { FormulaProblem } from '../logic/solve';
import { unitTex } from '../logic/units';

export function FormulaScene({ problem }: { problem: FormulaProblem }) {
  const { equation, target } = problem;
  const all = [equation.left, ...equation.right.map(([k]) => k)];
  return (
    <WorkedScene
      problem={problem}
      side={(stepper) => (
        <Panel title="The equation">
          {stepper.index < 0 ? (
            <p className="py-4 text-center text-sm text-muted">Which equation do you need? Press Start to see.</p>
          ) : (
            <>
              <p className="py-3 text-center text-2xl"><Tex math={equationTex(equation)} /></p>
              <p className="pb-3 text-center text-sm text-muted">{problem.words}</p>
              <table className="w-full text-sm">
                <thead className="sr-only"><tr><th>Letter</th><th>What it is</th><th>Unit</th></tr></thead>
                <tbody>
                  {all.map((k) => (
                    <tr key={k} className={cx('border-t border-line', k === target && 'text-accent')}>
                      <td className="py-2 pr-2"><Tex math={QUANTITIES[k].tex} /></td>
                      <td className="py-2 pr-2">{nameIn(equation, k)}{k === target && ' (wanted)'}</td>
                      <td className="py-2 text-right text-muted">{QUANTITIES[k].unit && k !== 'sc' ? <Tex math={unitTex(QUANTITIES[k].unit)} /> : 'no unit'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </Panel>
      )}
    />
  );
}
