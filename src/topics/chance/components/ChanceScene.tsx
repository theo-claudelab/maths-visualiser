import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { useAsk, useToggleKey } from '@/core/ask';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { SPRING } from '@/core/ui/motion';
import { NumberField, Slider, useFlash } from '@/core/ui/fields';
import { Button, Chip, Panel, Toggle, cx } from '@/core/ui/primitives';
import { password, randomInt } from '../logic/chance';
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
  if (problem.kind === 'password') return <Password length={problem.length} />;
  if (problem.kind === 'pick') return <Wheel options={problem.options} />;
  return <Throw problem={problem} />;
}

type Thrown = Exclude<ChanceQuery, { kind: 'password' | 'pick' }>;
function Throw({ problem }: { problem: Thrown }) {
  const ask = useAsk();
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
        <div className="trickle flex flex-wrap justify-center gap-3">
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
      <Panel>
        {problem.kind === 'dice' && (
          <div className="cascade space-y-5">
            <Slider label="How many dice" value={problem.count} min={1} max={12} onChange={(n) => ask(`roll ${n}d${problem.sides}`)} />
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-sm text-muted">Sides</span>
              {[4, 6, 8, 10, 12, 20, 100].map((s) => <Chip key={s} active={problem.sides === s} onClick={() => ask(`roll ${problem.count}d${s}`)}>{s}</Chip>)}
            </div>
          </div>
        )}
        {problem.kind === 'coin' && <Slider label="How many coins" value={problem.count} min={1} max={20} onChange={(n) => ask(n === 1 ? 'flip a coin' : `flip ${n} coins`)} />}
        {problem.kind === 'number' && (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><p className="mb-1.5 text-muted">From</p><NumberField label="From" value={problem.from} max={problem.to} onChange={(v) => Number.isInteger(v) && ask(`random number ${v} to ${problem.to}`)} /></div>
            <div><p className="mb-1.5 text-muted">To</p><NumberField label="To" value={problem.to} min={problem.from} onChange={(v) => Number.isInteger(v) && ask(`random number ${problem.from} to ${v}`)} /></div>
          </div>
        )}
      </Panel>
    </AnswerLayout>
  );
}

function draw(q: Thrown): number[] {
  if (q.kind === 'coin') return Array.from({ length: q.count }, () => randomInt(0, 1));
  if (q.kind === 'dice') return Array.from({ length: q.count }, () => randomInt(1, q.sides));
  return [randomInt(q.from, q.to)];
}
function say(q: Thrown, r: number[]): { value: string; label: string; again: string } {
  const sum = r.reduce((a, b) => a + b, 0);
  switch (q.kind) {
    case 'coin':
      return q.count === 1 ? { label: 'It landed on', value: r[0] ? 'Heads' : 'Tails', again: 'Flip again' } : { label: `${q.count} coins`, value: `${sum} heads, ${q.count - sum} tails`, again: 'Flip again' };
    case 'dice':
      return { label: `${q.count > 1 ? `Total of ${q.count} dice` : 'You rolled'}${q.sides === 6 ? '' : ` (${q.sides} sides)`}`, value: String(sum), again: 'Roll again' };
    case 'number':
      return { label: `From ${q.from.toLocaleString()} to ${q.to.toLocaleString()}`, value: r[0].toLocaleString(), again: 'Another one' };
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

function Password({ length }: { length: number }) {
  const ask = useAsk();
  const [use, setUse] = useState({ digits: true, symbols: true });
  const [go, setGo] = useState(0);
  const text = useMemo(() => password(length, use), [length, use, go]);
  const [copied, flash] = useFlash();
  const bits = Math.floor(length * Math.log2(49 + (use.digits ? 8 : 0) + (use.symbols ? 12 : 0)));
  return (
    <AnswerLayout>
      <Panel>
        <p className="py-5 text-center font-mono text-2xl font-semibold break-all sm:text-3xl">{text}</p>
        <div className="flex justify-center gap-2">
          <Button variant="primary" onClick={() => navigator.clipboard?.writeText(text).then(flash, () => {})}>{copied ? 'Copied' : 'Copy'}</Button>
          <Button onClick={() => setGo((n) => n + 1)}>Another one</Button>
        </div>
      </Panel>
      <Panel>
        <div className="cascade space-y-5">
          <Slider label="Length" value={length} min={8} max={64} onChange={(n) => ask(`password ${n} characters`)} />
          <div className="flex flex-wrap gap-6">
            <Toggle label="Numbers" checked={use.digits} onChange={(digits) => setUse((u) => ({ ...u, digits }))} />
            <Toggle label="Symbols" checked={use.symbols} onChange={(symbols) => setUse((u) => ({ ...u, symbols }))} />
          </div>
          <p className="text-sm text-muted">{bits >= 90 ? 'Very strong' : bits >= 65 ? 'Strong' : 'Fine for low-risk accounts'}. Made in your browser, never sent or saved.</p>
        </div>
      </Panel>
    </AnswerLayout>
  );
}

const SLICES = ['#5b5bd6', '#1f7a70', '#9a5a12', '#a13d63', '#2b6f99', '#5d7a1c'];
function Wheel({ options }: { options: string[] }) {
  const ask = useAsk();
  const n = options.length;
  const [spin, setSpin] = useState<{ angle: number; pick: number | null }>({ angle: 0, pick: null });
  const [turning, setTurning] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const picked = !turning && spin.pick !== null && spin.pick < n ? options[spin.pick] : null;
  const go = () => {
    if (turning) return;
    // Choose fairly first, then turn the wheel to it, landing somewhere inside the slice
    const pick = randomInt(0, n - 1);
    const land = 360 - ((pick + 0.15 + randomInt(0, 70) / 100) * 360) / n;
    setTurning(true);
    setSpin((s) => ({ pick, angle: s.angle - (s.angle % 360) + 360 * 5 + land }));
  };
  useToggleKey(go, false);
  const at = (i: number, r: number) => [Math.sin((i / n) * 2 * Math.PI) * r, -Math.cos((i / n) * 2 * Math.PI) * r];
  return (
    <AnswerLayout
      side={
        <Panel title="Choices, one on each line">
          <textarea
            aria-label="Choices"
            rows={Math.min(10, n + 1)}
            value={draft ?? options.join('\n')}
            onFocus={() => setDraft(options.join('\n'))}
            onBlur={() => setDraft(null)}
            onChange={(e) => {
              setDraft(e.target.value);
              const list = e.target.value.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
              if (list.length >= 2) (setSpin((s) => ({ ...s, pick: null })), ask(`pick ${list.join(', ')}`));
            }}
            className="block w-full resize-none rounded-2xl border border-line bg-surface-2/60 p-3 outline-none focus:border-accent/60"
          />
        </Panel>
      }
    >
      <div className="relative mx-auto max-w-80 pt-4">
        <span aria-hidden className="absolute top-1 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[11px] border-t-[20px] border-x-transparent border-t-fg" />
        <motion.svg viewBox="-102 -102 204 204" className="block w-full" aria-hidden initial={false} animate={{ rotate: spin.angle }} transition={{ duration: 3.6, ease: [0.12, 0.7, 0.1, 1] }} onAnimationComplete={() => setTurning(false)}>
          {options.map((o, i) => {
            const [x0, y0] = at(i, 100);
            const [x1, y1] = at(i + 1, 100);
            // The last slice never matches the first one it sits beside
            const colour = SLICES[i === n - 1 && i % SLICES.length === 0 ? 3 : i % SLICES.length];
            return (
              <g key={i}>
                <path d={`M0 0L${x0} ${y0}A100 100 0 ${n < 2 ? 1 : 0} 1 ${x1} ${y1}Z`} fill={colour} stroke="var(--bg)" strokeWidth={1.5} />
                <text transform={`rotate(${((i + 0.5) / n) * 360 - 90}) translate(92 0)`} textAnchor="end" dominantBaseline="central" fontSize={Math.max(5, Math.min(13, 150 / n))} fontWeight={600} fill="#fff">
                  {o.length > 14 ? `${o.slice(0, 13)}…` : o}
                </text>
              </g>
            );
          })}
          <circle r={9} fill="var(--fg)" />
        </motion.svg>
      </div>
      <div aria-live="polite"><Headline label={picked ? 'It landed on' : undefined} value={picked ?? (turning ? '…' : 'Give it a spin')} /></div>
      <div className="flex justify-center"><Button variant="primary" disabled={turning} onClick={go}>{spin.pick === null ? 'Spin' : 'Spin again'}</Button></div>
    </AnswerLayout>
  );
}
