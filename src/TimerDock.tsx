import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { useNow } from './core/live/useNow';
import { elapsed, isDone, leftOn, removeTimer, useClocks } from './core/timers';
import { XIcon } from './core/ui/icons';
import { cx } from './core/ui/primitives';
import { clockText, timerQuestion } from './topics/timer/logic/timer';

const title = document.title;

/** Timers and the stopwatch, along the bottom while you're looking at something else. Tap one to go back to it. */
export function TimerDock({ hidden, onOpen }: { hidden: boolean; onOpen: (question: string) => void }) {
  const { timers, stopwatch } = useClocks();
  const going = timers.some((t) => t.endsAt !== null) || stopwatch.since !== null;
  const now = useNow(250, going).getTime();

  // The next one to finish is worth a glance from another tab
  const rung = timers.find(isDone);
  const next = timers.filter((t) => t.endsAt !== null).sort((a, b) => a.endsAt! - b.endsAt!)[0];
  const text = rung ? `Time's up${rung.name && `: ${rung.name}`}` : next ? `${clockText(Math.ceil(leftOn(next, now) / 1000))}${next.name && ` ${next.name}`}` : stopwatch.since !== null ? clockText(elapsed(stopwatch, now) / 1000) : title;
  useEffect(() => void (document.title = text), [text]);

  const pills = [
    ...timers.map((t) => ({ key: `t${t.id}`, ask: timerQuestion(Math.round(t.length / 1000), t.name), name: t.name || 'Timer', text: isDone(t) ? "Time's up" : clockText(Math.ceil(leftOn(t, now) / 1000)), done: isDone(t), paused: !isDone(t) && t.endsAt === null, close: () => removeTimer(t.id) })),
    ...(stopwatch.since !== null ? [{ key: 'watch', ask: 'stopwatch', name: 'Stopwatch', text: clockText(elapsed(stopwatch, now) / 1000), done: false, paused: false, close: null }] : []),
  ];
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap justify-center gap-2 p-3 pb-[calc(0.75rem+var(--below)+env(safe-area-inset-bottom))]" role="region" aria-label="Timers">
      <AnimatePresence>
        {!hidden &&
          pills.map((p) => (
            <motion.div
              key={p.key}
              layout="position"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className={cx('pointer-events-auto flex max-w-full items-center rounded-full border shadow-xl shadow-black/20 backdrop-blur', p.done ? 'border-good/50 bg-good text-bg' : 'border-line bg-surface/95')}
            >
              <button type="button" onClick={() => onOpen(p.ask)} className={cx('flex min-w-0 items-center gap-2 py-2 pl-4 text-sm', p.close ? 'pr-1' : 'pr-4')}>
                <span className={cx('max-w-32 truncate', !p.done && 'text-muted')}>{p.name}</span>
                <span className={cx('font-semibold tabular-nums', p.paused && 'opacity-60')} role={p.done ? 'alert' : undefined}>{p.text}</span>
              </button>
              {p.close && (
                <button type="button" onClick={p.close} aria-label={`${p.done ? 'Stop' : 'Remove'} ${p.name}`} className="mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-70 hover:opacity-100">
                  <XIcon size={14} />
                </button>
              )}
            </motion.div>
          ))}
      </AnimatePresence>
    </div>
  );
}
