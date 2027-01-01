import { LOCALE } from '@/core/region';
import { useState } from 'react';
import { useAsk, useToggleKey } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { elapsed, extendTimer, isDone, lapStopwatch, leftOn, removeTimer, renameTimer, resetStopwatch, startTimer, toggleStopwatch, toggleTimer, useClocks } from '@/core/timers';
import type { Timer } from '@/core/timers';
import { AnswerLayout } from '@/core/ui/Answer';
import { Rolling } from '@/core/ui/Rolling';
import { XIcon } from '@/core/ui/icons';
import { Button, Chip, Panel, Segmented, cx } from '@/core/ui/primitives';
import { cleanName, clockText, lengthText, timerQuestion } from '../logic/timer';
import type { TimerQuery } from '../logic/timer';

export function TimerScene({ problem }: { problem: TimerQuery }) {
  const ask = useAsk();
  return (
    <AnswerLayout>
      <div className="flex justify-center">
        <Segmented label="Kind" value={problem.kind} onChange={(k) => ask(k === 'timer' ? 'timer 5 min' : 'stopwatch')} options={[{ value: 'timer', label: 'Timer' }, { value: 'stopwatch', label: 'Stopwatch' }]} />
      </div>
      {problem.kind === 'timer' ? <Countdown seconds={problem.seconds} name={problem.name} /> : <StopwatchFace />}
    </AnswerLayout>
  );
}

const asked = (t: Timer) => timerQuestion(Math.round(t.length / 1000), t.name);

/** The timer in the question, ready to start or already going, and any others underneath. */
function Countdown({ seconds, name }: { seconds: number; name: string }) {
  const ask = useAsk();
  const { timers } = useClocks();
  // The newest one with this length and name is the one being asked about
  const mine = [...timers].reverse().find((t) => Math.round(t.length / 1000) === seconds && t.name.toLowerCase() === name.toLowerCase());
  const others = timers.filter((t) => t !== mine);
  const now = useNow(200, timers.some((t) => t.endsAt !== null)).getTime();
  const done = !!mine && isDone(mine);
  const going = !!mine && mine.endsAt !== null;
  const left = mine ? leftOn(mine, now) : seconds * 1000;
  const toggle = () => (mine ? toggleTimer(mine.id) : void startTimer(seconds, name));
  useToggleKey(toggle, going);
  // What's being typed as its name, which can end in a space for a moment
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <>
      <Panel>
        <input
          aria-label="What it's for"
          placeholder="Give it a name (optional)"
          value={draft ?? name}
          maxLength={30}
          autoComplete="off"
          onFocus={() => setDraft(name)}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onChange={(e) => {
            setDraft(e.target.value);
            const n = cleanName(e.target.value);
            if (mine) renameTimer(mine.id, n);
            ask(timerQuestion(seconds, n));
          }}
          className="mx-auto mb-4 block w-full max-w-72 rounded-xl border border-transparent bg-transparent px-3 py-1.5 text-center text-lg font-semibold outline-none placeholder:font-normal placeholder:text-muted hover:border-line focus:border-accent/60"
        />
        <Dial part={left / (mine?.length ?? seconds * 1000)} text={clockText(Math.ceil(left / 1000))} done={done} status={done ? "Time's up" : going ? `Ends at ${new Date(now + left).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' })}` : mine ? 'Paused' : 'Ready'} />
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button variant="primary" onClick={toggle}>{done ? 'Start again' : going ? 'Pause' : mine ? 'Resume' : 'Start'}</Button>
          {mine && !done && (
            <Button
              onClick={() => {
                extendTimer(mine.id, 60_000);
                ask(timerQuestion(seconds + 60, name));
              }}
            >
              +1 min
            </Button>
          )}
          {mine && <Button onClick={() => removeTimer(mine.id)}>{done ? 'Stop' : 'Reset'}</Button>}
        </div>
      </Panel>
      <div className="trickle flex flex-wrap justify-center gap-2" role="group" aria-label="Set the timer">
        {[60, 180, 300, 600, 900, 1500, 1800, 3600].map((s) => <Chip key={s} active={s === seconds} onClick={() => ask(timerQuestion(s))}>{s === 3600 ? '1 hour' : `${s / 60} min`}</Chip>)}
      </div>
      {others.length > 0 ? (
        <Panel title="Also going">
          <ul className="trickle space-y-2">
            {others.map((t) => (
              <li key={t.id} className={cx('flex items-center gap-2 rounded-2xl border px-3 py-2', isDone(t) ? 'border-good/40 bg-good-soft' : 'border-line')}>
                <button type="button" onClick={() => ask(asked(t))} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm text-muted">{t.name || lengthText(Math.round(t.length / 1000))}</span>
                  <span className="block text-xl font-semibold tabular-nums">{isDone(t) ? "Time's up" : clockText(Math.ceil(leftOn(t, now) / 1000))}</span>
                </button>
                <Button size="sm" onClick={() => toggleTimer(t.id)}>{isDone(t) ? 'Again' : t.endsAt !== null ? 'Pause' : 'Resume'}</Button>
                <Button size="sm" variant="ghost" aria-label={`Remove ${t.name || 'timer'}`} onClick={() => removeTimer(t.id)}><XIcon size={16} /></Button>
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        <p className="text-center text-xs text-muted">Timers keep going while you look at other things. For another at the same time, type something like “timer 8 min for eggs”.</p>
      )}
    </>
  );
}

function StopwatchFace() {
  const { stopwatch: s } = useClocks();
  const going = s.since !== null;
  const now = useNow(50, going).getTime();
  const spent = elapsed(s, now) / 1000;
  useToggleKey(toggleStopwatch, going);
  return (
    <Panel>
      <Dial part={(spent % 60) / 60} text={clockText(spent)} tail={`.${String(Math.floor((spent % 1) * 100)).padStart(2, '0')}`} status={going ? 'Running' : spent ? 'Paused' : 'Ready'} />
      <div className="mt-6 flex justify-center gap-2">
        <Button variant="primary" onClick={toggleStopwatch}>{going ? 'Pause' : spent ? 'Resume' : 'Start'}</Button>
        {going && <Button onClick={lapStopwatch}>Lap</Button>}
        {spent > 0 && <Button onClick={resetStopwatch}>Reset</Button>}
      </div>
      {s.laps.length > 0 && (
        <ol className="trickle mx-auto mt-5 max-w-72 space-y-1 text-sm">
          {s.laps.map((t, i) => (
            <li key={s.laps.length - i} className="flex justify-between border-t border-line pt-1 tabular-nums">
              <span className="text-muted">Lap {s.laps.length - i}</span>
              <span>+{((t - (s.laps[i + 1] ?? 0)) / 1000).toFixed(2)}s</span>
              <span>{clockText(t / 1000)}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function Dial({ part, text, tail, done, status }: { part: number; text: string; tail?: string; done?: boolean; status: string }) {
  const R = 90;
  const round = 2 * Math.PI * R;
  return (
    <div className={cx('relative mx-auto max-w-72', done && 'ringing')}>
      <svg viewBox="-100 -100 200 200" className="block w-full" aria-hidden>
        <circle r={R} fill="none" stroke="var(--surface-2)" strokeWidth={9} />
        {done && <circle r={R} fill="none" stroke="var(--good)" strokeWidth={3} className="halo" />}
        <circle r={R} fill="none" className={tail ? undefined : 'transition-[stroke-dashoffset,stroke] duration-300 ease-linear'} stroke={done ? 'var(--good)' : 'var(--accent)'} strokeWidth={9} strokeLinecap="round" strokeDasharray={round} strokeDashoffset={done ? 0 : round * (1 - part)} opacity={!done && part === 0 ? 0 : 1} transform="rotate(-90)" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p role="timer" className={cx('font-semibold tracking-tight tabular-nums', text.length > 5 ? 'text-4xl' : 'text-6xl', done && 'text-good')}>
          {tail ? text : <Rolling>{text}</Rolling>}
          {tail && <span className="text-2xl text-muted">{tail}</span>}
        </p>
        <p className="mt-1 text-sm text-muted" role="status">{status}</p>
      </div>
    </div>
  );
}
