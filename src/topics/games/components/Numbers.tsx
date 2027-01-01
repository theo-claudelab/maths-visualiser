import { LOCALE } from '@/core/region';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFlash } from '@/core/ui/fields';
import { Rolling } from '@/core/ui/Rolling';
import { sparkle } from '@/core/ui/sparkle';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { daily, dayNumber, puzzle, solve, work } from '../logic/numbers';
import type { Line, Op, Tile } from '../logic/numbers';

const OPS: Op[] = ['+', '−', '×', '÷'];
interface Saved { day: number; lines: Line[]; gaveUp: boolean }
interface Streak { last: number; run: number; best: number }

export function Numbers() {
  const today = dayNumber(new Date());
  // After today's, as many more as you like
  const [extra, setExtra] = useState<ReturnType<typeof puzzle> | null>(null);
  const [saved, setSaved] = useStoredState<Saved>('numbers-today', { day: today, lines: [], gaveUp: false });
  const [streak, setStreak] = useStoredState<Streak>('numbers-streak', { last: 0, run: 0, best: 0 });
  const [spare, setSpare] = useState<Omit<Saved, 'day'>>({ lines: [], gaveUp: false });
  const game = useMemo(() => extra ?? daily(new Date()), [extra, today]);
  const best = useMemo(() => solve(game.numbers, game.target)!, [game]);
  const { lines, gaveUp } = extra ? spare : saved.day === today ? saved : { lines: [], gaveUp: false };
  const save = (next: Omit<Saved, 'day'>) => (extra ? setSpare(next) : setSaved({ day: today, ...next }));

  // The numbers left after each sum so far
  const tiles = useMemo(() => {
    let have: Tile[] = game.numbers.map((value, id) => ({ id, value }));
    lines.forEach((l, i) => {
      const a = have.find((t) => t.value === l.a)!;
      const b = have.find((t) => t.value === l.b && t !== a)!;
      have = [...have.filter((t) => t !== a && t !== b), { id: 10 + i, value: l.is }];
    });
    return have;
  }, [game, lines]);
  const [first, setFirst] = useState<number | null>(null);
  const [op, setOp] = useState<Op | null>(null);
  const [oops, setOops] = useState('');
  const [copied, flash] = useFlash();
  const solved = tiles.some((t) => t.value === game.target);
  const over = solved || gaveUp;
  const goal = useRef<HTMLParagraphElement>(null);
  const was = useRef(solved);
  useEffect(() => {
    if (solved && !was.current) sparkle(goal.current, 24);
    was.current = solved;
  }, [solved]);
  const clear = () => (setFirst(null), setOp(null), setOops(''));

  const tap = (t: Tile) => {
    setOops('');
    const a = tiles.find((x) => x.id === first);
    if (!a || !op) return setFirst(first === t.id ? null : t.id);
    if (a === t) return clear();
    const is = work(a.value, op, t.value);
    if (is === null) return setOops(op === '÷' ? `${a.value} ÷ ${t.value} isn't a whole number.` : "That doesn't leave anything above 0.");
    const next = [...lines, { a: a.value, op, b: t.value, is }];
    save({ lines: next, gaveUp });
    setFirst(is === game.target ? null : 10 + lines.length);
    setOp(null);
    if (is === game.target && !extra && streak.last !== today) {
      const run = streak.last === today - 1 ? streak.run + 1 : 1;
      setStreak({ last: today, run, best: Math.max(run, streak.best) });
    }
  };
  const share = async () => {
    const text = `Asyou daily numbers ${today}: got ${game.target} in ${lines.length} steps${lines.length === best.length ? ' (the fewest possible)' : ''}\nhttps://asyou.vercel.app/?q=daily+number+puzzle`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return void navigator.share({ text }).catch(() => {});
    await navigator.clipboard?.writeText(text).then(flash, () => {});
  };
  const run = streak.last >= today - 1 ? streak.run : 0;

  return (
    <Panel title={extra ? 'Extra puzzle' : `Daily numbers · ${new Date().toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })}`} actions={run > 0 && <span className="text-xs text-muted">{run} day{run === 1 ? '' : 's'} in a row</span>}>
      <p className="text-center text-sm text-muted">Make</p>
      <p ref={goal} className={cx('text-center text-6xl font-semibold tabular-nums transition-colors duration-500', solved && 'text-good')}><Rolling>{game.target}</Rolling></p>
      <div className="mx-auto mt-6 flex min-h-14 max-w-52 flex-wrap justify-center gap-2 sm:max-w-md" role="group" aria-label="Numbers">
        {tiles.map((t) => (
          <button key={t.id} type="button" disabled={over} aria-pressed={first === t.id} onClick={() => tap(t)} className={cx('h-14 min-w-14 rounded-2xl border px-3 text-xl font-semibold tabular-nums tile-pop', solved && t.value === game.target && 'hop', first === t.id ? 'border-accent bg-accent text-accent-fg' : solved && t.value === game.target ? 'border-good bg-good-soft text-good' : 'border-line bg-surface-2/60')}>
            {t.value}
          </button>
        ))}
      </div>
      {!over && (
        <>
          <div className="mt-4 flex justify-center gap-2" role="group" aria-label="What to do with them">
            {OPS.map((o) => (
              <button key={o} type="button" disabled={first === null} aria-pressed={op === o} onClick={() => (setOops(''), setOp(op === o ? null : o))} className={cx('h-12 w-12 rounded-full border text-xl disabled:opacity-40', op === o ? 'border-accent bg-accent text-accent-fg' : 'border-line bg-surface')}>
                {o}
              </button>
            ))}
          </div>
          <p key={oops} role="status" className={cx('mt-3 text-center text-sm', oops ? 'shake text-warn' : 'text-muted')}>{oops || (first === null ? 'Pick a number, then what to do with it. Use each number once; you don’t need them all.' : op ? 'Now the second number.' : 'Plus, minus, times or divide?')}</p>
        </>
      )}
      {lines.length > 0 && (
        <ol className="mx-auto mt-5 max-w-60 space-y-1 text-center tabular-nums">
          {lines.map((l, i) => <li key={i} className="pop text-muted">{l.a} {l.op} {l.b} = <b className="text-fg">{l.is}</b></li>)}
        </ol>
      )}
      {over && (
        <div className="mt-5 text-center">
          <p role="status" className="font-semibold">{solved ? (lines.length === best.length ? `Done in ${lines.length} steps, the fewest possible.` : `Done in ${lines.length} steps. It can be done in ${best.length}.`) : 'Here’s one way:'}</p>
          {!(solved && lines.length === best.length) && <p className="mt-2 text-sm text-muted tabular-nums">{best.map((l) => `${l.a} ${l.op} ${l.b} = ${l.is}`).join(', then ')}</p>}
        </div>
      )}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {!over && lines.length > 0 && <Button onClick={() => (clear(), save({ lines: lines.slice(0, -1), gaveUp }))}>Undo</Button>}
        {!over && lines.length > 1 && <Button onClick={() => (clear(), save({ lines: [], gaveUp }))}>Start again</Button>}
        {!over && <Button variant="ghost" onClick={() => (clear(), save({ lines, gaveUp: true }))}>Show me</Button>}
        {solved && !extra && <Button onClick={() => void share()}>{copied ? 'Copied' : 'Share'}</Button>}
        {over && <Button variant="primary" onClick={() => (clear(), setSpare({ lines: [], gaveUp: false }), setExtra(puzzle(Math.random)))}>Another one</Button>}
      </div>
    </Panel>
  );
}
