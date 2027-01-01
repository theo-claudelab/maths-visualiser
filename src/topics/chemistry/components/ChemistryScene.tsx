import { WorkedScene } from '@/core/steps/WorkedScene';
import { Panel, cx } from '@/core/ui/primitives';
import { CheckIcon } from '@/core/ui/icons';
import { Tex } from '@/core/ui/Tex';
import { tally } from '../logic/balance';
import type { BalanceProblem } from '../logic/balance';
import type { ChemistryProblem } from '../logic/chemistry';
import type { CompoundProblem } from '../logic/compounds';
import { AR, formulaTex } from '../logic/formula';
import type { MolesProblem } from '../logic/moles';

export function ChemistryScene({ problem }: { problem: ChemistryProblem }) {
  return (
    <WorkedScene
      problem={problem}
      side={(stepper) => (problem.kind === 'balance' ? <Tally p={problem} at={stepper.index} /> : problem.kind === 'compound' ? <Charges p={problem} at={stepper.index} /> : <Masses p={problem} at={stepper.index} />)}
    />
  );
}

/** How many of each atom are on each side, as the numbers in front go in. */
function Tally({ p, at }: { p: BalanceProblem; at: number }) {
  const rows = tally(p, p.stages[Math.max(0, Math.min(at, p.stages.length - 1))]);
  return (
    <Panel title="Count the atoms">
      <table className="w-full text-center tabular-nums">
        <thead><tr className="text-xs text-muted"><th className="pb-2 text-left font-normal">Element</th><th className="pb-2 font-normal">Left</th><th className="pb-2 font-normal">Right</th><th className="w-8 pb-2"><span className="sr-only">Balanced</span></th></tr></thead>
        <tbody className="trickle">
          {rows.map((r) => {
            const ok = r.left === r.right;
            return (
              <tr key={r.element} className="border-t border-line">
                <th scope="row" className="py-2 text-left font-semibold">{r.element}</th>
                <td className={cx('py-2 text-lg', ok ? 'text-good' : 'text-warn')}>{r.left}</td>
                <td className={cx('py-2 text-lg', ok ? 'text-good' : 'text-warn')}>{r.right}</td>
                <td className="py-2 text-good">{ok && <CheckIcon size={16} />}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}

/** The ions as blocks as wide as their charge: both rows have to come out the same length. */
function Charges({ p, at }: { p: CompoundProblem; at: number }) {
  const row = (ion: { formula: string; charge: number }, n: number, good: boolean) => (
    <div className="flex gap-1.5">
      {Array.from({ length: at >= 1 ? n : 1 }, (_, i) => (
        <div key={i} className={cx('flex h-14 items-center justify-center rounded-xl border-2 font-semibold', good ? 'border-accent bg-accent-soft' : 'border-warn bg-warn-soft')} style={{ width: `${Math.abs(ion.charge) * Math.min(3, 18 / Math.max(6, p.counts[0] * p.compound.plus.charge))}rem` }}>
          <Tex math={formulaTex(ion.formula)} /><sup className="ml-0.5 text-xs">{Math.abs(ion.charge) > 1 ? Math.abs(ion.charge) : ''}{ion.charge > 0 ? '+' : '−'}</sup>
        </div>
      ))}
    </div>
  );
  return (
    <Panel title="Charges have to match">
      {at < 0 ? <p className="py-4 text-center text-sm text-muted">What charge does each ion have? Press Start to see.</p> : <div className="space-y-2">{row(p.compound.plus, p.counts[0], true)}{row(p.compound.minus, p.counts[1], false)}</div>}
    </Panel>
  );
}

function Masses({ p, at }: { p: MolesProblem; at: number }) {
  const all = Object.entries(p.atoms);
  const total = all.reduce((n, [e, c]) => n + AR[e] * c, 0);
  return (
    <Panel title="What it's made of">
      <p className="pb-3 text-center text-2xl"><Tex math={formulaTex(p.formula)} /></p>
      <table className="w-full tabular-nums">
        <thead><tr className="text-xs text-muted"><th className="pb-2 text-left font-normal">Atom</th><th className="pb-2 font-normal">How many</th><th className="pb-2 text-right font-normal">Mass each</th><th className="pb-2 text-right font-normal">Together</th></tr></thead>
        <tbody className="trickle">
          {all.map(([e, n]) => (
            <tr key={e} className="border-t border-line">
              <th scope="row" className="py-2 text-left font-semibold">{e}</th>
              <td className="py-2 text-center">{at >= 0 ? n : '?'}</td>
              <td className="py-2 text-right text-muted">{AR[e]}</td>
              <td className="py-2 text-right">{at >= 1 ? Number((AR[e] * n).toFixed(1)) : '?'}</td>
            </tr>
          ))}
        </tbody>
        {at >= 1 && <tfoot><tr className="border-t border-line font-semibold text-accent"><th scope="row" colSpan={3} className="py-2 text-left">Molar mass</th><td className="py-2 text-right">{Number(total.toFixed(1))} g/mol</td></tr></tfoot>}
      </table>
    </Panel>
  );
}
