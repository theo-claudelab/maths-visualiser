import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Fraction } from '@/core/math/fraction';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import type { Line } from '@/core/steps/types';
import { Panel, Segmented, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { parseEntry, solveTree, valuesAfter } from '../logic/tree';
import type { NodeId, TreeInput, TreeLabels, TreeSolution } from '../logic/tree';

type Mode = 'setup' | 'solve';

export function TreeScene({ problem }: { problem: { tree: TreeInput; mode: Mode } }) {
  const [tree, setTree] = useState<TreeInput>(problem.tree);
  const [mode, setMode] = useState<Mode>(problem.mode);
  const solution = useMemo(() => solveTree(tree), [tree]);
  const sig = JSON.stringify(tree);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'setup', label: 'Set up the question' },
            { value: 'solve', label: 'Solve it' },
          ]}
        />
        <p className="text-sm text-muted">
          {mode === 'setup' ? 'Type what you know: numbers, fractions like 3/5, or percentages like 40%.' : 'Tap a "?" box to try it yourself.'}
        </p>
      </div>
      {mode === 'setup' ? (
        <Panel>
          <TreeDiagram tree={tree} mode="setup" shown={solution.given} onChange={setTree} />
          <div className="mt-5 flex justify-end">
            <button type="button" onClick={() => setMode('solve')} className="h-11 rounded-2xl bg-accent px-6 text-sm font-semibold text-accent-fg shadow-lg shadow-accent/20 transition hover:brightness-110">
              Solve it →
            </button>
          </div>
        </Panel>
      ) : (
        <SolveView key={sig} tree={tree} solution={solution} />
      )}
    </div>
  );
}

function SolveView({ tree, solution }: { tree: TreeInput; solution: TreeSolution }) {
  const stepper = useStepper(solution.steps);
  const shown = valuesAfter(solution, stepper.revealed);
  const info = solution.info[stepper.index];
  const start: Line = [{ id: 'q', tex: '\\text{Fill in the tree}' }];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <Panel>
        <TreeDiagram tree={tree} mode="solve" shown={shown} answers={solution.values} highlight={info} />
      </Panel>
      <Stage stepper={stepper} start={start} intro="Each step fills in one box. Have a go at the next box first, then press Next." />
    </div>
  );
}

const LAYOUT: { id: NodeId; col: number; row: number; span: number }[] = [
  { id: 'root', col: 0, row: 0, span: 4 },
  { id: 'b0', col: 1, row: 0, span: 2 },
  { id: 'b1', col: 1, row: 2, span: 2 },
  { id: 'b0c0', col: 2, row: 0, span: 1 },
  { id: 'b0c1', col: 2, row: 1, span: 1 },
  { id: 'b1c0', col: 2, row: 2, span: 1 },
  { id: 'b1c1', col: 2, row: 3, span: 1 },
];
const CHILDREN: Partial<Record<NodeId, NodeId[]>> = { root: ['b0', 'b1'], b0: ['b0c0', 'b0c1'], b1: ['b1c0', 'b1c1'] };
const centreY = (n: (typeof LAYOUT)[number]) => ((n.row + n.span / 2) / 4) * 400;
const labelKey: Record<NodeId, keyof TreeLabels | null> = { root: 'root', b0: 'b0', b1: 'b1', b0c0: 'c0', b0c1: 'c1', b1c0: 'c0', b1c1: 'c1', t0: 'c0', t1: 'c1' };

interface DiagramProps {
  tree: TreeInput;
  mode: Mode;
  shown: Partial<Record<NodeId, Fraction>>;
  answers?: Partial<Record<NodeId, Fraction>>;
  highlight?: { fills?: NodeId; uses: NodeId[] };
  onChange?: (t: TreeInput) => void;
}

function TreeDiagram({ tree, mode, shown, answers, highlight, onChange }: DiagramProps) {
  const setLabel = (k: keyof TreeLabels, value: string) => onChange?.({ ...tree, labels: { ...tree.labels, [k]: value } });
  const setValue = (id: NodeId, value: string) => onChange?.({ ...tree, values: { ...tree.values, [id]: value } });
  const active = new Set<NodeId>([...(highlight?.uses ?? []), ...(highlight?.fills ? [highlight.fills] : [])]);
  const showTotals = mode === 'setup' || !!tree.values.t0 || !!tree.values.t1;

  return (
    <div>
      <div className="relative grid h-[22rem] grid-cols-3 grid-rows-4 sm:h-[26rem]">
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden>
          {LAYOUT.flatMap((n) =>
            (CHILDREN[n.id] ?? []).map((cid) => {
              const c = LAYOUT.find((x) => x.id === cid)!;
              const lit = highlight?.fills && active.has(cid) && active.has(n.id);
              return (
                <motion.line
                  key={`${n.id}-${cid}`}
                  x1={n.col * 100 + 88}
                  y1={centreY(n)}
                  x2={c.col * 100 + 12}
                  y2={centreY(c)}
                  stroke={lit ? 'var(--accent)' : 'var(--line)'}
                  strokeWidth={lit ? 3 : 2}
                  vectorEffect="non-scaling-stroke"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.6, delay: n.col * 0.2 }}
                />
              );
            }),
          )}
        </svg>
        {LAYOUT.map((n) => (
          <div key={n.id} className="relative flex items-center justify-center px-[4%]" style={{ gridColumn: n.col + 1, gridRow: `${n.row + 1} / span ${n.span}` }}>
            <TreeNode
              id={n.id}
              tree={tree}
              mode={mode}
              value={shown[n.id]}
              answer={answers?.[n.id]}
              state={highlight?.fills === n.id ? 'fill' : active.has(n.id) ? 'use' : 'idle'}
              onLabel={setLabel}
              onValue={setValue}
            />
          </div>
        ))}
      </div>

      {showTotals && (
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
          {(['t0', 't1'] as const).map((id) => (
            <div key={id} className="flex items-center justify-between gap-2 rounded-2xl bg-surface-2 px-3 py-2 text-sm">
              <span className="truncate text-muted">
                Total <b className="font-medium text-fg">{tree.labels[labelKey[id]!]}</b>
              </span>
              {mode === 'setup' ? (
                <ValueInput value={tree.values[id] ?? ''} onChange={(v) => setValue(id, v)} label={`Total ${tree.labels[labelKey[id]!]}`} small />
              ) : (
                <span className={cx('font-semibold tabular-nums', active.has(id) && 'text-accent')}>{shown[id]?.toString() ?? tree.values[id] ?? '–'}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TreeNode({
  id,
  tree,
  mode,
  value,
  answer,
  state,
  onLabel,
  onValue,
}: {
  id: NodeId;
  tree: TreeInput;
  mode: Mode;
  value?: Fraction;
  answer?: Fraction;
  state: 'fill' | 'use' | 'idle';
  onLabel: (k: keyof TreeLabels, v: string) => void;
  onValue: (id: NodeId, v: string) => void;
}) {
  const k = labelKey[id]!;
  const raw = tree.values[id] ?? '';
  const entry = parseEntry(raw);
  // Leaf labels are shared by both branches, so only the top pair is editable
  const labelEditable = mode === 'setup' && id !== 'b1c0' && id !== 'b1c1';
  return (
    <motion.div
      layout
      animate={state === 'fill' ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={{ duration: 0.45 }}
      className={cx(
        'relative z-10 w-full max-w-[9.5rem] rounded-2xl border bg-surface px-2.5 py-2 text-center shadow-sm transition-colors duration-300',
        state === 'fill' ? 'border-good ring-4 ring-good/20' : state === 'use' ? 'border-accent ring-4 ring-accent/15' : 'border-line',
      )}
    >
      {labelEditable ? (
        <input
          value={tree.labels[k]}
          onChange={(e) => onLabel(k, e.target.value)}
          aria-label="Label"
          className="w-full truncate rounded-md bg-transparent text-center text-xs text-muted outline-none focus:bg-surface-2 focus:text-fg"
        />
      ) : (
        <div className="truncate text-xs text-muted">{tree.labels[k]}</div>
      )}
      <div className="mt-0.5 flex h-8 items-center justify-center text-xl font-semibold tabular-nums sm:text-2xl">
        {mode === 'setup' ? (
          <ValueInput value={raw} onChange={(v) => onValue(id, v)} label={`Value for ${tree.labels[k]}`} />
        ) : value ? (
          <AnimatePresence mode="popLayout">
            <motion.span key={value.toString()} initial={{ opacity: 0, scale: 0.3, y: -10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }} className={cx(entry.kind !== 'count' && 'text-accent')}>
              {value.toString()}
            </motion.span>
          </AnimatePresence>
        ) : (
          <Attempt answer={answer} />
        )}
      </div>
      {mode === 'solve' && entry.kind === 'share' && (
        <div className="absolute -top-2.5 right-2 rounded-full bg-accent-soft px-1.5 text-[11px] font-semibold text-accent">
          <Tex math={entry.raw} />
        </div>
      )}
    </motion.div>
  );
}

function ValueInput({ value, onChange, label, small }: { value: string; onChange: (v: string) => void; label: string; small?: boolean }) {
  const bad = parseEntry(value).kind === 'error';
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="?"
      aria-label={label}
      inputMode="text"
      className={cx(
        'rounded-lg border bg-surface-2 text-center font-semibold tabular-nums outline-none transition focus:border-accent focus:bg-surface',
        small ? 'h-8 w-16 text-sm' : 'h-9 w-full max-w-[6rem] text-lg',
        bad ? 'border-bad' : 'border-transparent',
      )}
    />
  );
}

/** A "?" box you can type your own answer into; it's marked against the solution. */
function Attempt({ answer }: { answer?: Fraction }) {
  const [text, setText] = useState('');
  const [verdict, setVerdict] = useState<'right' | 'wrong' | null>(null);
  const mark = () => {
    if (!text.trim() || !answer) return setVerdict(null);
    const e = parseEntry(text);
    setVerdict(e.kind === 'count' && e.n.eq(answer) ? 'right' : 'wrong');
  };
  return (
    <motion.input
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        setVerdict(null);
      }}
      onBlur={mark}
      onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      placeholder="?"
      aria-label="Your answer for this box"
      inputMode="numeric"
      animate={verdict === 'wrong' ? { x: [0, -5, 5, -3, 3, 0] } : {}}
      className={cx(
        'h-9 w-full max-w-[6rem] rounded-lg border-2 border-dashed bg-transparent text-center text-lg font-semibold tabular-nums outline-none transition placeholder:text-muted/60',
        verdict === 'right' ? 'border-good bg-good-soft text-good' : verdict === 'wrong' ? 'border-bad bg-bad-soft text-bad' : 'border-line focus:border-accent',
      )}
    />
  );
}
