import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useAsk } from '@/core/ask';
import { say } from '@/core/region';
import { Headline } from '@/core/ui/Answer';
import { Button, Chip, Panel, Segmented, cx } from '@/core/ui/primitives';
import { sparkle } from '@/core/ui/sparkle';
import { RichText } from '@/core/ui/Tex';
import { DIAGRAMS } from '../logic/diagrams';
import type { DiagramQuery } from '../logic/diagrams';
import { Art } from './Art';

// Golgi was a person
const low = (name: string) => say(/^Golgi/.test(name) ? name : name.toLowerCase());
const shuffled = (n: number) => Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);

export function DiagramScene({ problem: { diagram: d } }: { problem: DiagramQuery }) {
  return <Explore key={d.id} d={d} />;
}

function Explore({ d }: { d: DiagramQuery['diagram'] }) {
  const ask = useAsk();
  const [mode, setMode] = useState<'explore' | 'quiz'>('explore');
  const [on, setOn] = useState(0);
  // The quiz: parts to find, in a random order, and how many were found first time
  const [order, setOrder] = useState<number[]>([]);
  const [turn, setTurn] = useState(0);
  const [missed, setMissed] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const spots = useRef<SVGGElement>(null);
  const quiz = mode === 'quiz';
  const over = quiz && turn >= order.length;
  const start = () => { setOrder(shuffled(d.parts.length)); setTurn(0); setMissed([]); setScore(0); setMode('quiz'); };
  const tap = (i: number) => {
    if (!quiz) return setOn(i);
    if (over) return;
    if (i !== order[turn]) return setMissed([...new Set([...missed, i])]);
    sparkle(spots.current?.children[i], 10);
    if (!missed.length) setScore(score + 1);
    setMissed([]);
    setTurn(turn + 1);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (quiz || (e.target instanceof Element && e.target.closest('input, textarea'))) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') setOn((n) => (n + (e.key === 'ArrowRight' ? 1 : d.parts.length - 1)) % d.parts.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [quiz]);
  const found = order.slice(0, turn);
  const part = d.parts[on];
  return (
    <div className="cascade mx-auto max-w-5xl space-y-5">
      <div className="text-center"><h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{d.title}</h2></div>
      <div className="flex justify-center"><Segmented label="What to do" value={mode} onChange={(m) => (m === 'quiz' ? start() : setMode('explore'))} options={[{ value: 'explore', label: 'Explore' }, { value: 'quiz', label: 'Find the parts' }]} /></div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel>
          <svg viewBox="0 0 400 300" className="w-full select-none" role="group" aria-label={d.title}>
            <Art id={d.id} />
            <g ref={spots}>
            {d.parts.map((q, i) => {
              const lit = quiz ? found.includes(i) : i === on;
              const no = quiz && missed.includes(i);
              const c = no ? 'var(--bad)' : lit ? (quiz ? 'var(--good)' : 'var(--accent)') : 'var(--surface)';
              return (
                <g key={q.name} role="button" tabIndex={0} aria-label={quiz && !lit ? `Spot ${i + 1}` : q.name} onClick={() => tap(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.stopPropagation(), tap(i))} className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-[var(--accent)]">
                  <circle cx={q.at[0]} cy={q.at[1]} r={20} fill="transparent" stroke="none" />
                  {lit && !quiz && <motion.circle cx={q.at[0]} cy={q.at[1]} fill="none" stroke="var(--accent)" initial={{ r: 9, opacity: 0.8 }} animate={{ r: 20, opacity: 0 }} transition={{ repeat: Infinity, duration: 1.5 }} />}
                  <motion.circle cx={q.at[0]} cy={q.at[1]} initial={{ r: 0 }} animate={{ r: lit ? 10 : 8 }} fill={c} stroke="var(--fg)" strokeWidth={1.5} />
                  <text x={q.at[0]} y={q.at[1] + 3.5} textAnchor="middle" fontSize={10} fontWeight={700} fill={lit || no ? 'var(--surface)' : 'var(--fg)'}>{quiz ? (lit ? '✓' : no ? '×' : '') : i + 1}</text>
                </g>
              );
            })}
            </g>
          </svg>
        </Panel>
        <div className="cascade space-y-5">
          {quiz ? (
            <Panel>
              <div aria-live="polite" className="py-2 text-center">
                {over ? (
                  <>
                    <Headline label="Found first time" value={`${score} / ${d.parts.length}`} note={score === d.parts.length ? 'Every one. Nicely done.' : score > d.parts.length / 2 ? 'Nearly there. Go again?' : 'Have another look, then try again.'} />
                    <Button variant="primary" onClick={start}>Try again</Button>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-muted">{turn + 1} of {order.length}. Tap the</p>
                    <p className="mt-1 text-2xl font-semibold">{low(d.parts[order[turn]]?.name ?? '')}</p>
                    <p className="mt-2 min-h-5 text-sm text-bad">{missed.length > 0 && `That's the ${low(d.parts[missed.at(-1)!].name)}.`}</p>
                  </>
                )}
              </div>
            </Panel>
          ) : (
            <>
              <Panel>
                <AnimatePresence mode="wait">
                  <motion.div key={on} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} className="min-h-28">
                    <h3 className="text-xl font-semibold">{d.ordered && <span className="text-accent">{on + 1}. </span>}{say(part.name)}</h3>
                    <p className="mt-2 leading-relaxed text-muted"><RichText text={say(part.says)} /></p>
                  </motion.div>
                </AnimatePresence>
                <div className="mt-3 flex justify-between"><Button size="sm" onClick={() => setOn((on + d.parts.length - 1) % d.parts.length)}>Back</Button><Button size="sm" variant="primary" onClick={() => setOn((on + 1) % d.parts.length)}>Next</Button></div>
              </Panel>
              <ol className="trickle flex flex-wrap gap-2">{d.parts.map((q, i) => <li key={q.name}><Chip active={i === on} onClick={() => setOn(i)}>{i + 1} · {q.name}</Chip></li>)}</ol>
            </>
          )}
        </div>
      </div>
      <div className={cx('flex flex-wrap justify-center gap-2')}>
        {DIAGRAMS.filter((x) => x !== d).map((x) => <Chip key={x.id} onClick={() => ask(`${x.title.replace(/^(?:An?|The) |, stage by stage|^Inside (?:the|a) /g, '').toLowerCase().replace(/^earth$/, 'layers of the earth')} diagram`)}>{x.title}</Chip>)}
        <Chip onClick={() => ask(`look up ${d.more}`)}>Read more</Chip>
      </div>
    </div>
  );
}
