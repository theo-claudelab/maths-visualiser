import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useAsk, useEnter } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { dayOf } from '@/core/log';
import { LOCALE } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { DayPicker, TextField } from '@/core/ui/fields';
import { CheckIcon } from '@/core/ui/icons';
import { SPRING, SPRING_SNAPPY } from '@/core/ui/motion';
import { Button, Chip, Panel, Segmented, cx } from '@/core/ui/primitives';
import { Ring } from '@/core/ui/Ring';
import { play } from '@/topics/eggs/logic/effects';
import { addHabit, best, calendar, habits, iconFor, isDone, isDue, often, sayDay, streak, toggle, unit } from '../logic/habits';
import type { Habit, HabitQuery } from '../logic/habits';

export function HabitsScene({ problem: p }: { problem: HabitQuery }) {
  const all = habits.use();
  const today = dayOf(useNow(60_000));
  const due = all.filter((h) => isDue(h, today));
  const done = due.filter((h) => isDone(h, today)).length;
  const press = (h: Habit) => {
    // The last one of the day is worth a fuss
    if (!isDone(h, today) && done === due.length - 1 && due.includes(h)) play('party');
    toggle(h.id, today);
  };
  return (
    <AnswerLayout>
      {p.kind === 'new' ? <NewHabit q={p} /> : all.length > 0 && (
        <div className="flex justify-center py-2">
          <Ring at={due.length ? done / due.length : 1} size={168} color={done === due.length ? 'var(--good)' : undefined}>
            <span className="block text-4xl font-semibold tabular-nums">{due.length ? `${done}/${due.length}` : '—'}</span>
            <span className="text-sm text-muted">{!due.length ? 'nothing today' : done === due.length ? 'all done today' : 'done today'}</span>
          </Ring>
        </div>
      )}
      <ul className="space-y-3">
        <AnimatePresence initial={false}>{[...due, ...all.filter((h) => !due.includes(h))].map((h) => <Row key={h.id} h={h} today={today} due={due.includes(h)} onPress={() => press(h)} />)}</AnimatePresence>
      </ul>
      {p.kind === 'list' && <NewHabit q={null} first={!all.length} />}
    </AnswerLayout>
  );
}

function Row({ h, today, due, onPress }: { h: Habit; today: number; due: boolean; onPress: () => void }) {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const on = isDone(h, today);
  const n = streak(h, today);
  return (
    <motion.li layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={SPRING} className={cx('rounded-3xl border bg-surface/80 backdrop-blur transition-colors', on ? 'border-good/40' : 'border-line')}>
      <motion.div layout="position" className="flex items-center gap-3 p-3">
        <button type="button" onClick={onPress} aria-pressed={on} aria-label={`${h.name}, done today`} className={cx('relative grid size-14 shrink-0 place-items-center rounded-2xl border-2 text-2xl transition-colors', on ? 'border-good bg-good-soft' : 'border-line bg-surface-2 hover:border-accent/60')}>
          <motion.span aria-hidden animate={{ scale: on ? 0.75 : 1, opacity: on ? 0.35 : due ? 1 : 0.6 }} transition={SPRING_SNAPPY}>{iconFor(h.name)}</motion.span>
          {on && <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={SPRING_SNAPPY} className="absolute inset-0 grid place-items-center text-good"><CheckIcon size={30} className="ink" strokeWidth={2.6} /></motion.span>}
        </button>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="min-w-0 flex-1 text-left">
          <span className="block truncate font-semibold">{h.name}</span>
          <span className="block text-sm text-muted">{often(h)}{!due && !on && ', not today'}</span>
        </button>
        <span className="shrink-0 pr-2 text-right"><span className="block text-xl font-semibold tabular-nums">{n > 0 && <span aria-hidden>🔥 </span>}{n}</span><span className="text-xs text-muted">{h.times ? 'week' : 'day'}{n === 1 ? '' : 's'}</span></span>
      </motion.div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} className="overflow-hidden">
            <div className="border-t border-line p-4">
              <Calendar h={h} today={today} />
              <p className="mt-3 text-sm text-muted">Best run: {unit(h, best(h, today))}. Done {h.done.length} {h.done.length === 1 ? 'time' : 'times'} in all. Tap a square if you forgot to check one off.</p>
              <p className="mt-2 text-right"><Button size="sm" variant="ghost" onBlur={() => setSure(false)} onClick={() => (sure ? habits.set(habits.get().filter((x) => x.id !== h.id)) : setSure(true))}>{sure ? 'Tap again to delete' : 'Delete'}</Button></p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

function Calendar({ h, today }: { h: Habit; today: number }) {
  const weeks = calendar(today, 15);
  return (
    <div role="group" aria-label={`The last 15 weeks of ${h.name}`} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
      {weeks.map((w) => (
        <div key={w[0]} className="grid gap-1">
          {w.map((d) => {
            const on = isDone(h, d);
            return d > today ? <span key={d} className="aspect-square" /> : <button key={d} type="button" aria-pressed={on} aria-label={sayDay(d, LOCALE)} title={sayDay(d, LOCALE)} onClick={() => toggle(h.id, d)} className={cx('aspect-square rounded-[30%] transition hover:scale-110', on ? 'bg-good' : 'bg-line/70', d === today && 'ring-2 ring-accent')} />;
          })}
        </div>
      ))}
    </div>
  );
}

const IDEAS = ['Read every day', 'Drink water every day', 'Gym 3 times a week', 'Practice piano on weekdays', 'Bed by 10 every day'];
type Way = 'days' | 'times';
function NewHabit({ q, first }: { q: Extract<HabitQuery, { kind: 'new' }> | null; first?: boolean }) {
  const ask = useAsk();
  const [name, setName] = useState('');
  const [way, setWay] = useState<Way>('days');
  const [days, setDays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [times, setTimes] = useState(3);
  const taken = q && habits.get().some((h) => h.name.toLowerCase() === q.name.toLowerCase());
  const start = () => {
    if (q && !taken) addHabit(q);
    ask('my habits');
  };
  useEnter(q ? start : null);
  if (q)
    return (
      <Panel className="py-7! text-center">
        <p aria-hidden className="text-4xl">{iconFor(q.name)}</p>
        <h2 className="mt-2 text-2xl font-semibold break-words first-letter:uppercase">{q.name}</h2>
        <p className="mt-1 text-sm text-muted">{often(q)}</p>
        <Button variant="primary" className="mt-5" onClick={start}>{taken ? 'You have this one. See it' : 'Start this habit'}</Button>
      </Panel>
    );
  return (
    <Panel title={first ? 'Start a habit' : 'Another one'}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!name.trim() || (way === 'days' && !days.length)) return; addHabit({ name: name.trim(), days: way === 'days' ? days : null, times: way === 'times' ? times : null }); setName(''); }}>
        <TextField label="What do you want to keep doing?" value={name} maxLength={60} placeholder="Read" onChange={(e) => setName(e.target.value)} />
        <Segmented<Way> size="sm" label="How often" value={way} onChange={setWay} options={[{ value: 'days', label: 'On certain days' }, { value: 'times', label: 'Times a week' }]} />
        {way === 'days' ? <DayPicker label="Days" value={days} onChange={setDays} /> : <div className="flex flex-wrap gap-2" role="group" aria-label="Times a week">{[1, 2, 3, 4, 5, 6].map((n) => <Chip key={n} active={times === n} onClick={() => setTimes(n)}>{n}</Chip>)}</div>}
        <Button type="submit" variant="primary" disabled={!name.trim() || (way === 'days' && !days.length)}>Start</Button>
      </form>
      {first && <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">{IDEAS.map((i) => <Chip key={i} onClick={() => ask(`habit ${i[0].toLowerCase()}${i.slice(1)}`)}>{i}</Chip>)}</div>}
    </Panel>
  );
}
