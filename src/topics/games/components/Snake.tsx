import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStoredState } from '@/core/ui/hooks';
import { XIcon } from '@/core/ui/icons';
import { Segmented, cx } from '@/core/ui/primitives';
import { TALL, WIDE, newSnake, step, turn } from '../logic/snake';
import type { Way } from '../logic/snake';
import { COLORS, CRUMBS, FOODS, drawBoard, drawFood, drawSnake, nearFood } from '../logic/snake-draw';
import type { Color, Food } from '../logic/snake-draw';
import { ARROWS, useGameKeys } from './useGameKeys';

const SPEEDS = { slow: 190, normal: 145, fast: 105 };
type Speed = keyof typeof SPEEDS;
type Edges = 'walls' | 'open';
interface Look { color: Color; food: Food; speed: Speed; edges: Edges }
type Phase = 'ready' | 'playing' | 'paused' | 'over';
const LETTERS: Record<string, Way> = { a: 'left', d: 'right', w: 'up', s: 'down' };
const SWIPE = 22;

/** A small snake with the look of Snake Plus. Every choice is there from the start. */
export function SnakeGame() {
  const [look, setLook] = useStoredState<Look>('snake-look', { color: 'blue', food: 'apple', speed: 'normal', edges: 'walls' });
  const [bests, setBests] = useStoredState<Record<string, number>>('snake-best', {});
  const [phase, setPhase] = useState<Phase>('ready');
  const [score, setScore] = useState(0);
  const [record, setRecord] = useState(false);
  // On a touch screen it takes over the whole screen while you play
  const [touch] = useState(() => matchMedia('(pointer: coarse)').matches);
  const [size] = useState(() => (touch && innerWidth < 600 && innerWidth < innerHeight ? TALL : WIDE));
  const [full, setFull] = useState(false);
  const key = `${look.speed}-${look.edges}${size === TALL ? '-tall' : ''}`;
  const best = bests[key] ?? 0;
  const canvas = useRef<HTMLCanvasElement>(null);
  // What changes every frame stays out of React
  const game = useRef({ s: newSnake(look.edges === 'open', size), was: 'right' as Way, since: 0, crumbs: [] as { x: number; y: number; vx: number; vy: number; age: number }[], mouth: 0, over: 0, born: 0 });
  const now = useRef({ look, phase, best, key });
  now.current = { look, phase, best, key };

  const reset = (edges = look.edges) => {
    game.current = { s: newSnake(edges === 'open', size), was: 'right', since: 0, crumbs: [], mouth: 0, over: 0, born: performance.now() };
    setScore(0);
    setRecord(false);
  };
  const play = () => {
    setPhase('playing');
    if (!touch) return;
    setFull(true);
    // Puts the phone's keyboard away
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };
  const start = () => {
    if (phase === 'over') reset();
    play();
  };
  const steer = (way: Way) => {
    // A moment to see what happened, so a last-second turn doesn't start another game
    if (phase === 'over') {
      if (performance.now() - game.current.over < 600) return;
      reset();
    }
    // It sets off on the first turn
    if (phase !== 'playing') play();
    turn(game.current.s, way);
  };
  const change = (next: Partial<Look>) => {
    setLook({ ...look, ...next });
    // After a click, the arrows go back to steering (someone choosing with the keyboard keeps their place)
    const on = document.activeElement;
    if (on instanceof HTMLElement && !on.matches(':focus-visible')) on.blur();
    // A different speed or different edges is a different game, with its own best
    if (next.speed || next.edges) reset(next.edges ?? look.edges), setPhase('ready');
  };
  useGameKeys((k) => {
    const way = ARROWS[k as keyof typeof ARROWS] ?? LETTERS[k.toLowerCase()];
    if (way) return steer(way), true;
    if (k === ' ' || k === 'Enter') {
      if (phase === 'playing') setPhase('paused');
      else if (phase !== 'over' || performance.now() - game.current.over > 600) start();
      return true;
    }
    if ((k === 'Escape' || k.toLowerCase() === 'p') && phase === 'playing') return setPhase('paused'), true;
    return false;
  }, true);

  // Looking away pauses it
  useEffect(() => {
    if (phase !== 'playing') return;
    const away = () => setPhase((p) => (p === 'playing' ? 'paused' : p));
    const hidden = () => document.hidden && away();
    window.addEventListener('blur', away);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('blur', away);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [phase]);

  // Swipe on the board to start, and anywhere once it's going. One long drag can make several turns.
  const steerNow = useRef(steer);
  steerNow.current = steer;
  useEffect(() => {
    let at: { id: number; x: number; y: number; way: Way | null } | null = null;
    const down = (e: TouchEvent) => {
      const el = e.target as Element;
      const t = e.changedTouches[0];
      if (at || el.closest('button, input, a') || (now.current.phase !== 'playing' && !el.closest('[data-game]'))) return;
      at = { id: t.identifier, x: t.clientX, y: t.clientY, way: null };
    };
    const move = (e: TouchEvent) => {
      const t = [...e.changedTouches].find((k) => k.identifier === at?.id);
      if (!at || !t) return;
      e.preventDefault();
      const [dx, dy] = [t.clientX - at.x, t.clientY - at.y];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
      const way: Way = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (way !== at.way) steerNow.current(way);
      at = { ...at, x: t.clientX, y: t.clientY, way };
    };
    const up = (e: TouchEvent) => { if ([...e.changedTouches].some((t) => t.identifier === at?.id)) at = null; };
    document.addEventListener('touchstart', down, { passive: true, capture: true });
    document.addEventListener('touchmove', move, { passive: false, capture: true });
    document.addEventListener('touchend', up);
    document.addEventListener('touchcancel', up);
    return () => {
      document.removeEventListener('touchstart', down, true);
      document.removeEventListener('touchmove', move, true);
      document.removeEventListener('touchend', up);
      document.removeEventListener('touchcancel', up);
    };
  }, []);

  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext('2d')!;
    const board = document.createElement('canvas');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let drawn = '';
    let raf = 0;
    let last = performance.now();
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(100, t - last);
      last = t;
      const q = game.current;
      const { look: l, phase: ph } = now.current;
      const every = SPEEDS[l.speed];
      if (ph === 'playing') {
        q.since += dt;
        while (q.since >= every && !q.s.over) {
          q.since -= every;
          const facing = q.s.dir;
          const got = step(q.s);
          q.was = facing;
          if (got === 'ate') {
            const [h] = q.s.cells;
            if (!still) q.crumbs = Array.from({ length: 10 }, (_, i) => ({ x: h.x + 0.5, y: h.y + 0.5, vx: Math.cos(i * 0.63) * (2 + Math.random() * 3), vy: Math.sin(i * 0.63) * (2 + Math.random() * 3), age: 0 }));
            q.born = t;
            setScore(q.s.score);
          }
          if (q.s.over) {
            q.over = t;
            setPhase('over');
            if (q.s.score > now.current.best) {
              const k = now.current.key;
              setRecord(true);
              setBests((b) => ({ ...b, [k]: q.s.score }));
            }
          }
        }
      }
      const width = el.clientWidth;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const cell = Math.round((width * dpr) / size.cols);
      if (!cell) return;
      const need = `${cell}|${l.edges}`;
      if (drawn !== need) {
        drawn = need;
        for (const c of [el, board]) [c.width, c.height] = [cell * size.cols, cell * size.rows];
        const b = board.getContext('2d')!;
        b.scale(cell, cell);
        drawBoard(b, size, l.edges === 'open');
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(board, 0, 0);
      // A shake when it hits something
      const hit = q.s.over === 'crashed' && !still ? Math.max(0, 1 - (t - q.over) / 260) : 0;
      g.setTransform(cell, 0, 0, cell, Math.sin(t / 14) * hit * cell * 0.12, 0);
      if (q.s.apple) {
        const pop = still ? 1 : Math.min(1, (t - q.born) / 220);
        const size = 0.33 * (pop < 1 ? 1 + Math.sin(pop * Math.PI) * 0.25 - (1 - pop) * 0.6 : 1) * (still ? 1 : 1 + Math.sin(t / 220) * 0.04);
        drawFood(g, l.food, q.s.apple.x + 0.5, q.s.apple.y + 0.54, size);
      }
      q.mouth += ((nearFood(q.s) ? 1 : 0) - q.mouth) * Math.min(1, dt / 60);
      const moving = !q.s.grace && !q.s.over;
      drawSnake(g, q.s, moving && ph !== 'ready' ? Math.min(1, q.since / every) : 1, l.color, { mouth: q.mouth, blink: still ? 0 : Math.max(0, 1 - Math.abs((t % 3600) - 90) / 90), dead: q.s.over === 'crashed', was: moving ? q.was : q.s.dir });
      g.fillStyle = CRUMBS[l.food];
      q.crumbs = q.crumbs.filter((c) => (c.age += dt / 420) < 1);
      for (const c of q.crumbs) {
        c.x += (c.vx * dt) / 1000;
        c.y += (c.vy * dt) / 1000;
        g.globalAlpha = 1 - c.age;
        g.beginPath();
        g.arc(c.x, c.y, 0.09 * (1 - c.age * 0.5), 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // Filling the screen makes a new canvas
  }, [full]);

  const options = (
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
        <div role="radiogroup" aria-label="Snake color" className="flex">
          {(Object.keys(COLORS) as Color[]).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={look.color === c} aria-label={c} title={c} onClick={() => { change({ color: c }); }} className="flex size-9 items-center justify-center rounded-full">
              <span className={cx('size-6 rounded-full', look.color === c && 'ring-2 ring-current ring-offset-2 ring-offset-transparent')} style={{ background: COLORS[c] }} />
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Food" className="flex gap-1">
          {FOODS.map((f) => (
            <button key={f} type="button" role="radio" aria-checked={look.food === f} aria-label={f} title={f} onClick={() => { change({ food: f }); }} className={cx('flex size-9 items-center justify-center rounded-xl', look.food === f ? 'bg-accent-soft' : 'opacity-70 hover:opacity-100')}>
              <FoodIcon food={f} />
            </button>
          ))}
        </div>
        <Segmented<Speed> size="sm" label="Speed" value={look.speed} onChange={(speed) => change({ speed })} options={[{ value: 'slow', label: 'Slow' }, { value: 'normal', label: 'Normal' }, { value: 'fast', label: 'Fast' }]} />
        <Segmented<Edges> size="sm" label="Edges" value={look.edges} onChange={(edges) => change({ edges })} options={[{ value: 'walls', label: 'Walls' }, { value: 'open', label: 'Open edges' }]} />
      </div>
  );
  const board = (
      <div
      className={cx('overflow-hidden bg-[#16201b] text-[#e6efe9]', full ? 'mx-auto' : 'rounded-3xl border border-line shadow-xl shadow-black/20')}
      style={full ? { width: `min(100vw, calc((100dvh - 3rem) * ${size.cols / size.rows}))` } : undefined}
    >
        <div className="flex h-12 items-center gap-5 px-4 text-lg font-bold tabular-nums">
          <span className="flex items-center gap-2" aria-label={`Score ${score}`}><FoodIcon food={look.food} />{score}</span>
          <span className="flex items-center gap-2" aria-label={`Best ${Math.max(best, score)}`}><Trophy />{Math.max(best, score)}</span>
          <span className="ml-auto" />
          {(phase === 'playing' || phase === 'paused') && (
            <button type="button" aria-label={phase === 'playing' ? 'Pause' : 'Carry on'} onClick={(e) => { e.currentTarget.blur(); setPhase(phase === 'playing' ? 'paused' : 'playing'); }} className="flex size-10 items-center justify-center rounded-xl text-[#8aa094] hover:text-white">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>{phase === 'playing' ? <path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z" /> : <path d="M4 2l10 6-10 6z" />}</svg>
            </button>
          )}
          {full && phase !== 'playing' && (
            <button type="button" aria-label="Back to the page" onClick={() => { setFull(false); if (phase === 'over') reset(), setPhase('ready'); }} className="-ml-3 flex size-10 items-center justify-center rounded-xl text-[#8aa094]"><XIcon size={20} /></button>
          )}
        </div>
        <div data-game className="relative touch-none select-none">
          <canvas ref={canvas} role="img" aria-label={`Snake board. Score ${score}.`} className="block w-full" style={{ aspectRatio: `${size.cols} / ${size.rows}` }} />
          {phase !== 'playing' && (
            <div className={cx('absolute inset-0 flex flex-col items-center px-4 text-center', phase !== 'ready' || full ? 'bg-[#0b100d]/65' : '', size === TALL && !full ? 'justify-start pt-[20%]' : phase === 'ready' && !full ? 'justify-end pb-[9%]' : 'justify-center')}>
              {phase === 'over' && (
                <>
                  <p role="status" className="text-3xl font-bold">{game.current.s.over === 'won' ? 'You filled the board!' : record ? 'New best!' : 'Game over'}</p>
                  <p className="mt-1 mb-5 text-[#a9bdb1]">You got {score}</p>
                </>
              )}
              {phase === 'paused' && <p className="mb-5 text-3xl font-bold">Paused</p>}
              <button type="button" onClick={(e) => { e.currentTarget.blur(); start(); }} className="rounded-2xl bg-[#4cc35b] px-7 py-2.5 font-bold text-[#0b1a10] shadow-lg shadow-black/30">{phase === 'ready' ? 'Play' : phase === 'paused' ? 'Carry on' : 'Play again'}</button>
              {phase === 'ready' && <p className="mt-3 text-sm text-[#a9bdb1]"><span className="pointer-coarse:hidden">or press an arrow key</span><span className="hidden pointer-coarse:inline">or swipe to set off</span></p>}
              {full && <div className="mt-8">{options}</div>}
            </div>
          )}
        </div>
      </div>
  );
  if (full)
    return createPortal(
      <div data-game role="dialog" aria-label="Snake" onTouchMove={(e) => e.stopPropagation()} className="fixed inset-0 z-50 flex touch-none flex-col pt-[env(safe-area-inset-top)] justify-center bg-[#0f1512] select-none">{board}</div>,
      document.body,
    );
  return (
    <div className={size === TALL ? '-mx-2' : 'mx-auto w-full'} style={size === TALL ? undefined : { maxWidth: 'min(42rem, max(20rem, calc((100dvh - 21.5rem) * 1.12)))' }}>
      {board}
      <div className="mt-4">{options}</div>
    </div>
  );
}

function FoodIcon({ food }: { food: Food }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    g.clearRect(0, 0, 72, 72);
    drawFood(g, food, 34, 42, 24);
  }, [food]);
  return <canvas ref={ref} width={72} height={72} className="size-6" aria-hidden />;
}
const Trophy = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
    <path d="M5 2h10v2h3v2.5A3.5 3.5 0 0 1 14.4 10 5 5 0 0 1 11 12.400V15h3v3H6v-3h3v-2.600A5 5 0 0 1 5.600 10 3.500 3.500 0 0 1 2 6.500V4h3zM5 5.500H3.500v1A2 2 0 0 0 5 8.400zm10 0v2.900a2 2 0 0 0 1.500-1.900v-1z" fill="#f2c94c" />
  </svg>
);
