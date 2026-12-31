import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { SPRING } from '@/core/ui/motion';
import { Button, cx } from '@/core/ui/primitives';
import { randomInt } from '../logic/chance';
import type { ChanceQuery } from '../logic/chance';

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

export function ChanceScene({ problem }: { problem: ChanceQuery }) {
  const [go, setGo] = useState(0);
  const key = JSON.stringify(problem);
  const results = useMemo(() => draw(problem), [key, go]);
  const { value, label, again } = say(problem, results);
  return (
    <AnswerLayout>
      <motion.div key={`${key}:${go}`} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={SPRING} aria-live="polite">
        <Headline label={label} value={value} />
      </motion.div>
      {(problem.kind === 'coin' || problem.kind === 'dice') && (
        <div className="flex flex-wrap justify-center gap-3">
          {results.map((r, i) => (
            <motion.div key={`${key}:${go}:${i}`} initial={{ rotate: -200, y: -30, opacity: 0 }} animate={{ rotate: 0, y: 0, opacity: 1 }} transition={{ ...SPRING, delay: Math.min(i * 0.04, 0.5) }}>
              {problem.kind === 'dice' ? (
                <Die value={r} sides={problem.sides} />
              ) : (
                <span className={cx('flex h-16 w-16 items-center justify-center rounded-full border-2 text-lg font-bold', r ? 'border-warn bg-warn-soft text-warn' : 'border-axis bg-surface-2 text-muted')}>{r ? 'H' : 'T'}</span>
              )}
            </motion.div>
          ))}
        </div>
      )}
      <div className="flex justify-center">
        <Button variant="primary" onClick={() => setGo((n) => n + 1)}>
          {again}
        </Button>
      </div>
    </AnswerLayout>
  );
}

function draw(q: ChanceQuery): number[] {
  if (q.kind === 'coin') return Array.from({ length: q.count }, () => randomInt(0, 1));
  if (q.kind === 'dice') return Array.from({ length: q.count }, () => randomInt(1, q.sides));
  return [q.kind === 'number' ? randomInt(q.from, q.to) : randomInt(0, q.options.length - 1)];
}
function say(q: ChanceQuery, r: number[]): { value: string; label: string; again: string } {
  const sum = r.reduce((a, b) => a + b, 0);
  switch (q.kind) {
    case 'coin':
      return q.count === 1 ? { label: 'It landed on', value: r[0] ? 'Heads' : 'Tails', again: 'Flip again' } : { label: `${q.count} coins`, value: `${sum} heads, ${q.count - sum} tails`, again: 'Flip again' };
    case 'dice':
      return { label: `${q.count > 1 ? `Total of ${q.count} dice` : 'You rolled'}${q.sides === 6 ? '' : ` (${q.sides} sides)`}`, value: String(sum), again: 'Roll again' };
    case 'number':
      return { label: `From ${q.from.toLocaleString()} to ${q.to.toLocaleString()}`, value: r[0].toLocaleString(), again: 'Another one' };
    case 'pick':
      return { label: `Out of ${q.options.length}`, value: q.options[r[0]], again: 'Pick again' };
  }
}

function Die({ value, sides }: { value: number; sides: number }) {
  return (
    <svg viewBox="-30 -30 60 60" className="h-16 w-16" role="img" aria-label={String(value)}>
      <rect x={-28} y={-28} width={56} height={56} rx={13} fill="var(--fg)" />
      {sides === 6 ? (
        PIPS[value].map(([x, y], i) => <circle key={i} cx={x * 14} cy={y * 14} r={5} fill="var(--bg)" />)
      ) : (
        <text textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={700} fill="var(--bg)">
          {value}
        </text>
      )}
    </svg>
  );
}
