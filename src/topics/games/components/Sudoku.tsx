import { useMemo, useState } from 'react';
import { LOCALE } from '@/core/region';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { dayNumber, seeded } from '../logic/numbers';
import { PEERS, clashes, makeSudoku } from '../logic/sudoku';
import type { Level } from '../logic/sudoku';
import { ARROWS, clock, useGameKeys, useSeconds } from './useGameKeys';

interface Going { /** What the puzzle is made from: the day, or a random number. */ seed: number; daily: boolean; level: Level; grid: number[]; notes: Record<number, number[]>; secs: number }
const begin = (level: Level, daily: boolean): Going => ({ seed: daily ? dayNumber(new Date()) : Math.floor(Math.random() * 1e9) + 1000, daily, level, grid: [], notes: {}, secs: 0 });

export function SudokuGame() {
  const today = dayNumber(new Date());
  const [saved, setS] = useStoredState<Going>('sudoku', begin('medium', true));
  // Yesterday's daily one makes way for today's
  const s = saved.daily && saved.seed !== today ? { ...begin('medium', true), seed: today } : saved;
  const { puzzle, answer } = useMemo(() => makeSudoku(s.level, seeded(s.seed)), [s.seed, s.level]);
  const grid = s.grid.length ? s.grid : puzzle;
  const [at, setAt] = useState(40);
  const [notes, setNotes] = useState(false);
  const [wrong, setWrong] = useState<number[]>([]);
  const [past, setPast] = useState<Going[]>([]);
  const bad = clashes(grid);
  const done = grid.every((v, i) => v === answer[i]);
  useSeconds(!done, () => setS((k) => ({ ...(k.seed === s.seed ? k : s), secs: s.secs + 1 })));

  const put = (v: number) => {
    if (done || puzzle[at]) return;
    setPast([...past.slice(-60), s]);
    setWrong(wrong.filter((k) => k !== at));
    const mine = s.notes[at] ?? [];
    if (notes && v && !grid[at]) return setS({ ...s, notes: { ...s.notes, [at]: mine.includes(v) ? mine.filter((k) => k !== v) : [...mine, v] } });
    const next = grid.map((k, i) => (i === at ? (k === v ? 0 : v) : k));
    // A number put down rules itself out of the notes around it
    const kept = Object.fromEntries(Object.entries(s.notes).map(([k, ns]) => [k, PEERS[at].includes(Number(k)) ? ns.filter((n) => n !== v) : ns]));
    setS({ ...s, grid: next, notes: { ...kept, [at]: v ? [] : mine } });
  };
  const undo = () => past.length && (setS({ ...past[past.length - 1], secs: s.secs }), setPast(past.slice(0, -1)));
  const go = (next: Going) => (setS(next), setPast([]), setWrong([]));
  useGameKeys((key) => {
    const way = ARROWS[key as keyof typeof ARROWS];
    if (way) return setAt((i) => ({ left: i % 9 ? i - 1 : i, right: i % 9 < 8 ? i + 1 : i, up: i > 8 ? i - 9 : i, down: i < 72 ? i + 9 : i })[way]), true;
    if (/^[1-9]$/.test(key)) return put(Number(key)), true;
    if (key === 'Backspace' || key === 'Delete' || key === '0') return put(0), true;
    if (key === 'n') return setNotes((n) => !n), true;
    return false;
  });
  const left = (v: number) => 9 - grid.filter((k) => k === v).length;
  const isPeer = new Set(PEERS[at]);
  return (
    <Panel title={s.daily ? `Daily sudoku · ${new Date().toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })}` : 'Sudoku'} actions={<span className="text-sm text-muted tabular-nums">{clock(s.secs)}</span>}>
      <div className="mx-auto max-w-md">
        <div className="mb-4 flex justify-center">
          <Segmented<Level | 'daily'> size="sm" label="Puzzle" value={s.daily ? 'daily' : s.level} onChange={(k) => go(k === 'daily' ? begin('medium', true) : begin(k, false))} options={[{ value: 'daily', label: 'Daily' }, { value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }]} />
        </div>
        <div data-game role="grid" aria-label="Sudoku" className="grid aspect-square grid-cols-9 overflow-hidden rounded-xl border-2 border-muted/70 select-none">
          {grid.map((v, i) => {
            const [x, y] = [i % 9, Math.floor(i / 9)];
            const alike = v > 0 && v === grid[at];
            return (
              <button
                key={i}
                type="button"
                role="gridcell"
                aria-selected={i === at}
                tabIndex={-1}
                aria-label={`Row ${y + 1}, column ${x + 1}: ${v || (s.notes[i]?.length ? `notes ${s.notes[i].join(' ')}` : 'empty')}`}
                onPointerDown={() => setAt(i)}
                onClick={() => setAt(i)}
                className={cx(
                  'relative flex items-center justify-center border-line text-lg tabular-nums outline-none transition-colors duration-150 sm:text-2xl',
                  x < 8 && (x % 3 === 2 ? 'border-r-2 border-r-muted/70' : 'border-r'),
                  y < 8 && (y % 3 === 2 ? 'border-b-2 border-b-muted/70' : 'border-b'),
                  i === at ? 'bg-accent/35' : alike ? 'bg-accent/20' : isPeer.has(i) ? 'bg-surface-2' : 'bg-surface',
                  puzzle[i] ? 'font-semibold' : 'text-accent',
                  (wrong.includes(i) || (bad.has(i) && !puzzle[i])) && 'text-bad!',
                )}
              >
                {v ? <span key={v} className={cx(!puzzle[i] && 'pop', done && 'hop')} style={done ? { animationDelay: `${(x + y) * 45}ms` } : undefined}>{v}</span> : (s.notes[i]?.length ? <span className="grid size-full grid-cols-3 p-0.5 text-[9px] leading-none text-muted sm:text-[11px]">{Array.from({ length: 9 }, (_, k) => <span key={k} className="flex items-center justify-center">{s.notes[i].includes(k + 1) ? k + 1 : ''}</span>)}</span> : '')}
              </button>
            );
          })}
        </div>
        {done ? (
          <div className="mt-5 text-center">
            <p role="status" className="font-semibold">Solved in {clock(s.secs)}!</p>
            <Button variant="primary" className="mt-3" onClick={() => go(begin(s.daily ? 'medium' : s.level, false))}>Another one</Button>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-9 gap-1" role="group" aria-label="Numbers">
              {Array.from({ length: 9 }, (_, k) => k + 1).map((v) => (
                <button key={v} type="button" onClick={() => put(v)} disabled={!left(v)} aria-label={`${v}, ${left(v)} left`} className="flex h-12 touch-manipulation items-center justify-center rounded-lg border border-line bg-surface text-xl font-semibold tabular-nums hover:border-accent/50 disabled:opacity-25">{v}</button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Button size="sm" variant={notes ? 'soft' : 'secondary'} aria-pressed={notes} onClick={() => setNotes(!notes)}>Notes {notes ? 'on' : 'off'}</Button>
              <Button size="sm" onClick={() => put(0)}>Clear</Button>
              <Button size="sm" disabled={!past.length} onClick={undo}>Undo</Button>
              <Button size="sm" onClick={() => setWrong(grid.flatMap((v, i) => (v && v !== answer[i] ? [i] : [])))}>Check</Button>
              <Button size="sm" onClick={() => { if (!puzzle[at]) { setPast([...past, s]); setS({ ...s, grid: grid.map((k, i) => (i === at ? answer[at] : k)), notes: { ...s.notes, [at]: [] } }); } }}>Show this one</Button>
            </div>
          </>
        )}
      </div>
    </Panel>
  );
}
