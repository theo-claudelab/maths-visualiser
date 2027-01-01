import { WorkedScene } from '@/core/steps/WorkedScene';
import { Panel, cx } from '@/core/ui/primitives';
import type { AddProblem, ComputingProblem, ConvertProblem, LogicProblem } from '../logic/computing';

export function ComputingScene({ problem }: { problem: ComputingProblem }) {
  return <WorkedScene problem={problem} side={({ index }) => (problem.kind === 'convert' ? <Bits p={problem} at={index} /> : problem.kind === 'add' ? <Columns p={problem} at={index} /> : <Table p={problem} at={index} />)} />;
}

/** The number as switches, each worth twice the one to its right. */
function Bits({ p, at }: { p: ConvertProblem; at: number }) {
  const bits = p.value.toString(2).padStart(Math.ceil(p.value.toString(2).length / 4) * 4, '0');
  const on = p.from === 2 || at >= 1;
  return (
    <Panel title="As switches">
      <div className="trickle grid grid-cols-4 gap-2">
        {[...bits].map((b, i) => (
          <div key={i} className={cx('rounded-xl border py-2 text-center transition-colors', on && b === '1' ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2/50')}>
            <p className="text-xs text-muted tabular-nums">{2 ** (bits.length - 1 - i)}</p>
            <p className={cx('text-xl font-semibold', on && b === '1' && 'text-accent')}>{on ? b : '?'}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm text-muted">{p.to === 10 || p.from === 10 ? 'The lit ones add up to the number.' : 'Each row of four is one hex digit.'}</p>
    </Panel>
  );
}

function Columns({ p, at }: { p: AddProblem; at: number }) {
  const row = (label: string, s: string, cls = '', hide = false) => (
    <tr className={cls}>
      <th scope="row" className="pr-2 text-left text-xs font-normal text-muted">{label}</th>
      {[...s].map((c, i) => <td key={i} className="py-1.5 text-center font-mono">{hide ? '?' : c}</td>)}
    </tr>
  );
  return (
    <Panel title="In columns">
      <table className={cx('w-full', p.sum.length > 9 ? 'text-sm' : 'text-xl')}>
        <tbody className="trickle">
          {row('Carried', [...p.carry].map((c) => (c === '1' && at >= 1 ? '1' : '\u00a0')).join(''), 'text-sm text-accent')}
          {row('', p.a)}
          {row('+', p.b)}
          {row('Total', p.sum, 'border-t-2 border-line font-semibold', at < 1)}
        </tbody>
      </table>
    </Panel>
  );
}

function Table({ p, at }: { p: LogicProblem; at: number }) {
  const cell = (v: boolean, key: number, hide = false, strong = false) => <td key={key} className={cx('border-t border-line px-1 py-1.5 text-center font-mono', !hide && v && (strong ? 'bg-accent-soft font-semibold text-accent' : 'text-accent'))}>{hide ? '' : Number(v)}</td>;
  return (
    <Panel title="Truth table">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="align-bottom text-xs">
              {p.inputs.map((n) => <th key={n} scope="col" className="px-1 pb-2">{n}</th>)}
              {p.columns.map((c, i) => <th key={c.name} scope="col" className={cx('px-1 pb-2 font-medium', at > i ? '' : 'text-muted')}>{c.name}</th>)}
            </tr>
          </thead>
          <tbody className="trickle">
            {p.rows.map((r, k) => (
              <tr key={k}>
                {r.map((v, i) => cell(v, i, at < 0))}
                {p.columns.map((c, i) => cell(c.values[k], i + 10, at <= i, i === p.columns.length - 1))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
