import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import { CheckBar } from '@/core/ui/CheckBar';
import { SPRING_SNAPPY } from '@/core/ui/motion';
import { Panel, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { checkStandardForm } from '../logic/standardForm';
import type { Hop, SFSolution } from '../logic/standardForm';

export function StandardFormScene({ problem }: { problem: SFSolution }) {
  const stepper = useStepper(problem.steps);
  const placeholder = problem.wantSF ? 'Got an answer? e.g. 4.5 × 10^4' : 'Got an answer? e.g. 45000';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="cascade space-y-5">
        <Stage stepper={stepper} start={problem.start} />
        <CheckBar placeholder={placeholder} check={(s) => checkStandardForm(s, problem)} />
      </div>
      {problem.hop ? (
        <Panel title="The point hops">
          <PointHop hop={problem.hop} active={stepper.index >= problem.hop.step} />
        </Panel>
      ) : (
        <Panel title="Powers of 10">
          <PowersPanel />
        </Panel>
      )}
    </div>
  );
}

const BOX = 34; // px per digit

/** A row of digits with the decimal point hopping from one place to another, counting the hops. */
function PointHop({ hop, active }: { hop: Hop; active: boolean }) {
  const [pos, setPos] = useState(hop.from);
  const dir = Math.sign(hop.to - hop.from);
  const total = Math.abs(hop.to - hop.from);
  const done = Math.abs(pos - hop.from);

  // One hop at a time once the step is reached; back to the start if you step back
  useEffect(() => {
    if (!active) {
      setPos(hop.from);
      return;
    }
    if (pos === hop.to) return;
    const t = setTimeout(() => setPos((p) => p + dir), pos === hop.from ? 500 : 420);
    return () => clearTimeout(t);
  }, [active, pos, hop, dir]);

  const width = hop.digits.length * BOX;
  const shown = done === total && total ? `\\times 10^{${hop.power}}` : '';
  const leadingZeros = hop.digits.search(/[1-9]/);
  return (
    <div className="flex flex-col items-center">
      {/* A scroller clips whatever pokes out of it, so pad it: room for the dot below the digits and its glow at both ends */}
      <div className="max-w-full overflow-x-auto">
        <div className="mx-auto w-fit px-4 pb-6">
        <div className="relative pt-12" style={{ width: width + 8 }}>
          {/* Arcs for the hops made so far, numbered */}
          <svg className="pointer-events-none absolute top-0 left-0" width={width + 8} height={48} aria-hidden>
            {Array.from({ length: done }, (_, i) => {
              const a = (hop.from + dir * i) * BOX + 4;
              const b = (hop.from + dir * (i + 1)) * BOX + 4;
              return (
                <motion.g key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <motion.path d={`M${a} 44 Q${(a + b) / 2} 14 ${b} 44`} fill="none" stroke="var(--accent)" strokeWidth={2} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3 }} />
                  <text x={(a + b) / 2} y={22} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--accent)">
                    {i + 1}
                  </text>
                </motion.g>
              );
            })}
          </svg>
          <div className="flex pl-1">
            {[...hop.digits].map((d, i) => {
              const filler = d === '0' && (i < leadingZeros || i >= hop.digits.replace(/0+$/, '').length);
              return (
                <div key={i} className={cx('flex h-11 items-center justify-center rounded-lg border border-line bg-surface-2 font-mono text-xl font-semibold', filler ? 'text-muted' : 'text-fg')} style={{ width: BOX - 4, marginRight: 4 }}>
                  {d}
                </div>
              );
            })}
          </div>
          {/* The point itself, bouncing from place to place */}
          <motion.div
            className="absolute bottom-0 h-3.5 w-3.5 rounded-full bg-accent shadow-[0_0_10px_2px_color-mix(in_oklab,var(--accent)_60%,transparent)]"
            initial={false}
            animate={{ left: pos * BOX - 3, y: [0, -14, 0] }}
            transition={{ left: SPRING_SNAPPY, y: { duration: 0.35 } }}
            key={pos}
            style={{ marginBottom: -6 }}
          />
        </div>
        </div>
      </div>
      <div className="mt-1 flex h-10 items-center gap-2 text-sm text-muted">
        <span>
          {done} hop{done === 1 ? '' : 's'} {dir > 0 ? 'right' : dir < 0 ? 'left' : ''}
        </span>
        <AnimatePresence>
          {shown && (
            <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} className="rounded-xl bg-accent-soft px-2.5 py-1 text-base text-accent">
              <Tex math={shown} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** A reminder of what the powers mean, for calculations. */
function PowersPanel() {
  const rows: [string, string][] = [
    ['10^{6}', '1\\,000\\,000'],
    ['10^{3}', '1000'],
    ['10^{1}', '10'],
    ['10^{0}', '1'],
    ['10^{-1}', '0.1'],
    ['10^{-3}', '0.001'],
  ];
  return (
    <div className="space-y-1.5">
      {rows.map(([p, v], i) => (
        <motion.div key={p} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ ...SPRING_SNAPPY, delay: i * 0.05 }} className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-1.5">
          <Tex math={p} />
          <Tex math={v} className="text-muted" />
        </motion.div>
      ))}
      <p className="pt-2 text-center text-sm text-muted">
        Multiplying adds the powers: <Tex math="10^3 \times 10^2 = 10^5" />. Dividing subtracts them.
      </p>
    </div>
  );
}
