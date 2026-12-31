import { WorkedScene } from '@/core/steps/WorkedScene';
import { threeFigures } from '@/core/worked';
import { CurvePlot, heights } from '@/core/viz/CurvePlot';
import type { Curve } from '@/core/viz/CurvePlot';
import type { CalculusProblem } from '../logic/calculus';
import { tex, value } from '../logic/expr';
import type { E } from '../logic/expr';

const n = (v: number) => String(threeFigures(v).value).replace('-', '−');
export function CalculusScene({ problem }: { problem: CalculusProblem }) {
  return <WorkedScene problem={problem} side={() => <Picture p={problem} />} />;
}

function Picture({ p }: { p: CalculusProblem }) {
  const f = (e: E) => (x: number) => value(e, p.x, x);
  const main: Curve = { f: f(p.f), name: `$${tex(p.f)}$`, color: 'var(--g1)' };
  // Other letters in it have no value to draw
  if (/[a-z]/i.test(tex(p.f).replace(/\\[a-z]+/gi, '').replaceAll(p.x, '').replaceAll('e', ''))) return null;

  if (p.kind === 'derivative') {
    const at = p.at;
    const curves = at === undefined ? [main, { f: f(p.result!), name: `$${tex(p.result!)}$ (its derivative)`, color: 'var(--g2)' }] : [main];
    const mid = at ?? 0;
    const [from, to] = [mid - 5, mid + 5];
    const [y0, m] = at === undefined ? [0, 0] : [main.f(at), f(p.result!)(at)];
    const [yMin, yMax] = heights(curves, from, to, at === undefined ? [] : [y0]);
    return (
      <CurvePlot
        title={at === undefined ? 'The graph and its slope' : 'The slope there'}
        viewport={{ xMin: from, xMax: to, yMin, yMax }}
        xLabel={p.x}
        curves={at === undefined ? curves : [main, { f: (x) => y0 + m * (x - at), name: `Tangent, slope ${n(m)}`, color: 'var(--g2)', dashed: true }]}
        points={at === undefined ? [] : [{ x: at, y: y0, label: `(${n(at)}, ${n(y0)})` }]}
        note={at === undefined ? 'Where the graph climbs, its derivative is above 0. Where it is flat, the derivative crosses 0.' : 'The tangent just touches the graph and has the same slope there.'}
        ariaLabel="Graph of the function and its derivative"
      />
    );
  }
  if (p.kind === 'integral') {
    const definite = p.from !== undefined && p.to !== undefined;
    const [a, b] = definite ? [Math.min(p.from!, p.to!), Math.max(p.from!, p.to!)] : [-4, 4];
    const pad = definite ? Math.max(1, (b - a) * 0.3) : 1;
    const curves = definite ? [main] : [main, { f: f(p.result!), name: 'Its integral (with C = 0)', color: 'var(--g2)' }];
    const inside = heights([main], a, b);
    const [yMin, yMax] = definite ? inside : heights(curves, a - pad, b + pad);
    return (
      <CurvePlot
        title={definite ? 'The area it measures' : 'The graph and its integral'}
        viewport={{ xMin: a - pad, xMax: b + pad, yMin, yMax }}
        xLabel={p.x}
        curves={curves}
        shade={definite ? { from: a, to: b } : undefined}
        note={definite ? 'Shaded above the axis counts as positive, and below it as negative.' : 'The slope of the integral is the height of the original graph. Changing C slides it up or down.'}
        ariaLabel="Graph of the function and its integral"
      />
    );
  }
  const far = !Number.isFinite(p.at!);
  const [from, to] = far ? (p.at! > 0 ? [0, 20] : [-20, 0]) : [p.at! - 4, p.at! + 4];
  const lim = p.limit && typeof p.limit === 'object' ? value(p.limit, p.x, 0) : null;
  const [yMin, yMax] = heights([main], from, to, lim === null ? [] : [lim]);
  const there = main.f(p.at!);
  return (
    <CurvePlot
      title="What it heads for"
      viewport={{ xMin: from, xMax: to, yMin, yMax }}
      xLabel={p.x}
      curves={far && lim !== null ? [main, { f: () => lim, name: `Heading for ${n(lim)}`, color: 'var(--g2)', dashed: true }] : [main]}
      points={!far && lim !== null ? [{ x: p.at!, y: lim, label: n(lim), open: !Number.isFinite(there) }] : []}
      note={!far && lim !== null && !Number.isFinite(there) ? 'The open circle is a hole: the graph heads for it from both sides, but there is nothing at that exact point.' : undefined}
      ariaLabel="Graph near the limit"
    />
  );
}
