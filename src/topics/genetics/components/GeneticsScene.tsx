import { WorkedScene } from '@/core/steps/WorkedScene';
import { Panel, cx } from '@/core/ui/primitives';
import type { CrossProblem, GeneticsProblem, StrandProblem } from '../logic/genetics';

export function GeneticsScene({ problem }: { problem: GeneticsProblem }) {
  return <WorkedScene problem={problem} side={(stepper) => (problem.kind === 'cross' ? <Square p={problem} at={stepper.index} /> : <Strand p={problem} at={stepper.index} />)} />;
}

const allele = (s: string) => [...s].map((c, i) => <span key={i} className={c < 'a' ? 'text-accent' : 'text-muted'}>{c}</span>);

function Square({ p, at }: { p: CrossProblem; at: number }) {
  const big = p.top.length === 2;
  return (
    <Panel title="Punnett square">
      <table className={cx('mx-auto w-full table-fixed border-separate border-spacing-1 text-center font-semibold', big ? 'max-w-64 text-2xl' : 'text-sm')}>
        <thead>
          <tr>
            <td />
            {p.top.map((t, i) => <th key={i} scope="col" className="p-1 font-semibold">{at >= 0 ? allele(t) : '?'}</th>)}
          </tr>
        </thead>
        <tbody className="trickle">
          {p.grid.map((row, r) => (
            <tr key={r}>
              <th scope="row" className="p-1 font-semibold">{at >= 0 ? allele(p.side[r]) : '?'}</th>
              {row.map((g, c) => (
                <td key={c} className={cx('rounded-xl border transition-colors', big ? 'h-20' : 'h-12', at >= 3 && (p.want ? g === p.want : [...g].some((x, i) => i % 2 === 0 && x < 'a')) ? 'border-accent/50 bg-accent-soft' : 'border-line bg-surface-2/50')}>{at >= 1 ? allele(g) : ''}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {at >= 3 && <p className="mt-3 text-center text-sm text-muted">{p.want ? `Colored in: ${p.want}` : 'Colored in: at least one dominant trait shows'}</p>}
    </Panel>
  );
}

const BASE: Record<string, string> = { A: 'var(--good)', T: 'var(--bad)', U: 'var(--bad)', G: 'var(--warn)', C: 'var(--accent)' };
function Strand({ p, at }: { p: StrandProblem; at: number }) {
  const bases = [...p.bases].slice(0, 30);
  const box = (b: string, i: number, on = true) => <span key={i} className="flex h-8 w-8 items-center justify-center rounded-lg border-2 font-semibold" style={{ borderColor: on ? BASE[b] : 'var(--line)' }}>{on ? b : '?'}</span>;
  if (p.kind === 'protein')
    return (
      <Panel title="Codons">
        <ol className="trickle space-y-2">
          {p.made.map((a, i) => (
            <li key={i} className="flex items-center gap-3">
              <span className="flex gap-1">{bases.slice(i * 3, i * 3 + 3).map((b, k) => box(b, k))}</span>
              <span className="text-muted">→</span>
              <b>{at >= 1 ? a : '?'}</b>
            </li>
          ))}
        </ol>
      </Panel>
    );
  return (
    <Panel title={p.kind === 'rna' ? 'DNA and mRNA' : 'Both strands'}>
      <div className="trickle flex flex-wrap gap-x-1.5 gap-y-4">
        {bases.map((b, i) => <span key={i} className="flex flex-col items-center gap-1">{box(b, 0)}<span aria-hidden className="h-2 w-0.5 bg-line" />{box(p.made[i], 1, at >= 1)}</span>)}
      </div>
    </Panel>
  );
}
