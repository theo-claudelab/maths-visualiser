import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useAsk, useEnter } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { dateOf, dayOf } from '@/core/log';
import { LOCALE } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { TextField } from '@/core/ui/fields';
import { CheckIcon } from '@/core/ui/icons';
import { SPRING, SPRING_SNAPPY } from '@/core/ui/motion';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { dayLabel, inkOf, lessons } from '@/topics/classes/logic/classes';
import { play } from '@/topics/eggs/logic/effects';
import { Nudge } from '@/topics/reminders/components/Nudge';
import { addHomework, byDue, classFor, finish, homework, leftToDo, nextDayOf, readHomework, whenDue } from '../logic/homework';
import type { Homework, HomeworkQuery } from '../logic/homework';

export function HomeworkScene({ problem: p }: { problem: HomeworkQuery }) {
  const all = homework.use();
  const today = dayOf(useNow(60_000));
  const left = leftToDo(all);
  const soon = left.filter((h) => h.due !== null && h.due <= today + 1).length;
  const done = all.filter((h) => h.done !== null).sort((a, b) => b.done! - a.done!).slice(0, 12);
  const groups = [...new Set(left.map((h) => whenDue(h.due, today)))];
  return (
    <AnswerLayout>
      {p.kind === 'new' ? <New key={p.text} q={p} today={today} /> : (
        <>
          <div className="py-2 text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-balance">{!all.length ? 'Homework' : !left.length ? 'All done' : soon ? `${soon} due by tomorrow` : `${left.length} to do`}</h2>
            <p className="mt-1.5 text-sm text-muted">{!all.length ? 'Type it in the box any time, like “math worksheet due Friday”.' : !left.length ? 'Nothing left to hand in.' : soon && left.length > soon ? `${left.length - soon} more after that` : 'Check things off as you finish them'}</p>
          </div>
          <Quick today={today} />
        </>
      )}
      {groups.map((g) => (
        <section key={g}>
          <h3 className={cx('mb-2 px-1 text-xs font-semibold tracking-wider uppercase', g === 'Overdue' ? 'text-bad' : 'text-muted')}>{g}</h3>
          <ul className="space-y-2"><AnimatePresence initial={false}>{left.filter((h) => whenDue(h.due, today) === g).sort(byDue).map((h) => <Row key={h.id} h={h} today={today} last={left.length === 1} />)}</AnimatePresence></ul>
        </section>
      ))}
      {left.length > 0 && <Nudge kind="homework" />}
      {p.kind === 'list' && done.length > 0 && (
        <details className="rounded-3xl border border-line bg-surface/80 p-4 backdrop-blur">
          <summary className="cursor-pointer text-sm text-muted">Finished lately ({done.length})</summary>
          <ul className="mt-3 space-y-2">{done.map((h) => <Row key={h.id} h={h} today={today} />)}</ul>
        </details>
      )}
    </AnswerLayout>
  );
}

export function Row({ h, today, last }: { h: Homework; today: number; last?: boolean }) {
  const ask = useAsk();
  const [sure, setSure] = useState(false);
  const on = h.done !== null;
  // Ticked first, then it goes: otherwise it's gone before you've seen it
  const [going, setGoing] = useState(false);
  const press = () => {
    if (going) return;
    if (on) return finish(h.id, today);
    setGoing(true);
    if (last) play('party');
    setTimeout(() => finish(h.id, today), 420);
  };
  const ticked = on || going;
  return (
    <motion.li layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 60 }} transition={SPRING} className={cx('flex items-center gap-3 rounded-2xl border bg-surface/80 p-2.5 pr-1.5 backdrop-blur transition-colors', ticked ? 'border-good/40' : 'border-line')}>
      <button type="button" onClick={press} aria-pressed={ticked} aria-label={`${h.text}, finished`} className={cx('grid size-11 shrink-0 place-items-center rounded-xl border-2 transition-colors', ticked ? 'border-good bg-good-soft text-good' : 'border-line bg-surface-2 hover:border-accent/60')}>
        {ticked && <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={SPRING_SNAPPY}><CheckIcon size={24} className="ink" strokeWidth={2.6} /></motion.span>}
      </button>
      <span className="min-w-0 flex-1">
        <span className={cx('block font-medium break-words', ticked && 'text-muted line-through')}>{h.text}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
          {h.due !== null && <span className={cx(!ticked && h.due < today && 'text-bad', !ticked && h.due === today && 'text-warn')}>{h.due < today ? dateOf(h.due).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' }) : dayLabel(h.due, today)}</span>}
          {h.klass && <button type="button" onClick={() => ask(`when is ${h.klass}`)} className="inline-flex items-center gap-1.5 hover:text-fg"><span aria-hidden className="size-2 rounded-full" style={{ background: inkOf({ name: h.klass }) }} />{h.klass}</button>}
        </span>
      </span>
      <Button size="sm" variant="ghost" aria-label={`Delete ${h.text}`} onBlur={() => setSure(false)} onClick={() => (sure ? homework.set(homework.get().filter((x) => x.id !== h.id)) : setSure(true))}>{sure ? 'Sure?' : '✕'}</Button>
    </motion.li>
  );
}

function Days({ text, value, onChange, today }: { text: string; value: number | null; onChange: (d: number | null) => void; today: number }) {
  const klass = classFor(text, lessons.use());
  const next = klass && nextDayOf(klass.name, today);
  const days = [today, 1, 2, 3, 4, 5, 6].map((d, i) => (i ? today + d : d));
  return (
    <div role="group" aria-label="Due" className="flex flex-wrap justify-center gap-1.5">
      {next && <Chip active={value === next} onClick={() => onChange(next)}>Next {klass.name}</Chip>}
      {days.filter((d) => d !== next).map((d) => <Chip key={d} active={value === d} onClick={() => onChange(d)}>{dayLabel(d, today)}</Chip>)}
      <Chip active={value === null} onClick={() => onChange(null)}>Whenever</Chip>
    </div>
  );
}
function New({ q, today }: { q: Extract<HomeworkQuery, { kind: 'new' }>; today: number }) {
  const ask = useAsk();
  const klass = classFor(q.text);
  const guess = q.due ?? (klass ? nextDayOf(klass.name, today) : null) ?? today + 1;
  const [picked, setPicked] = useState<number | null | undefined>(undefined);
  const due = picked === undefined ? guess : picked;
  const add = () => (addHomework(q.text, due), ask('my homework'));
  useEnter(add);
  return (
    <Panel className="py-7! text-center">
      <p aria-hidden className="text-4xl">✏️</p>
      <h2 className="mt-2 text-2xl font-semibold break-words first-letter:uppercase">{q.text}</h2>
      <p className="mt-1 mb-5 text-sm text-muted">{due === null ? 'No due date' : `Due ${dayLabel(due, today).replace(/^To/, 'to')}`}{klass && `, for ${klass.name}`}</p>
      <Days text={q.text} value={due} onChange={setPicked} today={today} />
      <Button variant="primary" className="mt-5" onClick={add}>Add to my homework</Button>
    </Panel>
  );
}
function Quick({ today }: { today: number }) {
  const [text, setText] = useState('');
  const read = readHomework(text) ?? readHomework(`homework ${text}`);
  const q = read?.kind === 'new' ? read : text.trim() ? { text: text.trim(), due: undefined } : null;
  const klass = q && classFor(q.text);
  const [picked, setPicked] = useState<number | null | undefined>(undefined);
  const due = picked !== undefined ? picked : (q?.due ?? (klass ? nextDayOf(klass.name, today) : null) ?? today + 1);
  return (
    <Panel>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!q) return; addHomework(q.text, due); setText(''); setPicked(undefined); }}>
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1"><TextField label="Add something" value={text} maxLength={140} placeholder="Math worksheet due Friday" onChange={(e) => setText(e.target.value)} /></div>
          <Button type="submit" variant="primary" className="h-11!" disabled={!q}>Add</Button>
        </div>
        <AnimatePresence initial={false}>{q && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><Days text={q.text} value={due} onChange={setPicked} today={today} /></motion.div>}</AnimatePresence>
      </form>
    </Panel>
  );
}
