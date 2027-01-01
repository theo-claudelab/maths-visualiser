import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Fraction } from '@/core/math/fraction';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import type { Line } from '@/core/steps/types';
import { Panel, Segmented, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { XIcon } from '@/core/ui/icons';
import { MAX_BRANCHES, MAX_LEVELS, ROOT, addBranch, addLevel, childrenOf, labelOf, parseEntry, removeBranch, removeLevel, solveTree, totalIds, treeNodes, valuesAfter } from '../logic/tree';
import type { NodeId, TreeInput, TreeSolution } from '../logic/tree';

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

interface Placed {
  id: NodeId;
  col: number;
  /** First leaf row it covers, and how many. */
  row: number;
  span: number;
}

/** Where each box goes: one column per level, each box centred on the leaves below it. */
function layout(tree: TreeInput): { placed: Placed[]; rows: number } {
  const sizes = tree.levels.map((l) => l.length);
  const below = (d: number) => sizes.slice(d).reduce((a, n) => a * n, 1);
  const rows = below(0);
  const placed = treeNodes(tree).map((id) => {
    const path = id === ROOT ? [] : id.split('-').map(Number);
    const row = path.reduce((acc, i, d) => acc + i * below(d + 1), 0);
    return { id, col: path.length, row, span: below(path.length) };
  });
  return { placed, rows };
}

interface DiagramProps {
  tree: TreeInput;
  mode: Mode;
  shown: Record<NodeId, Fraction>;
  answers?: Record<NodeId, Fraction>;
  highlight?: { fills?: NodeId; uses: NodeId[] };
  onChange?: (t: TreeInput) => void;
}

function TreeDiagram({ tree, mode, shown, answers, highlight, onChange }: DiagramProps) {
  const setValue = (id: NodeId, value: string) => onChange?.({ ...tree, values: { ...tree.values, [id]: value } });
  const active = new Set<NodeId>([...(highlight?.uses ?? []), ...(highlight?.fills ? [highlight.fills] : [])]);
  const totals = totalIds(tree);
  const showTotals = totals.length > 0 && (mode === 'setup' || totals.some((t) => tree.values[t]));
  const { placed, rows } = layout(tree);
  const cols = tree.levels.length + 1;
  const centre = (n: Placed) => (n.row + n.span / 2) * 100;
  const byId = new Map(placed.map((n) => [n.id, n]));

  return (
    <div>
      {mode === 'setup' && <ShapeEditor tree={tree} onChange={(t) => onChange?.(t)} />}
      <div className="overflow-x-auto">
        <div
          className="relative grid min-w-[20rem]"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
            height: `max(22rem, ${rows * 4.4}rem)`,
            minWidth: `${cols * 6.5}rem`,
          }}
        >
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${cols * 100} ${rows * 100}`} preserveAspectRatio="none" aria-hidden>
            {placed.flatMap((n) =>
              childrenOf(tree, n.id).map((cid) => {
                const c = byId.get(cid)!;
                const lit = highlight?.fills && active.has(cid) && active.has(n.id);
                return (
                  <motion.line
                    key={`${n.id}-${cid}`}
                    x1={n.col * 100 + 88}
                    y1={centre(n)}
                    x2={c.col * 100 + 12}
                    y2={centre(c)}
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
          {placed.map((n) => (
            <div key={n.id} className="relative flex items-center justify-center px-[4%] py-1" style={{ gridColumn: n.col + 1, gridRow: `${n.row + 1} / span ${n.span}` }}>
              <TreeNode
                id={n.id}
                label={labelOf(tree, n.id)}
                raw={tree.values[n.id] ?? ''}
                mode={mode}
                value={shown[n.id]}
                answer={answers?.[n.id]}
                state={highlight?.fills === n.id ? 'fill' : active.has(n.id) ? 'use' : 'idle'}
                onValue={setValue}
              />
            </div>
          ))}
        </div>
      </div>

      {showTotals && (
        <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3 border-t border-line pt-4">
          {totals.map((id) => (
            <motion.div
              key={id}
              animate={highlight?.fills === id ? { scale: [1, 1.05, 1] } : { scale: 1 }}
              className={cx(
                'flex items-center justify-between gap-2 rounded-2xl bg-surface-2 px-3 py-2 text-sm ring-accent/30',
                highlight?.fills === id ? 'ring-4 ring-good/25' : active.has(id) && 'ring-2',
              )}
            >
              <span className="min-w-0 truncate text-muted">
                Total <b className="font-medium text-fg">{labelOf(tree, id)}</b>
              </span>
              {mode === 'setup' ? (
                <ValueInput value={tree.values[id] ?? ''} onChange={(v) => setValue(id, v)} label={`Total ${labelOf(tree, id)}`} small />
              ) : (
                <span className={cx('font-semibold tabular-nums', active.has(id) && 'text-accent')}>{shown[id]?.toString() ?? tree.values[id] ?? '–'}</span>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Name the groups, and add or remove branches and levels. */
function ShapeEditor({ tree, onChange }: { tree: TreeInput; onChange: (t: TreeInput) => void }) {
  const rename = (level: number, i: number, name: string) => onChange({ ...tree, levels: tree.levels.map((cats, d) => (d === level ? cats.map((c, j) => (j === i ? name : c)) : cats)) });
  const field = 'h-8 min-w-0 rounded-lg border border-line bg-surface-2 px-2 text-sm outline-none transition focus:border-accent focus:bg-surface';
  const small = 'flex h-8 shrink-0 items-center justify-center rounded-lg px-2.5 text-xs font-medium transition';
  return (
    <div className="mb-5 space-y-2.5 border-b border-line pb-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-16 shrink-0 text-xs font-semibold tracking-wider text-muted uppercase">Group</span>
        <input value={tree.root} onChange={(e) => onChange({ ...tree, root: e.target.value })} aria-label="What the whole group is called" className={cx(field, 'w-32')} />
      </div>
      {tree.levels.map((cats, level) => (
        <div key={level} className="flex flex-wrap items-center gap-2">
          <span className="w-16 shrink-0 text-xs font-semibold tracking-wider text-muted uppercase">Split {level + 1}</span>
          {cats.map((c, i) => (
            <span key={i} className="flex items-center rounded-lg">
              <input value={c} onChange={(e) => rename(level, i, e.target.value)} aria-label={`Split ${level + 1}, branch ${i + 1}`} className={cx(field, 'w-24 rounded-r-none')} />
              <button
                type="button"
                onClick={() => onChange(removeBranch(tree, level, i))}
                disabled={cats.length <= 2}
                aria-label={`Remove ${c}`}
                className={cx(small, 'rounded-l-none border border-l-0 border-line text-muted hover:text-bad disabled:opacity-30 disabled:hover:text-muted')}
              >
                <XIcon size={13} />
              </button>
            </span>
          ))}
          {cats.length < MAX_BRANCHES && (
            <button type="button" onClick={() => onChange(addBranch(tree, level))} className={cx(small, 'border border-dashed border-line text-muted hover:border-accent hover:text-accent')}>
              + branch
            </button>
          )}
        </div>
      ))}
      <div className="flex flex-wrap gap-2 pt-1">
        {tree.levels.length < MAX_LEVELS && (
          <button type="button" onClick={() => onChange(addLevel(tree))} className={cx(small, 'bg-surface-2 text-muted hover:text-accent')}>
            + Add a split
          </button>
        )}
        {tree.levels.length > 1 && (
          <button type="button" onClick={() => onChange(removeLevel(tree))} className={cx(small, 'bg-surface-2 text-muted hover:text-bad')}>
            Remove the last split
          </button>
        )}
      </div>
    </div>
  );
}

function TreeNode({
  id,
  label,
  raw,
  mode,
  value,
  answer,
  state,
  onValue,
}: {
  id: NodeId;
  label: string;
  raw: string;
  mode: Mode;
  value?: Fraction;
  answer?: Fraction;
  state: 'fill' | 'use' | 'idle';
  onValue: (id: NodeId, v: string) => void;
}) {
  const entry = parseEntry(raw);
  return (
    <motion.div
      layout="position"
      animate={state === 'fill' ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={{ duration: 0.45 }}
      className={cx(
        'relative z-10 w-full max-w-[9.5rem] rounded-2xl border bg-surface px-2 py-1.5 text-center shadow-sm transition-colors duration-300',
        state === 'fill' ? 'border-good ring-4 ring-good/20' : state === 'use' ? 'border-accent ring-4 ring-accent/15' : 'border-line',
      )}
    >
      <div className="truncate text-xs text-muted" title={label}>
        {label}
      </div>
      <div className="mt-0.5 flex h-8 items-center justify-center text-lg font-semibold tabular-nums sm:text-2xl">
        {mode === 'setup' ? (
          <ValueInput value={raw} onChange={(v) => onValue(id, v)} label={`Value for ${label}`} />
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
        'h-9 w-full max-w-[6rem] rounded-lg border-2 border-dashed bg-transparent text-center text-lg font-semibold tabular-nums outline-none transition-colors placeholder:text-muted/60',
        verdict === 'right' ? 'border-good bg-good-soft text-good' : verdict === 'wrong' ? 'border-bad bg-bad-soft text-bad' : 'border-line focus:border-accent',
      )}
    />
  );
}
