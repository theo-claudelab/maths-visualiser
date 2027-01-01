import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { FLATS, SHARPS, TYPED, chordName, isBlack } from '../logic/chords';
import type { PianoQuery } from '../logic/chords';
import { strike } from '../logic/sound';

export function PianoScene({ problem: p }: { problem: PianoQuery }) {
  const [held, setHeld] = useState<number[]>([]);
  const offs = useRef(new Map<number, () => void>());
  const down = useCallback((n: number) => {
    if (offs.current.has(n)) return;
    offs.current.set(n, strike(n));
    setHeld([...offs.current.keys()]);
  }, []);
  const up = useCallback((n: number) => {
    offs.current.get(n)?.();
    offs.current.delete(n);
    setHeld([...offs.current.keys()]);
  }, []);
  useEffect(() => () => offs.current.forEach((off) => off()), []);

  // What was asked for, played back: a chord together and then apart, a scale one at a time
  const timers = useRef<number[]>([]);
  const quiet = () => (timers.current.forEach(clearTimeout), (timers.current = []), [...offs.current.keys()].forEach(up));
  useEffect(() => quiet, [p.title]);
  const playIt = () => {
    quiet();
    const at = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));
    if (p.kind === 'scale') p.notes.forEach((n, i) => (at(i * 300, () => down(n)), at(i * 300 + 260, () => up(n))));
    else {
      p.notes.forEach((n, i) => (at(i * 260, () => down(n)), at(i * 260 + 220, () => up(n))));
      const t = p.notes.length * 260 + 150;
      p.notes.forEach((n) => (at(t, () => down(n)), at(t + 1400, () => up(n))));
    }
  };
  const flat = p.names.some((n) => n.includes('♭'));
  const names = new Map(p.notes.map((n, i) => [n, p.names[i]]));
  const now = held.length > 1 ? chordName(held) : null;
  const sorted = [...held].sort((a, b) => a - b);
  return (
    <AnswerLayout wide>
      {p.kind === 'free' ? (
        <Headline label={held.length ? sorted.map((n) => SHARPS[n % 12]).join('  ') : 'Play some keys together and it names the chord'} value={now ?? (held.length === 1 ? SHARPS[held[0] % 12] : held.length ? '…' : 'Piano')} />
      ) : (
        <>
          <Headline label={p.kind === 'name' ? 'That chord is' : undefined} value={p.title ?? 'Not a common chord'} note={<span className="text-base tracking-wide text-fg">{p.names.join('  ')}</span>} />
          <div className="flex justify-center"><Button variant="primary" onClick={playIt}>Hear it</Button></div>
        </>
      )}
      <Keys first={p.notes.length ? Math.floor(p.notes[0] / 12) * 12 : 60} lit={names} held={held} down={down} up={up} flat={flat} />
      {p.kind !== 'free' && now && <p role="status" className="text-center text-sm text-muted">You're playing {now}</p>}
    </AnswerLayout>
  );
}

function Keys({ first, lit, held, down, up, flat }: { first: number; lit: Map<number, string>; held: number[]; down: (n: number) => void; up: (n: number) => void; flat: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [start, setStart] = useState(first);
  useEffect(() => setStart(first), [first]);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => setW(box.current?.clientWidth ?? 0));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  // Keys stay wide enough for a fingertip, so a phone shows fewer of them, but always everything that's lit
  const whites: number[] = [];
  const need = Math.max(start + 12, ...[...lit.keys()].filter((n) => n >= start && n < start + 24));
  const fit = Math.max(8, Math.min(22, Math.floor(w / 42)));
  for (let n = start; whites.length < fit || n <= need; n++) if (!isBlack(n)) whites.push(n);
  if (isBlack(whites.at(-1)!)) whites.pop();
  const blacks = whites.slice(0, -1).flatMap((n, i) => (isBlack(n + 1) ? [{ n: n + 1, at: (i + 1) / whites.length }] : []));

  // Sliding a finger along plays each key it crosses, and every finger has its own
  const fingers = useRef(new Map<number, number>());
  const under = (x: number, y: number) => {
    const k = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-note]');
    return k && box.current?.contains(k) ? Number(k.dataset.note) : null;
  };
  const lift = (id: number) => {
    const n = fingers.current.get(id);
    fingers.current.delete(id);
    if (n !== undefined && ![...fingers.current.values()].includes(n)) up(n);
  };
  const touch = (e: React.PointerEvent) => {
    const n = under(e.clientX, e.clientY);
    if (n === (fingers.current.get(e.pointerId) ?? null)) return;
    lift(e.pointerId);
    if (n === null) return;
    fingers.current.set(e.pointerId, n);
    down(n);
  };
  useEffect(() => {
    const typed = new Map<string, number>();
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.type === 'keyup') return void (typed.has(k) && (up(typed.get(k)!), typed.delete(k)));
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !(k in TYPED) || (e.target instanceof Element && e.target.closest('input, textarea, select'))) return;
      e.preventDefault();
      // Or the page would take it as the start of a question
      e.stopPropagation();
      typed.set(k, start + TYPED[k]);
      down(start + TYPED[k]);
    };
    const all = () => (typed.forEach((n) => up(n)), typed.clear());
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    window.addEventListener('blur', all);
    return () => (all(), window.removeEventListener('keydown', key, true), window.removeEventListener('keyup', key, true), window.removeEventListener('blur', all));
  }, [start, down, up]);

  const name = (n: number) => lit.get(n) ?? (flat ? FLATS : SHARPS)[n % 12];
  const key = (n: number) => ({ 'data-note': n, role: 'button', 'aria-label': `${name(n)}${Math.floor(n / 12) - 1}`, 'aria-pressed': held.includes(n) });
  return (
    <Panel className="p-3!">
      <div className="mb-2 flex items-center justify-between">
        <Button size="sm" disabled={start <= 24} onClick={() => setStart(start - 12)}>‹ Lower</Button>
        <span className="hidden text-xs text-muted sm:block">On a computer, the keys A to ; play too</span>
        <Button size="sm" disabled={start >= 84} onClick={() => setStart(start + 12)}>Higher ›</Button>
      </div>
      <div
        ref={box}
        onPointerDown={(e) => { if (e.target instanceof Element && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId); touch(e); }}
        onPointerMove={(e) => fingers.current.has(e.pointerId) && touch(e)}
        onPointerUp={(e) => lift(e.pointerId)}
        onPointerCancel={(e) => lift(e.pointerId)}
        onPointerLeave={(e) => lift(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
        className="relative flex h-56 touch-none overflow-hidden rounded-2xl border border-line bg-zinc-300 select-none sm:h-64 [-webkit-touch-callout:none]"
      >
        {whites.map((n) => (
          <span key={n} {...key(n)} className={cx('flex min-w-0 flex-1 flex-col items-center justify-end rounded-b-lg border-r border-zinc-300 pb-2 text-zinc-500 last:border-0', held.includes(n) ? 'bg-indigo-300' : lit.has(n) ? 'bg-indigo-100' : 'bg-white')}>
            {lit.has(n) ? <span className="grid size-7 place-items-center rounded-full bg-indigo-600 text-xs font-semibold text-white">{name(n)}</span> : n % 12 === 0 && <span className="text-xs">C{n / 12 - 1}</span>}
          </span>
        ))}
        {blacks.map(({ n, at }) => (
          <span key={n} {...key(n)} className={cx('absolute top-0 flex h-[60%] -translate-x-1/2 flex-col items-center justify-end rounded-b-md pb-2 shadow-md', held.includes(n) ? 'bg-indigo-500' : lit.has(n) ? 'bg-indigo-800' : 'bg-zinc-900')} style={{ left: `${at * 100}%`, width: `${62 / whites.length}%` }}>
            {lit.has(n) && <span className="grid size-6 place-items-center rounded-full bg-indigo-300 text-[11px] font-semibold text-zinc-900">{name(n)}</span>}
          </span>
        ))}
      </div>
    </Panel>
  );
}
