import { useRef } from 'react';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { SIZE, biggest, drop, slide, start, stuck } from '../logic/tiles';
import type { Board, Way } from '../logic/tiles';
import { ARROWS, useGameKeys } from './useGameKeys';

interface Saved { board: Board; was: Board | null; best: number; /** Carrying on past 2048. */ on: boolean }
const COLORS: Record<number, string> = { 2: '#e8e6f8', 4: '#d3cff5', 8: '#b3abf0', 16: '#9086e8', 32: '#6f62dd', 64: '#5445c7', 128: '#2f7fd1', 256: '#1f66b5', 512: '#0f766e', 1024: '#15803d', 2048: '#b45309' };

export function Tiles() {
  const [s, set] = useStoredState<Saved>('game-2048', { board: start(), was: null, best: 0, on: false });
  const from = useRef<[number, number] | null>(null);
  const { board } = s;
  const won = biggest(board) >= 2048 && !s.on;
  const over = stuck(board);
  const move = (way: Way) => {
    if (won || over) return;
    const next = slide({ ...board, tiles: board.tiles.map((t) => ({ id: t.id, value: t.value, at: t.at })) }, way);
    if (next.score === board.score && next.tiles.length === board.tiles.length && next.tiles.every((t) => board.tiles.some((k) => k.id === t.id && k.at === t.at))) return;
    const done = drop(next);
    set({ ...s, board: done, was: board, best: Math.max(s.best, done.score) });
  };
  useGameKeys((key) => {
    const way = ARROWS[key as keyof typeof ARROWS] ?? ({ a: 'left', d: 'right', w: 'up', s: 'down' } as Record<string, Way>)[key.toLowerCase()];
    if (way) move(way);
    return !!way;
  });
  const fresh = () => set({ ...s, board: start(), was: null, on: false });
  const gap = 2.4;
  const size = (100 - gap * (SIZE + 1)) / SIZE;
  const place = (i: number) => gap + i * (size + gap);
  return (
    <Panel title="2048" actions={<span className="text-sm text-muted tabular-nums">Best {s.best.toLocaleString()}</span>}>
      <div className="mx-auto max-w-sm">
        <div className="mb-3 flex items-center justify-between">
          <p className="tabular-nums"><span className="text-sm text-muted">Score </span><span className="text-xl font-semibold">{board.score.toLocaleString()}</span></p>
          <div className="flex gap-2">
            <Button size="sm" disabled={!s.was} onClick={() => s.was && set({ ...s, board: s.was, was: null })}>Undo</Button>
            <Button size="sm" onClick={fresh}>New game</Button>
          </div>
        </div>
        <div
          data-game
          role="group"
          aria-label={`Board: ${Array.from({ length: SIZE }, (_, y) => Array.from({ length: SIZE }, (_, x) => board.tiles.find((t) => t.at === y * SIZE + x)?.value ?? 'empty').join(' ')).join('; ')}`}
          onPointerDown={(e) => (from.current = [e.clientX, e.clientY])}
          onPointerUp={(e) => {
            if (!from.current) return;
            const [dx, dy] = [e.clientX - from.current[0], e.clientY - from.current[1]];
            from.current = null;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
            move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
          }}
          onPointerCancel={() => (from.current = null)}
          className="relative aspect-square w-full touch-none rounded-2xl bg-surface-2 select-none"
        >
          {Array.from({ length: SIZE * SIZE }, (_, i) => <div key={`c${i}`} className="absolute rounded-xl bg-line/60" style={{ left: `${place(i % SIZE)}%`, top: `${place(Math.floor(i / SIZE))}%`, width: `${size}%`, height: `${size}%` }} />)}
          {[...board.tiles].sort((a, b) => a.id - b.id).map((t) => (
            <div
              key={t.id}
              className={cx('absolute flex items-center justify-center rounded-xl font-bold tabular-nums transition-[left,top] duration-100 ease-out motion-reduce:transition-none', (t.fresh || t.joined) && 'tile-pop', t.value < 1000 ? 'text-3xl' : t.value < 10000 ? 'text-2xl' : 'text-lg')}
              style={{ left: `${place(t.at % SIZE)}%`, top: `${place(Math.floor(t.at / SIZE))}%`, width: `${size}%`, height: `${size}%`, background: COLORS[t.value] ?? '#9f1239', color: t.value <= 8 ? '#1e1b3a' : '#fff' }}
            >
              {t.value}
            </div>
          ))}
          {(won || over) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-2xl bg-surface/85 backdrop-blur-sm">
              <p role="status" className="text-2xl font-semibold">{won ? 'You made 2048!' : 'No moves left'}</p>
              <div className="flex gap-2">
                {won && <Button variant="primary" onClick={() => set({ ...s, on: true })}>Keep going</Button>}
                <Button variant={won ? 'secondary' : 'primary'} onClick={fresh}>New game</Button>
              </div>
            </div>
          )}
        </div>
        <p className="mt-3 text-center text-sm text-muted"><span className="pointer-coarse:hidden">Use the arrow keys. (Press Enter first if you're still in the search box.)</span><span className="hidden pointer-coarse:inline">Swipe to slide the tiles.</span> Two the same join into one.</p>
      </div>
    </Panel>
  );
}
