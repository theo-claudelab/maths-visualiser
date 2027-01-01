import { useRef, useState } from 'react';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { count, flag, lost, newField, openAt, won } from '../logic/mines';
import type { Field, Level } from '../logic/mines';
import { clock, useSeconds } from './useGameKeys';

const INK = ['', '#3b82f6', '#16a34a', '#ef4444', '#8b5cf6', '#d97706', '#0d9488', 'var(--fg)', 'var(--muted)'];
export function Mines() {
  const [level, setLevel] = useStoredState<Level>('mines-level', 'easy');
  const [f, setF] = useState<Field>(() => newField(level));
  const [secs, setSecs] = useState(0);
  const [flagging, setFlagging] = useState(false);
  const [best, setBest] = useStoredState<Partial<Record<Level, number>>>('mines-best', {});
  const hold = useRef<{ timer: number; done: boolean } | null>(null);
  const over = lost(f) || won(f);
  useSeconds(f.at.length > 0 && !over, () => setSecs((s) => s + 1));
  const again = (l: Level = level) => (setLevel(l), setF(newField(l)), setSecs(0));
  // Squares open outwards from the one that was pressed
  const from = useRef(0);
  const away = (i: number) => Math.hypot((i % f.w) - (from.current % f.w), Math.floor(i / f.w) - Math.floor(from.current / f.w));
  const act = (i: number, mark: boolean) => {
    from.current = i;
    const next = mark && !f.open.includes(i) ? flag(f, i) : openAt(f, i);
    setF(next);
    if (won(next) && !won(f)) setBest((b) => ({ ...b, [level]: Math.min(b[level] ?? Infinity, Math.max(1, secs)) }));
  };
  return (
    <Panel title="Minesweeper" actions={best[level] !== undefined && <span className="text-sm text-muted tabular-nums">Best {clock(best[level])}</span>}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented<Level> size="sm" label="Level" value={level} onChange={again} options={[{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }]} />
        <p className="flex gap-4 text-sm tabular-nums"><span aria-label={`${f.mines - f.flags.length} mines left`}>⚑ {f.mines - f.flags.length}</span><span aria-label={`Time ${clock(secs)}`}>{clock(secs)}</span></p>
      </div>
      <div data-game role="group" aria-label="Minefield" onContextMenu={(e) => e.preventDefault()} className={cx('mx-auto grid gap-[3px] select-none [-webkit-touch-callout:none]', lost(f) && 'shake')} style={{ gridTemplateColumns: `repeat(${f.w}, minmax(0, 1fr))`, maxWidth: f.w * 38 }}>
        {Array.from({ length: f.w * f.h }, (_, i) => {
          const [isOpen, isFlag, isMine] = [f.open.includes(i), f.flags.includes(i), f.at.includes(i)];
          const n = isOpen && !isMine ? count(f, i) : 0;
          const show = isOpen || (lost(f) && isMine);
          return (
            <button
              key={i}
              type="button"
              aria-label={`Row ${Math.floor(i / f.w) + 1}, column ${(i % f.w) + 1}: ${isFlag ? 'flag' : !show ? 'closed' : isMine ? 'mine' : n || 'clear'}`}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse') return;
                const h = { timer: 0, done: false };
                h.timer = window.setTimeout(() => ((h.done = true), act(i, true), navigator.vibrate?.(15)), 380);
                hold.current = h;
              }}
              onPointerUp={() => clearTimeout(hold.current?.timer)}
              onPointerCancel={() => clearTimeout(hold.current?.timer)}
              onContextMenu={(e) => { e.preventDefault(); if (matchMedia('(pointer: fine)').matches) act(i, true); }}
              onClick={() => { const held = hold.current?.done; hold.current = null; if (!held) act(i, flagging); }}
              onKeyDown={(e) => {
                const grid = e.currentTarget.parentElement!;
                const to = { ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - f.w, ArrowDown: i + f.w }[e.key];
                if (to !== undefined) e.preventDefault(), e.stopPropagation(), (grid.children[to] as HTMLElement | undefined)?.focus();
                if (e.key === 'f') e.preventDefault(), e.stopPropagation(), act(i, true);
              }}
              className={cx('flex aspect-square items-center justify-center rounded-md text-sm font-bold tabular-nums sm:text-base', show ? (isMine ? (isOpen ? 'bg-bad text-white' : 'bg-surface-2') : 'bg-surface-2/60') : 'bg-accent-soft shadow-[inset_0_0_0_1px_var(--line)] hover:brightness-110')}
              style={{ color: n ? INK[n] : undefined, transition: 'background-color 0.25s, scale 0.3s', transitionDelay: show ? `${away(i) * 30}ms, 0s` : undefined }}
            >
              {isFlag ? (lost(f) && !isMine ? '✗' : <span className="pop text-accent">⚑</span>) : show && isMine ? <span className="pop" style={{ animationDelay: `${away(i) * 55}ms` }}>✹</span> : n ? <span className="pop" style={{ animationDelay: `${away(i) * 30}ms` }}>{n}</span> : ''}
            </button>
          );
        })}
      </div>
      <p role="status" className={cx('mt-4 text-center text-sm', over ? 'font-semibold' : 'text-muted')}>
        {won(f) ? `Cleared in ${clock(secs)}!` : lost(f) ? 'That was a mine.' : <><span className="pointer-coarse:hidden">Right-click to put a flag down.</span><span className="hidden pointer-coarse:inline">Hold a square to put a flag down.</span> A number says how many mines touch it.</>}
      </p>
      <div className="mt-4 flex justify-center gap-2">
        {!over && <Button className="hidden pointer-coarse:inline-flex" variant={flagging ? 'soft' : 'secondary'} aria-pressed={flagging} onClick={() => setFlagging(!flagging)}>{flagging ? 'Tapping puts flags' : 'Tapping opens'}</Button>}
        <Button variant={over ? 'primary' : 'secondary'} onClick={() => again()}>New game</Button>
      </div>
    </Panel>
  );
}
