import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useAsk, useToggleKey } from '@/core/ask';
import { AnswerLayout } from '@/core/ui/Answer';
import { Slider } from '@/core/ui/fields';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { SPRING_SNAPPY } from '@/core/ui/motion';
import { SORTS, searchFrames, sortFrames } from '../logic/algorithms';
import type { AlgorithmQuery, SortId } from '../logic/algorithms';

const random = (n: number, most = 99) => { const xs = new Set<number>(); while (xs.size < n) xs.add(1 + Math.floor(Math.random() * most)); return [...xs]; };

export function AlgorithmScene({ problem: p }: { problem: AlgorithmQuery }) {
  const key = `${p.kind}${p.way}${p.list?.join()}${p.kind === 'search' ? p.find : ''}`;
  return <Player key={key} p={p} />;
}

function Player({ p }: { p: AlgorithmQuery }) {
  const ask = useAsk();
  const search = p.kind === 'search';
  const fresh = () => {
    if (!search) return p.list ?? random(10);
    const list = p.list ?? [...new Set([...random(14), ...(p.find ? [p.find] : [])])];
    return p.way === 'binary' ? [...list].sort((a, b) => a - b) : list;
  };
  const [list, setList] = useState(fresh);
  const [target, setTarget] = useState(() => (search ? (p.find ?? list[Math.floor(Math.random() * list.length)]) : 0));
  const frames = useMemo(() => (search ? searchFrames(p.way as 'linear', list, target) : sortFrames(p.way as SortId, list)), [list, target]);
  const [i, setI] = useState(0);
  const [going, setGoing] = useState(true);
  const [speed, setSpeed] = useState(2);
  const last = frames.length - 1;
  useEffect(() => {
    if (!going || i >= last) return;
    const t = setTimeout(() => setI(i + 1), (search ? 1400 : 700) / speed);
    return () => clearTimeout(t);
  }, [going, i, last, speed]);
  const toggle = () => (i >= last ? (setI(0), setGoing(true)) : setGoing(!going));
  useToggleKey(toggle, going && i < last);
  const f = frames[i];
  const most = Math.max(...list);
  // Each item keeps its own bar, so you can see it travel. Equal ones are told apart by turn
  const keys = (xs: number[]) => { const seen: Record<number, number> = {}; return xs.map((v) => `${v}-${(seen[v] = (seen[v] ?? 0) + 1)}`); };
  const shown = keys(f.list);
  const looks = frames.slice(0, i + 1).filter((x) => !x.moved && x.at.length).length;
  const moves = frames.slice(0, i + 1).filter((x) => x.moved).length;
  const info = search ? null : SORTS[p.way as SortId];
  return (
    <AnswerLayout>
      <div className="text-center">
        <h2 className="text-3xl font-semibold tracking-tight">{info?.name ?? (p.way === 'binary' ? 'Binary search' : 'Linear search')}</h2>
        <p className="mx-auto mt-2 max-w-xl text-balance text-muted">{info?.how ?? (p.way === 'binary' ? 'The list has to be in order. Look in the middle, and throw away the half it can’t be in.' : 'Look at each item in turn until you find it. The list can be in any order.')}</p>
      </div>
      <Panel>
        <div className={cx('flex items-end justify-center gap-1 sm:gap-1.5', search ? 'h-20' : 'h-56')}>
          {f.list.map((v, k) => {
            const on = f.at.includes(k);
            const over = f.done.includes(k);
            return (
              <motion.div key={shown[k]} layout transition={{ ...SPRING_SNAPPY }} className={cx('flex min-w-0 max-w-12 flex-1 items-end justify-center rounded-lg text-xs font-semibold tabular-nums transition-colors sm:text-sm', on ? (f.moved ? (search ? 'bg-good text-bg' : 'bg-accent text-accent-fg') : 'bg-warn/80 text-bg') : search ? (over ? 'bg-surface-2 opacity-35' : 'bg-accent-soft') : over ? 'bg-good/60' : 'bg-accent-soft')} style={{ height: search ? 48 : `${16 + (v / most) * 84}%` }}>
                <span className={search ? 'self-center' : 'pb-1.5'}>{v}</span>
              </motion.div>
            );
          })}
        </div>
        <p aria-live="off" className="mt-4 min-h-12 text-center text-balance">{f.say}</p>
        <Slider label="Step" value={i} min={0} max={last} onChange={(n) => (setGoing(false), setI(n))} show={`${i} of ${last}`} />
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button size="sm" aria-label="Back a step" onClick={() => (setGoing(false), setI(Math.max(0, i - 1)))}>‹</Button>
          <Button size="sm" variant="primary" onClick={toggle} className="w-24">{i >= last ? 'Again' : going ? 'Pause' : 'Play'}</Button>
          <Button size="sm" aria-label="On a step" onClick={() => (setGoing(false), setI(Math.min(last, i + 1)))}>›</Button>
          <Button size="sm" onClick={() => setSpeed(speed >= 8 ? 1 : speed * 2)}>{speed}×</Button>
          <Button size="sm" onClick={() => { const l = search && p.way === 'binary' ? random(15).sort((a, b) => a - b) : random(search ? 15 : 10); setList(l); setTarget(l[Math.floor(Math.random() * l.length)]); setI(0); setGoing(true); }}>New list</Button>
        </div>
        <p className="mt-3 text-center text-sm text-muted tabular-nums">{search ? `Looks: ${f.at.length || i ? Math.min(i, frames.filter((x) => x.at.length).length) : 0}` : p.way === 'merge' ? `Joins: ${moves}` : `Comparisons: ${looks} · Moves: ${moves}`}</p>
      </Panel>
      {info ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <Panel title="In pseudocode"><pre className="overflow-x-auto text-[13px] leading-relaxed">{info.code}</pre></Panel>
          <Panel title="How long it takes">
            <dl className="space-y-2"><div className="flex justify-between"><dt className="text-muted">At best</dt><dd className="font-semibold">{info.best}</dd></div><div className="flex justify-between"><dt className="text-muted">At worst</dt><dd className="font-semibold">{info.worst}</dd></div></dl>
            <p className="mt-3 text-sm text-muted">{info.worst === 'O(n log n)' ? 'For a million items, that’s about 20 million steps. A bubble sort could take a million million.' : p.way === 'quick' ? 'The worst case is rare: it needs unlucky pivots every time.' : 'Twice as many items can take four times as long.'}</p>
          </Panel>
        </div>
      ) : (
        <p className="text-center text-sm text-muted">{p.way === 'binary' ? 'Out of a million items, it needs 20 looks at most.' : 'Out of a million items, it might need a million looks.'}</p>
      )}
      <div className="trickle flex flex-wrap justify-center gap-2">
        {(Object.keys(SORTS) as SortId[]).map((k) => <Chip key={k} active={p.way === k} onClick={() => ask(`${k} sort`)}>{SORTS[k].name}</Chip>)}
        <Chip active={p.way === 'linear'} onClick={() => ask('visualize linear search')}>Linear search</Chip>
        <Chip active={p.way === 'binary'} onClick={() => ask('visualize binary search')}>Binary search</Chip>
      </div>
    </AnswerLayout>
  );
}
