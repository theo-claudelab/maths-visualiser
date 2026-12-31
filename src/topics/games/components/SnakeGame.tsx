import { useEffect, useRef, useState } from 'react';
import { useToggleKey } from '@/core/ask';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel } from '@/core/ui/primitives';
import { SIZE, canTurn, newSnake, speed, step } from '../logic/snake';
import type { Way } from '../logic/snake';

const KEYS: Record<string, Way> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const xy = (i: number) => [(i % SIZE) + 0.5, Math.floor(i / SIZE) + 0.5];

export function SnakeGame() {
  const [snake, setSnake] = useState(() => newSnake());
  const [going, setGoing] = useState(false);
  const [best, setBest] = useStoredState('snake-best', 0);
  // Turns waiting their go, so two quick ones both count
  const turns = useRef<Way[]>([]);
  const score = snake.body.length - 3;
  const playing = going && !snake.over;

  const toggle = () => {
    if (snake.over) {
      turns.current = [];
      setSnake(newSnake());
      setGoing(true);
    } else setGoing((g) => !g);
  };
  useToggleKey(toggle, playing);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setSnake((s) => step(s, turns.current.shift() ?? s.way)), speed(snake.body.length));
    return () => clearTimeout(t);
  }, [playing, snake]);
  useEffect(() => {
    if (score > best) setBest(score);
  }, [score, best]);
  // Looking away pauses it
  useEffect(() => {
    const away = () => document.hidden && setGoing(false);
    document.addEventListener('visibilitychange', away);
    return () => document.removeEventListener('visibilitychange', away);
  }, []);

  const turn = (way: Way) => {
    const from = turns.current.at(-1) ?? snake.way;
    if (canTurn(from, way) && turns.current.length < 3) turns.current.push(way);
  };
  const turnRef = useRef(turn);
  turnRef.current = turn;
  useEffect(() => {
    if (!playing) return;
    // Before anything else sees them: these arrows are for the snake, not for scrolling
    const onKey = (e: KeyboardEvent) => {
      const way = KEYS[e.key];
      if (!way || (e.target instanceof Element && e.target.closest('input, textarea, select'))) return;
      e.preventDefault();
      e.stopPropagation();
      turnRef.current(way);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [playing]);

  const from = useRef<{ x: number; y: number } | null>(null);
  const [hx, hy] = xy(snake.body[0]);
  return (
    <Panel>
      <div className="mx-auto max-w-md">
        <div className="mb-3 flex items-baseline justify-between text-sm tabular-nums">
          <span>Score <b className="text-lg">{score}</b></span>
          <span className="text-muted">Best {best}</span>
        </div>
        <div
          className="relative touch-none select-none"
          onPointerDown={(e) => (from.current = { x: e.clientX, y: e.clientY })}
          onPointerMove={(e) => {
            const f = from.current;
            if (!f || !playing) return;
            const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
            turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
            from.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={() => (from.current = null)}
        >
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="block w-full rounded-2xl border border-line bg-surface-2/60" role="img" aria-label="The snake's board">
            <polyline points={snake.body.map((i) => xy(i).join()).join(' ')} fill="none" stroke="var(--s2)" strokeWidth={0.78} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={hx} cy={hy} r={0.46} fill={snake.over ? 'var(--bad)' : 'var(--good)'} />
            {snake.food >= 0 && <circle cx={xy(snake.food)[0]} cy={xy(snake.food)[1]} r={0.36} fill="var(--s4)" />}
          </svg>
          {!playing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-bg/70 text-center">
              {snake.over && <p role="status" className="text-xl font-semibold">{score && score >= best ? `New best: ${score}` : `You got ${score}`}</p>}
              <Button variant="primary" onClick={toggle}>{snake.over ? 'Play again' : score ? 'Carry on' : 'Play'}</Button>
              <p className="px-6 text-sm text-muted">
                <span className="pointer-coarse:hidden">Arrow keys to turn, Space to pause</span>
                <span className="hidden pointer-coarse:inline">Swipe to turn</span>
              </p>
            </div>
          )}
        </div>
        {playing && <div className="mt-3 flex justify-center"><Button size="sm" onClick={toggle}>Pause</Button></div>}
      </div>
    </Panel>
  );
}
