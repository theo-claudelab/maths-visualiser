import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { dayOf } from '@/core/log';
import { LOCALE } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { SPRING } from '@/core/ui/motion';
import { Button, Panel, Toggle, cx } from '@/core/ui/primitives';
import { Cannot } from '@/topics/alerts/components/Cannot';
import { support } from '@/topics/alerts/logic/device';
import { dayLabel, fromBox, lessons, terms, toBox } from '@/topics/classes/logic/classes';
import { decks } from '@/topics/flashcards/logic/flashcards';
import { habits } from '@/topics/habits/logic/habits';
import { homework } from '@/topics/homework/logic/homework';
import { plans } from '@/topics/plan/logic/plan';
import { change, useSettings } from '../logic/device';
import { KINDS, USUAL, comingReminders } from '../logic/reminders';
import type { Kind } from '../logic/reminders';

export function RemindersScene() {
  const ask = useAsk();
  const on = useSettings();
  const now = useNow(30_000);
  const stuff = { habits: habits.use(), homework: homework.use(), lessons: lessons.use(), terms: terms.use(), decks: decks.use(), plans: plans.use() };
  const has: Record<Kind, boolean> = { habits: stuff.habits.length > 0, homework: stuff.homework.some((h) => h.done === null), classes: stuff.lessons.length > 0, cards: stuff.decks.length > 0, tests: stuff.plans.some((p) => p.test > dayOf(now)) };
  const [busy, setBusy] = useState<Kind | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const can = support();
  const next = comingReminders(on, stuff, now).slice(0, 4);
  const set = async (k: Kind, at: number | undefined) => {
    if (busy) return;
    setBusy(k);
    setWrong(null);
    const { [k]: _, ...rest } = on;
    await change(at === undefined ? rest : { ...rest, [k]: at }).catch((e: unknown) => setWrong(e instanceof Error ? e.message : 'That didn’t work. Try again.'));
    setBusy(null);
  };
  return (
    <AnswerLayout>
      <div className="py-2 text-center">
        <p aria-hidden className="text-4xl">⏰</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Reminders</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-balance text-muted">A notification about your own things, even with Asyou closed.</p>
      </div>
      {can !== 'ok' && <Cannot why={can} />}
      <Panel>
        <ul className={cx('divide-y divide-line', can !== 'ok' && 'pointer-events-none opacity-50')}>
          {KINDS.map((k) => {
            const at = on[k.id];
            return (
              <li key={k.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="text-2xl">{k.icon}</span>
                  <span className="min-w-0 flex-1"><span className="block font-medium">{k.name}</span><span className="block text-sm text-muted">{has[k.id] ? k.what : <button type="button" onClick={() => ask(k.q)} className="underline decoration-dotted underline-offset-4 hover:text-accent">{k.none}</button>}</span></span>
                  <span className={cx('transition-opacity', busy === k.id && 'animate-pulse opacity-60')}><Toggle label={<span className="sr-only">{k.name}</span>} checked={at !== undefined} onChange={(v) => void set(k.id, v ? USUAL[k.id] : undefined)} /></span>
                </div>
                <AnimatePresence initial={false}>
                  {at !== undefined && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} className="overflow-hidden">
                      <label className="flex items-center gap-2 pt-2.5 pl-9 text-sm text-muted">
                        {k.id === 'classes' ? <><select value={at} onChange={(e) => void set(k.id, Number(e.target.value))} className="h-9 rounded-lg border border-line bg-surface-2/60 px-2 text-fg">{[2, 5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select> before</> : <>At <Time value={at} onChange={(m) => void set(k.id, m)} /></>}
                      </label>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
        {wrong && <p role="alert" className="mt-3 text-sm text-warn">{wrong}</p>}
      </Panel>
      {next.length > 0 && (
        <Panel title="Coming up">
          <ul className="divide-y divide-line">{next.map((r) => <li key={r.id} className="flex items-baseline justify-between gap-3 py-2"><span className="min-w-0 truncate">{r.title}</span><span className="shrink-0 text-sm text-muted">{dayLabel(dayOf(new Date(r.at)), dayOf(now))}, {new Date(r.at).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' })}</span></li>)}</ul>
        </Panel>
      )}
      <p className="text-center text-xs text-balance text-muted">What they say stays on this device. Asyou's server is only told when to wake it up, a week ahead at most, so open Asyou at least once a week to keep them coming.</p>
      <p className="text-center"><Button size="sm" variant="ghost" onClick={() => ask('my alerts')}>Alerts for prices, games and weather</Button></p>
    </AnswerLayout>
  );
}
/** Only takes the time once it's been chosen, rather than at every turn of the wheel. */
function Time({ value, onChange }: { value: number; onChange: (m: number) => void }) {
  const [v, setV] = useState(toBox(value));
  const done = () => {
    const m = fromBox(v);
    if (m === null) setV(toBox(value));
    else if (m !== value) onChange(m);
  };
  return <input type="time" value={v} onChange={(e) => setV(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} className="h-9 rounded-lg border border-line bg-surface-2/60 px-2 text-fg" />;
}
