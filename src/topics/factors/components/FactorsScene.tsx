import { AnimatePresence, motion } from 'motion/react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { SPRING, SPRING_SNAPPY } from '@/core/ui/motion';
import { Panel, cx } from '@/core/ui/primitives';
import { checkFactors } from '../logic/factors';
import type { FactorsSolution, Split } from '../logic/factors';

export function FactorsScene({ problem }: { problem: FactorsSolution }) {
  const stepper = useStepper(problem.steps);
  const at = stepper.index;
  const placeholder =
    problem.kind === 'primes'
      ? 'Got an answer? e.g. 2^3 × 3^2 × 5'
      : problem.kind === 'isPrime'
        ? 'Prime? Type yes or no'
        : problem.kind === 'factors' || problem.kind === 'multiples'
          ? 'Got an answer? e.g. 1, 2, 3, 4, 6'
          : problem.kind === 'both'
            ? 'Got an answer? e.g. GCF 12, LCM 360'
            : 'Got an answer? e.g. 12';
  const showTrees = problem.trees.some((t) => t.splits.length);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkFactors(s, problem)} />
      </div>
      <div className="cascade space-y-5">
        {showTrees && (
          <Panel title={problem.trees.length > 1 ? 'Factor trees' : 'Factor tree'}>
            <div className={cx('grid gap-3', problem.trees.length > 1 && 'grid-cols-2')}>
              {problem.trees.map((t) => (
                <FactorTree key={t.n} n={t.n} splits={t.splits} shown={t.at.filter((s) => s <= at).length} />
              ))}
            </div>
          </Panel>
        )}
        {problem.venn && (
          <AnimatePresence>
            {at >= problem.venn.step && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={SPRING}>
                <Panel title="Venn diagram">
                  <Venn sol={problem} at={at} />
                </Panel>
              </motion.div>
            )}
          </AnimatePresence>
        )}
        {problem.pairs && (
          <Panel title="Factor pairs">
            <FactorPairs pairs={problem.pairs} active={at >= 0} />
          </Panel>
        )}
      </div>
    </div>
  );
}

/**
 * A factor tree: each number splits into a prime (circled, to the left) and what's left
 * (to the right), which keeps splitting until it is prime too.
 */
function FactorTree({ n, splits, shown }: { n: number; splits: Split[]; shown: number }) {
  const DX = 46;
  const DY = 58;
  const depth = splits.length;
  const width = DX * (depth + 2) + 40;
  const height = DY * (depth + 1) + 40;
  const node = (i: number) => ({ x: 40 + DX * (i + 1), y: 26 + DY * i });
  const last = splits[splits.length - 1];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto w-full max-w-[20rem] select-none" style={{ maxHeight: '26rem' }} role="img" aria-label={`Factor tree for ${n}`}>
      {splits.map((s, i) => {
        if (i >= shown) return null;
        const top = node(i);
        const right = node(i + 1);
        const left = { x: top.x - DX, y: top.y + DY };
        const done = i === splits.length - 1;
        return (
          <motion.g key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <motion.line x1={top.x} y1={top.y + 13} x2={left.x} y2={left.y - 15} stroke="var(--axis)" strokeWidth={2} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3 }} />
            <motion.line x1={top.x} y1={top.y + 13} x2={right.x} y2={right.y - 15} stroke="var(--axis)" strokeWidth={2} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3 }} />
            <Leaf x={left.x} y={left.y} value={s.p} prime />
            {/* The last split's other branch is prime too */}
            {done && <Leaf x={right.x} y={right.y} value={last.q} prime />}
          </motion.g>
        );
      })}
      {[n, ...splits.slice(0, shown).filter((_, i) => i < splits.length - 1).map((s) => s.q)].map((v, i) => (
        <Leaf key={`c${i}`} x={node(i).x} y={node(i).y} value={v} />
      ))}
    </svg>
  );
}

function Leaf({ x, y, value, prime }: { x: number; y: number; value: number; prime?: boolean }) {
  const r = Math.max(15, `${value}`.length * 5.5);
  return (
    <motion.g initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...SPRING_SNAPPY, delay: 0.2 }} style={{ transformOrigin: `${x}px ${y}px` }}>
      {prime && <circle cx={x} cy={y} r={r} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={2} />}
      <text x={x} y={y + 5.5} textAnchor="middle" fontSize={16} fontWeight={700} fill={prime ? 'var(--accent)' : 'var(--fg)'}>
        {value}
      </text>
    </motion.g>
  );
}

/** Two overlapping circles: primes only in the first, shared, and only in the second. */
function Venn({ sol, at }: { sol: FactorsSolution; at: number }) {
  const v = sol.venn!;
  const [a, b] = sol.numbers;
  const after = (title: string) => {
    const i = sol.steps.findIndex((s) => s.title.startsWith(title));
    return i >= 0 && at >= i;
  };
  const hcfLit = after('GCF');
  const lcmLit = after('LCM');
  const chips = (xs: number[], cx: number, lit: boolean) =>
    xs.map((p, i) => {
      const cols = Math.min(2, xs.length);
      const x = cx + ((i % cols) - (cols - 1) / 2) * 34;
      const y = 112 + (Math.floor(i / cols) - (Math.ceil(xs.length / cols) - 1) / 2) * 32;
      return (
        <motion.g key={`${cx}-${i}`} initial={{ opacity: 0, scale: 0.3, y: -20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ ...SPRING_SNAPPY, delay: 0.1 + i * 0.08 }} style={{ transformOrigin: `${x}px ${y}px` }}>
          <circle cx={x} cy={y} r={14} fill={lit ? 'var(--accent)' : 'var(--surface)'} stroke="var(--accent)" strokeWidth={1.5} />
          <text x={x} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill={lit ? 'var(--accent-fg)' : 'var(--accent)'}>
            {p}
          </text>
        </motion.g>
      );
    });
  return (
    <div>
      <svg viewBox="0 0 320 220" className="w-full select-none" role="img" aria-label="Venn diagram of the prime factors">
        <circle cx={120} cy={112} r={88} fill="var(--s2)" fillOpacity={0.1} stroke="var(--s2)" strokeWidth={2} />
        <circle cx={200} cy={112} r={88} fill="var(--s3)" fillOpacity={0.1} stroke="var(--s3)" strokeWidth={2} />
        <text x={70} y={20} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--s2)">
          {a}
        </text>
        <text x={250} y={20} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--s3)">
          {b}
        </text>
        {chips(v.left, 78, lcmLit)}
        {chips(v.middle, 160, hcfLit || lcmLit)}
        {chips(v.right, 242, lcmLit)}
      </svg>
      <div className="mt-1 flex justify-center gap-3 text-sm">
        {sol.value.hcf !== undefined && (
          <span className={cx('rounded-xl px-2.5 py-1 transition-colors', hcfLit ? 'bg-accent-soft text-accent' : 'text-muted')}>GCF = middle{hcfLit ? ` = ${sol.value.hcf}` : ''}</span>
        )}
        {sol.value.lcm !== undefined && (
          <span className={cx('rounded-xl px-2.5 py-1 transition-colors', lcmLit ? 'bg-accent-soft text-accent' : 'text-muted')}>LCM = everything{lcmLit ? ` = ${sol.value.lcm}` : ''}</span>
        )}
      </div>
    </div>
  );
}

/** Factor pairs as rectangles of dots: 3 × 8 is 3 rows of 8. */
function FactorPairs({ pairs, active }: { pairs: [number, number][]; active: boolean }) {
  return (
    <div className="trickle flex flex-wrap justify-center gap-2">
      {pairs.map(([a, b], i) => (
        <motion.div
          key={a}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={active ? { opacity: 1, scale: 1 } : { opacity: 0.2, scale: 0.9 }}
          transition={{ ...SPRING_SNAPPY, delay: active ? i * 0.12 : 0 }}
          className="rounded-xl bg-surface-2 px-3 py-1.5 text-center font-semibold tabular-nums"
        >
          {a} × {b}
        </motion.div>
      ))}
    </div>
  );
}
