import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useNow } from '@/core/live/useNow';
import { dateOf, dayOf } from '@/core/log';
import { LOCALE, by } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { DayPicker, TextField } from '@/core/ui/fields';
import { PlusIcon } from '@/core/ui/icons';
import { SPRING } from '@/core/ui/motion';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { Ring } from '@/core/ui/Ring';
import { clock, dayLabel, findLesson, fromBox, inkOf, leftText, lessons, lessonsOn, letterOn, momentAt, termOf, terms, timeOn, toBox, whyOff } from '../logic/classes';
import type { ClassQuery, Lesson, Term } from '../logic/classes';

export function ClassesScene({ problem: p }: { problem: ClassQuery }) {
  const all = lessons.use();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  if (!all.length && !adding)
    return (
      <AnswerLayout>
        <Panel className="py-9! text-center">
          <p aria-hidden className="text-4xl">🔔</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">Put your classes in once</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-balance text-muted">After that, ask “what's next” or “when does school end” any time and get a live countdown to the bell.</p>
          <Button variant="primary" className="mt-6 h-12! px-6! text-base!" onClick={() => setAdding(true)}>Add your first class</Button>
        </Panel>
      </AnswerLayout>
    );
  const open = editing ? all.find((l) => l.id === editing) : undefined;
  return (
    <AnswerLayout>
      {all.length > 0 && !adding && !open && <><Now q={p} all={all} /><Day q={p} all={all} onEdit={setEditing} /></>}
      {(adding || open) && <Editor key={editing ?? all.length} was={open} all={all} onDone={() => (setAdding(false), setEditing(null))} />}
      {!adding && !open && (
        <>
          <div className="flex justify-center"><Button onClick={() => setAdding(true)}><PlusIcon size={16} /> Add a class</Button></div>
          <DaysOff all={all} />
        </>
      )}
    </AnswerLayout>
  );
}

/** The one thing you came for: how long until whatever's next. */
function Now({ q, all }: { q: ClassQuery; all: Lesson[] }) {
  const t = termOf(terms.use());
  const now = useNow();
  const day = dayOf(now);
  const m = momentAt(now, all, t);
  const off = whyOff(day, t);
  let label = '', name = '', note = '', until: Date | null = null, from: Date | null = null, ink = 'var(--accent)';
  const found = q.kind === 'find' ? findLesson(q.name, all) : undefined;
  if (found) {
    for (let d = day; d < day + 120 && !until; d++) {
      const l = lessonsOn(d, all, t).find((x) => x.name === found.name && (d > day || timeOn(d, x.end) > now));
      if (!l) continue;
      const on = timeOn(d, l.start) <= now;
      [until, from] = on ? [timeOn(d, l.end), timeOn(d, l.start)] : [timeOn(d, l.start), null];
      label = on ? 'On now, and ends in' : d === day ? 'Starts in' : dayLabel(d, day);
      note = `${clock(l.start)} to ${clock(l.end)}${l.room ? `, ${l.room}` : ''}`;
    }
    [name, ink] = [found.name, inkOf(found)];
    if (!until) note = 'Not in the next few months';
  } else if (q.kind === 'end' && m.today.length && !m.over) {
    const last = Math.max(...m.today.map((l) => l.end));
    [until, from] = [timeOn(day, last), timeOn(day, m.today[0].start)];
    [label, name, note] = ['Until school ends', `Out at ${clock(last)}`, `${m.today.filter((l) => timeOn(day, l.end) > now).length} classes to go`.replace(/^1 classes/, '1 class')];
  } else if (m.now && q.kind !== 'next') {
    [until, from] = [timeOn(day, m.now.end), timeOn(day, m.now.start)];
    [label, name, ink] = ['Until the bell', m.now.name, inkOf(m.now)];
    note = m.next?.day === day ? `Then ${m.next.lesson.name}${m.next.lesson.room ? `, ${m.next.lesson.room}` : ''}` : 'Last one of the day';
  } else if (m.next) {
    const { lesson: l, day: d } = m.next;
    const before = m.today.filter((x) => x.end <= l.start && d === day).at(-1);
    [until, from] = [timeOn(d, l.start), before ? timeOn(day, before.end) : null];
    [name, ink] = [l.name, inkOf(l)];
    label = d === day ? 'Next, in' : m.over ? "That's it for today. Next:" : off ? `No school: ${off}. Next:` : 'Next';
    note = `${d === day ? '' : `${dayLabel(d, day)}, `}${clock(l.start)}${l.room ? `, ${l.room}` : ''}`;
  } else note = 'Nothing coming up';
  const left = until ? until.getTime() - now.getTime() : 0;
  const soon = until && left < 20 * 3_600_000;
  return (
    <div className="flex flex-col items-center py-2 text-center">
      <Ring at={from && until ? (now.getTime() - from.getTime()) / (until.getTime() - from.getTime()) : 0} color={ink} size={236}>
        <span className="block text-sm text-balance text-muted">{label}</span>
        {soon && <span role="timer" className="my-1 block text-4xl font-semibold tracking-tight tabular-nums">{leftText(left)}</span>}
        <span className={cx('block truncate font-semibold', soon ? 'text-lg' : 'my-1 text-2xl')}>{name}</span>
        <span className="mx-auto block max-w-40 text-sm text-balance text-muted">{note}</span>
      </Ring>
    </div>
  );
}

function Day({ q, all, onEdit }: { q: ClassQuery; all: Lesson[]; onEdit: (id: string) => void }) {
  const t = termOf(terms.use());
  const now = useNow(20_000);
  const today = dayOf(now);
  const mins = now.getHours() * 60 + now.getMinutes();
  const asked = q.kind === 'day' ? q.day : null;
  // Nothing left today? Then open on the next day there's something
  const m = momentAt(now, all, t);
  const first = asked ?? (m.today.length && !m.over ? today : (m.next?.day ?? today));
  const [picked, setPicked] = useState<{ for: number; day: number } | null>(null);
  const day = picked?.for === first ? picked.day : first;
  // The school week around it, with a weekend day only if something's on it
  const sunday = day - dateOf(day).getDay();
  const week = [0, 1, 2, 3, 4, 5, 6].map((d) => sunday + d).filter((d) => ![0, 6].includes(dateOf(d).getDay()) || lessonsOn(d, all, t).length || d === day);
  const list = lessonsOn(day, all, t);
  const letter = letterOn(day, t);
  const off = whyOff(day, t);
  const set = (d: number) => setPicked({ for: first, day: d });
  return (
    <Panel
      title={<>{dayLabel(day, today)}{letter && `, ${letter} day`}</>}
      actions={<><Button size="sm" variant="ghost" aria-label="Week before" onClick={() => set(day - 7)}>‹</Button><Button size="sm" variant="ghost" aria-label="Week after" onClick={() => set(day + 7)}>›</Button></>}
    >
      <div role="group" aria-label="Choose a day" className="mb-4 flex gap-1.5">
        {week.map((d) => (
          <button key={d} type="button" aria-pressed={d === day} onClick={() => set(d)} className={cx('min-w-0 flex-1 rounded-xl border py-1.5 text-center transition', d === day ? 'border-accent/50 bg-accent-soft' : 'border-transparent hover:bg-surface-2')}>
            <span className="block text-xs text-muted">{dateOf(d).toLocaleDateString(LOCALE, { weekday: 'short' })}</span>
            <span className={cx('block font-semibold tabular-nums', d === today && 'text-accent')}>{dateOf(d).getDate()}</span>
          </button>
        ))}
      </div>
      {list.length ? (
        <ul className="space-y-2">
          <AnimatePresence initial={false} mode="popLayout">
            {list.map((l) => {
              const on = day === today && l.start <= mins && l.end > mins;
              const done = day < today || (day === today && l.end <= mins);
              return (
                <motion.li layout key={l.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={SPRING}>
                  <button type="button" onClick={() => onEdit(l.id)} aria-label={`${l.name}, ${clock(l.start)} to ${clock(l.end)}. Change it`} className={cx('relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border px-4 py-3 text-left transition hover:border-accent/50', on ? 'border-accent/50 bg-accent-soft' : 'border-line bg-surface-2/60', done && 'opacity-55')}>
                    <span aria-hidden className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: inkOf(l) }} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{l.name}</span><span className="block truncate text-sm text-muted">{[l.room, on && 'Now'].filter(Boolean).join(' · ') || ' '}</span></span>
                    <span className="shrink-0 text-right text-sm tabular-nums"><span className="block">{clock(l.start)}</span><span className="block text-muted">{clock(l.end)}</span></span>
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      ) : <p className="py-6 text-center text-muted">{off ? `No school: ${off}` : 'No classes'}</p>}
      {[0, 6].includes(dateOf(day).getDay()) ? null : off ? (
        <p className="mt-3 text-center"><Button size="sm" variant="ghost" onClick={() => setTerm({ ...t, on: [...t.on, day] })}>There is school that day</Button></p>
      ) : list.length > 0 && day >= today && (
        <p className="mt-3 text-center"><Button size="sm" variant="ghost" onClick={() => setTerm({ ...t, off: [...t.off, [day, day]], on: t.on.filter((x) => x !== day) })}>No school that day</Button></p>
      )}
    </Panel>
  );
}
const setTerm = (t: Term) => terms.set([t]);

function Editor({ was, all, onDone }: { was?: Lesson; all: Lesson[]; onDone: () => void }) {
  const last = [...all].sort((a, b) => a.end - b.end).at(-1);
  // A new one starts where the last one left off, with the same length and days
  const start0 = was?.start ?? (last ? Math.min(last.end + 5, 1380) : 480);
  const [name, setName] = useState(was?.name ?? '');
  const [room, setRoom] = useState(was?.room ?? '');
  const [start, setStart] = useState(start0);
  const [end, setEnd] = useState(was?.end ?? Math.min(start0 + (last ? last.end - last.start : 50), 1439));
  const [days, setDays] = useState(was?.days ?? last?.days ?? [1, 2, 3, 4, 5]);
  const [letter, setLetter] = useState<'A' | 'B' | ''>(was?.letter ?? '');
  const ab = !!termOf(terms.use()).ab;
  const ready = name.trim() && end > start && days.length;
  const save = (more: boolean) => {
    if (!ready) return;
    const l: Lesson = { id: was?.id ?? crypto.randomUUID(), name: name.trim(), ...(room.trim() && { room: room.trim() }), start, end, days, ...(letter && { letter }) };
    lessons.set(was ? all.map((x) => (x.id === was.id ? l : x)) : [...all, l]);
    if (!more) onDone();
  };
  const time = (label: string, value: number, set: (m: number) => void) => <TextField label={label} type="time" value={toBox(value)} onChange={(e) => { const v = fromBox(e.target.value); if (v !== null) set(v); }} />;
  return (
    <Panel title={was ? 'Change this class' : 'New class'}>
      <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), save(false))}>
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
          <TextField label="Class" autoFocus={!was} value={name} maxLength={40} placeholder="Biology" onChange={(e) => setName(e.target.value)} />
          <TextField label="Room" value={room} maxLength={24} placeholder="204" onChange={(e) => setRoom(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {time('Starts', start, (m) => (setStart(m), m + (end - start) > m && setEnd(Math.min(1439, m + (end - start)))))}
          {time('Ends', end, setEnd)}
        </div>
        {end <= start && <p role="alert" className="text-sm text-warn">It has to end after it starts.</p>}
        <DayPicker label="Days" value={days} onChange={setDays} />
        {ab && <Segmented size="sm" label="Which days it's on" value={letter} onChange={setLetter} options={[{ value: '', label: 'Every day' }, { value: 'A', label: 'A days' }, { value: 'B', label: 'B days' }]} />}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" disabled={!ready}>Save</Button>
          {!was && <Button disabled={!ready} onClick={() => save(true)}>Save and add another</Button>}
          <Button variant="ghost" onClick={onDone}>Cancel</Button>
          {was && <Button variant="ghost" className="ml-auto text-bad!" onClick={() => (lessons.set(all.filter((x) => x.id !== was.id)), onDone())}>Delete</Button>}
        </div>
      </form>
    </Panel>
  );
}

/** Breaks, and schools with A and B days. */
function DaysOff({ all }: { all: Lesson[] }) {
  const t = termOf(terms.use());
  const today = dayOf(new Date());
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const read = (v: string) => (/^\d{4}-\d\d-\d\d$/.test(v) ? Math.round(Date.parse(`${v}T00:00:00Z`) / 86_400_000) : null);
  const [a, b] = [read(from), read(to) ?? read(from)];
  const ready = a !== null && b !== null && b >= a;
  const say = (d: number) => dateOf(d).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' });
  const letter = letterOn(today, t);
  const schoolDay = ![0, 6].includes(new Date().getDay()) && !whyOff(today, t);
  const on = (l: 'A' | 'B' | null) => setTerm({ ...t, ab: l && { day: today, letter: l } });
  if (!all.length) return null;
  return (
    <Panel title="Breaks and A/B days">
      <p className="text-sm text-muted">{by('Federal holidays', 'Bank holidays')} are already days off. Add your school's breaks and they'll be skipped too.</p>
      {t.off.filter(([, z]) => z >= today).length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {t.off.filter(([, z]) => z >= today).sort((x, y) => x[0] - y[0]).map((r) => (
            <li key={r.join()} className="flex items-center gap-2 rounded-full border border-line bg-surface-2/60 py-1 pr-1 pl-3 text-sm">{say(r[0])}{r[1] !== r[0] && ` to ${say(r[1])}`}<button type="button" aria-label={`Remove the break from ${say(r[0])}`} onClick={() => setTerm({ ...t, off: t.off.filter((x) => x !== r) })} className="size-7 rounded-full text-muted hover:bg-surface hover:text-fg">×</button></li>
          ))}
        </ul>
      )}
      <form className="mt-3 grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); if (!ready) return; setTerm({ ...t, off: [...t.off, [a, b]] }); setFrom(''); setTo(''); }}>
        <TextField label="First day off" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="Last day off" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        <Button type="submit" className="col-span-2 sm:col-span-1" disabled={!ready}>Add break</Button>
      </form>
      <div className="mt-5 border-t border-line pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">{t.ab ? `${letter ? `Today is ${letter === 'A' ? 'an A' : 'a B'} day` : 'A and B days take turns'}` : 'Does your school take turns between A and B days?'}</p>
          <span className="flex gap-2">
            {(!t.ab || schoolDay) && (['A', 'B'] as const).map((l) => <Button key={l} size="sm" variant={letter === l ? 'soft' : 'secondary'} aria-pressed={letter === l} onClick={() => on(l)}>Today is {l}</Button>)}
            {t.ab && <Button size="sm" variant="ghost" onClick={() => on(null)}>Turn off</Button>}
          </span>
        </div>
        {t.ab && <p className="mt-2 text-sm text-muted">Tap a class to choose which kind of day it's on. Weekends and days off don't use one up.</p>}
      </div>
    </Panel>
  );
}
