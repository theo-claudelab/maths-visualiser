import { useEffect, useRef, useState } from 'react';
import { useAsk, useToggleKey } from '@/core/ask';
import { AnswerLayout } from '@/core/ui/Answer';
import { Slider } from '@/core/ui/fields';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { FASTEST, SLOWEST, metronomeQuestion, tapTempo, tempoName } from '../logic/metronome';
import type { Beat } from '../logic/metronome';

export function MetronomeScene({ problem: b }: { problem: Beat }) {
  const ask = useAsk();
  const set = (x: Partial<Beat>) => ask(metronomeQuestion({ ...b, ...x }));
  const [going, setGoing] = useState(false);
  const [beat, setBeat] = useState(-1);
  const now = useRef(b);
  now.current = b;
  const toggle = () => setGoing((g) => !g);
  useToggleKey(toggle, going);

  // Timers wobble, so each click is booked a little ahead on the sound card's own clock, which doesn't
  useEffect(() => {
    if (!going) return setBeat(-1);
    const ctx = new AudioContext();
    let next = ctx.currentTime + 0.08;
    let count = 0;
    const lights: number[] = [];
    const book = () => {
      while (next < ctx.currentTime + 0.15) {
        const i = count++ % now.current.beats;
        const osc = ctx.createOscillator();
        const vol = ctx.createGain();
        osc.frequency.value = i === 0 ? 1600 : 1000;
        vol.gain.setValueAtTime(0.5, next);
        vol.gain.exponentialRampToValueAtTime(0.001, next + 0.05);
        osc.connect(vol).connect(ctx.destination);
        osc.start(next);
        osc.stop(next + 0.06);
        lights.push(window.setTimeout(() => setBeat(i), Math.max(0, (next - ctx.currentTime) * 1000)));
        if (lights.length > 20) lights.shift();
        next += 60 / now.current.bpm;
      }
    };
    book();
    const timer = window.setInterval(book, 25);
    return () => {
      clearInterval(timer);
      lights.forEach(clearTimeout);
      void ctx.close();
    };
  }, [going]);

  const taps = useRef<number[]>([]);
  const tap = () => {
    const t = performance.now();
    taps.current = t - (taps.current.at(-1) ?? 0) > 2000 ? [t] : [...taps.current, t].slice(-6);
    const bpm = tapTempo(taps.current);
    if (bpm) set({ bpm });
  };
  return (
    <AnswerLayout>
      <Panel>
        <div className="flex justify-center gap-3 py-3" aria-hidden>
          {Array.from({ length: b.beats }, (_, i) => (
            <span key={i} className={cx('h-5 w-5 rounded-full transition-[background-color,scale] duration-75', beat === i ? 'scale-150 bg-accent' : i === 0 ? 'bg-axis' : 'bg-line')} />
          ))}
        </div>
        <p className="mt-4 text-center text-7xl font-semibold tracking-tight tabular-nums">{b.bpm}</p>
        <p className="mt-1 text-center text-sm text-muted">beats per minute, {tempoName(b.bpm)}</p>
        <div className="mx-auto mt-6 max-w-md space-y-6">
          <div className="flex items-end gap-3">
            <Button aria-label="Slower" onClick={() => set({ bpm: Math.max(SLOWEST, b.bpm - 1) })}>−</Button>
            <div className="flex-1"><Slider label="Speed" value={b.bpm} min={SLOWEST} max={FASTEST} onChange={(bpm) => set({ bpm })} /></div>
            <Button aria-label="Faster" onClick={() => set({ bpm: Math.min(FASTEST, b.bpm + 1) })}>+</Button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="text-sm text-muted">Beats in a bar</span>
            {[2, 3, 4, 5, 6].map((n) => <Chip key={n} active={b.beats === n} onClick={() => set({ beats: n })}>{n}</Chip>)}
          </div>
          <div className="flex justify-center gap-2">
            <Button variant="primary" onClick={toggle}>{going ? 'Stop' : 'Start'}</Button>
            <Button onClick={tap}>Tap the beat</Button>
          </div>
        </div>
      </Panel>
    </AnswerLayout>
  );
}
