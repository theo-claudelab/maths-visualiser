import { WorkedScene } from '@/core/steps/WorkedScene';
import { Card } from '@/core/ui/primitives';
import { RichText } from '@/core/ui/Tex';
import { CurvePlot, heights } from '@/core/viz/CurvePlot';
import type { LogsProblem } from '../logic/logs';

const RULES = ['$\\log_b a = c$ means $b^c = a$', '$\\log(ab) = \\log a + \\log b$', '$\\log\\frac{a}{b} = \\log a - \\log b$', '$\\log(a^n) = n \\log a$', '$\\log_b a = \\frac{\\log a}{\\log b}$'];
export function LogsScene({ problem }: { problem: LogsProblem }) {
  const p = problem.picture;
  return (
    <WorkedScene
      problem={problem}
      side={() => (
        <>
          {p && <Picture p={p} />}
          <Card title="Log rules" className="p-5">
            <ul className="trickle space-y-3 text-fg">{RULES.map((r) => <li key={r}><RichText text={r} /></li>)}</ul>
          </Card>
        </>
      )}
    />
  );
}
function Picture({ p }: { p: NonNullable<LogsProblem['picture']> }) {
  // Always as a power: the log is how far along you have to go
  const [power, result] = p.log ? [p.y, p.x] : [p.x, p.y];
  const [powerTex, resultTex] = p.log ? [p.yTex, p.xTex] : [p.xTex, p.yTex];
  const f = (x: number) => p.base ** x;
  const [from, to] = [Math.min(-1, power - 1), Math.max(2, power + Math.max(0.6, Math.abs(power) * 0.15))];
  const curve = { f, name: `$y = ${p.baseTex}^x$`, color: 'var(--g1)' };
  const [, top] = heights([curve], from, to, [result]);
  return (
    <CurvePlot title="On the graph" viewport={{ xMin: from, xMax: to, yMin: -top * 0.08, yMax: Math.max(top, result * 1.2) }} curves={[curve]} points={[{ x: power, y: result }]} note={`On $y = ${p.baseTex}^x$, a height of $${resultTex}$ is reached at $x = ${powerTex}$. That is the log.`} ariaLabel="Graph of the power, with the answer marked">
      {({ sx, sy }) => <path d={`M${sx(from)} ${sy(result)}H${sx(power)}V${sy(0)}`} fill="none" stroke="var(--g2)" strokeWidth={2.5} strokeDasharray="7 6" />}
    </CurvePlot>
  );
}
