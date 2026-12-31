import { useEffect, useRef, useState } from 'react';
import { useAsk, useToggleKey } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { AnswerLayout } from '@/core/ui/Answer';
import { Button, Chip, Panel, Segmented, cx } from '@/core/ui/primitives';
import { clockText, timerQuestion } from '../logic/timer';
import type { TimerQuery } from '../logic/timer';

/** A new length is a new timer; the same one carries on. */
export function TimerScene({ problem }: { problem: TimerQuery }) {
  const ask = useAsk();
  const length = problem.kind === 'timer' ? problem.seconds : null;
  return (
    <AnswerLayout>
      <div className="flex justify-center">
        <Segmented label="Kind" value={problem.kind} onChange={(k) => ask(k === 'timer' ? 'timer 5 min' : 'stopwatch')} options={[{ value: 'timer', label: 'Timer' }, { value: 'stopwatch', label: 'Stopwatch' }]} />
      </div>
      <Running key={length} length={length} />
      {length !== null && (
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Set the timer">
          {[60, 180, 300, 600, 900, 1500, 1800, 3600].map((s) => <Chip key={s} active={s === length} onClick={() => ask(timerQuestion(s))}>{s === 3600 ? '1 hour' : `${s / 60} min`}</Chip>)}
        </div>
      )}
    </AnswerLayout>
  );
}

/** Counts down from `length` seconds, or up if there isn't one. */
function Running({ length: set }: { length: number | null }) {
  // Time already on the clock, plus when it was last started (null while stopped)
  const [run, setRun] = useState<{ before: number; since: number | null }>({ before: 0, since: null });
  const now = useNow(set === null ? 50 : 200, run.since !== null).getTime();
  const [extra, setExtra] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const length = set === null ? null : set + extra;
  const spent = (run.before + (run.since === null ? 0 : Math.max(0, now - run.since))) / 1000;
  const left = length === null ? 0 : Math.max(0, length - spent);
  const going = run.since !== null;
  const done = length !== null && left === 0;

  const audio = useRef<AudioContext | null>(null);
  const reset = () => (setRun({ before: 0, since: null }), setLaps([]), setExtra(0));
  const toggle = () => {
    if (done) return reset();
    // Sound is only allowed after a tap or key press, so get it ready now
    if (length !== null) {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    }
    setRun((r) => (r.since === null ? { ...r, since: Date.now() } : { before: r.before + Date.now() - r.since, since: null }));
  };
  useEffect(() => {
    if (!done || !going) return;
    setRun((r) => ({ ...r, before: length! * 1000, since: null }));
    if (audio.current) chime(audio.current);
  }, [done, going, length]);
  useEffect(() => () => void audio.current?.close(), []);

  useToggleKey(toggle, going);

  // The clock is worth a glance from another tab
  const text = length === null ? clockText(spent) : clockText(Math.ceil(left));
  useEffect(() => {
    if (!going && !done) return;
    const title = document.title;
    document.title = done ? "Time's up!" : text;
    return () => void (document.title = title);
  }, [going, done, text]);

  const R = 90;
  const round = 2 * Math.PI * R;
  const part = length === null ? (spent % 60) / 60 : left / length;
  return (
    <Panel>
      <div className="relative mx-auto max-w-72">
        <svg viewBox="-100 -100 200 200" className="block w-full" aria-hidden>
          <circle r={R} fill="none" stroke="var(--surface-2)" strokeWidth={9} />
          <circle r={R} fill="none" stroke={done ? 'var(--good)' : 'var(--accent)'} strokeWidth={9} strokeLinecap="round" strokeDasharray={round} strokeDashoffset={done ? 0 : round * (1 - part)} opacity={!done && part === 0 ? 0 : 1} transform="rotate(-90)" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p role="timer" className={cx('font-semibold tracking-tight tabular-nums', text.length > 5 ? 'text-4xl' : 'text-6xl', done && 'text-good')}>
            {text}
            {length === null && <span className="text-2xl text-muted">.{String(Math.floor((spent % 1) * 100)).padStart(2, '0')}</span>}
          </p>
          <p className="mt-1 text-sm text-muted" role="status">
            {done ? "Time's up" : going ? (length === null ? 'Running' : `Ends at ${new Date(now + left * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`) : spent ? 'Paused' : 'Ready'}
          </p>
        </div>
      </div>
      <div className="mt-6 flex justify-center gap-2">
        <Button variant="primary" onClick={toggle}>
          {done ? 'Start again' : going ? 'Pause' : spent ? 'Carry on' : 'Start'}
        </Button>
        {length === null && going && <Button onClick={() => setLaps((l) => [spent, ...l])}>Lap</Button>}
        {length !== null && !done && <Button onClick={() => setExtra((x) => x + 60)}>+1 min</Button>}
        {spent > 0 && !done && <Button onClick={reset}>Reset</Button>}
      </div>
      {laps.length > 0 && (
        <ol className="mx-auto mt-5 max-w-72 space-y-1 text-sm">
          {laps.map((t, i) => (
            <li key={laps.length - i} className="flex justify-between border-t border-line pt-1 tabular-nums">
              <span className="text-muted">Lap {laps.length - i}</span>
              <span>+{(t - (laps[i + 1] ?? 0)).toFixed(2)}s</span>
              <span>{clockText(t)}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function chime(ctx: AudioContext) {
  [0, 0.25, 0.5, 1, 1.25, 1.5].forEach((at, i) => {
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.frequency.value = [659, 784, 1047][i % 3];
    const t = ctx.currentTime + at;
    vol.gain.setValueAtTime(0, t);
    vol.gain.linearRampToValueAtTime(0.25, t + 0.02);
    vol.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(vol).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.5);
  });
}
