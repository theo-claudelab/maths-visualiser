import { motion } from 'motion/react';
import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { dayOf, log } from '@/core/log';
import { LOCALE, say } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { CheckIcon } from '@/core/ui/icons';
import { SPRING_SNAPPY } from '@/core/ui/motion';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { sparkle } from '@/core/ui/sparkle';
import { isPinned, togglePin, usePins } from '@/start/pins';
import { practiceQuestion, rounds } from '@/topics/practice/logic/practice';
import { standings } from '@/topics/progress/logic/progress';
import { makePlan, planQuestion, plans, roundFor, schedule, taskName, title } from '../logic/plan';
import type { Plan, PlanQuery, Sitting } from '../logic/plan';

const dateOf = (day: number, o: Intl.DateTimeFormatOptions) => new Date(day * 86_400_000).toLocaleDateString(LOCALE, { ...o, timeZone: 'UTC' });
const shortDay = (day: number) => `${dateOf(day, { weekday: 'short' })} ${dateOf(day, { day: 'numeric' })}`;
const away = (n: number) => (n < 0 ? 'done' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

export function PlanScene({ problem: q }: { problem: PlanQuery }) {
  const all = plans.use();
  const today = dayOf(useNow(60_000));
  if (q.kind === 'all') return <All all={all} today={today} />;
  const saved = all.find((p) => p.subject === q.subject);
  if (q.kind === 'saved') return saved ? <One p={saved} today={today} /> : <All all={all} today={today} missing={q.subject} />;
  if (saved && (q.date === null || q.date === saved.test)) return <One p={saved} today={today} />;
  return q.date === null ? <When subject={q.subject} what={q.what} today={today} /> : <Offer q={{ ...q, date: q.date }} today={today} replaces={saved} />;
}

/** The days, before it's been started. */
function Offer({ q, today, replaces }: { q: { subject: string; what: string; date: number }; today: number; replaces?: Plan }) {
  const ask = useAsk();
  const how = standings(log.get(), new Date());
  const p = makePlan(q, today, (id) => how.find((s) => s.topic === id)?.share ?? 0.5);
  const pinsNow = usePins();
  const start = () => {
    plans.set([p, ...plans.get().filter((x) => x.subject !== p.subject)]);
    if (!isPinned(pinsNow, planQuestion(p))) togglePin(planQuestion(p));
    ask(planQuestion(p));
  };
  return (
    <AnswerLayout>
      <Top p={p} today={today} />
      <div className="text-center">
        <Button variant="primary" onClick={start}>{replaces ? 'Use this plan instead' : 'Start this plan'}</Button>
        <p className="mt-2 text-xs text-muted">It goes on your start page, with what to do each day.</p>
      </div>
      <Days p={p} list={schedule(p, [], today)} today={today} />
    </AnswerLayout>
  );
}

function When({ subject, what, today }: { subject: string; what: string; today: number }) {
  const ask = useAsk();
  const iso = (day: number) => new Date(day * 86_400_000).toISOString().slice(0, 10);
  return (
    <AnswerLayout>
      <Panel className="py-8! text-center">
        <h2 className="text-2xl font-semibold">When is your {title(subject)} {what}?</h2>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {[1, 2, 3, 4, 5, 7, 14].map((n) => <Button key={n} onClick={() => ask(`${subject} ${what} ${n === 1 ? 'tomorrow' : `in ${n} days`}`)}>{n === 1 ? 'Tomorrow' : n < 7 ? dateOf(today + n, { weekday: 'long' }) : `In ${n / 7} week${n > 7 ? 's' : ''}`}</Button>)}
        </div>
        <label className="mt-5 inline-flex items-center gap-2 text-sm text-muted">Another day <input type="date" min={iso(today)} max={iso(today + 365)} onChange={(e) => e.target.value && ask(`${subject} ${what} on ${e.target.value}`)} className="h-10 rounded-xl border border-line bg-surface px-3 text-fg" /></label>
      </Panel>
    </AnswerLayout>
  );
}

function Top({ p, today, done = 0 }: { p: Plan; today: number; done?: number }) {
  const share = p.tasks.length ? done / p.tasks.length : 0;
  return (
    <div className="flex items-center justify-center gap-5 py-2">
      <svg viewBox="0 0 80 80" className="size-20 shrink-0 -rotate-90" role="img" aria-label={`${done} of ${p.tasks.length} sessions done`}>
        <circle cx="40" cy="40" r="34" fill="none" stroke="var(--line)" strokeWidth="7" />
        <motion.circle cx="40" cy="40" r="34" fill="none" stroke="var(--good)" strokeWidth="7" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: share }} style={{ opacity: share ? 1 : 0 }} transition={{ duration: 0.8 }} />
        <text x="40" y="47" textAnchor="middle" fontSize="20" fontWeight="600" fill="var(--fg)" transform="rotate(90 40 40)">{done}/{p.tasks.length}</text>
      </svg>
      <div className="min-w-0">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title(p.subject)} {p.what}</h2>
        <p className="mt-1 text-sm text-muted">{dateOf(p.test, { weekday: 'long', month: 'long', day: 'numeric' })}, {away(p.test - today)}</p>
      </div>
    </div>
  );
}

function One({ p, today }: { p: Plan; today: number }) {
  const ask = useAsk();
  const list = schedule(p, rounds.use(), today);
  const [sure, setSure] = useState(false);
  const done = list.filter((s) => s.done).length;
  const now = list.filter((s) => s.day === today && !s.done);
  const next = list.find((s) => !s.done);
  const tick = (s: Sitting, el: Element) => {
    const ticked = { ...p.ticked };
    if (s.i in ticked) delete ticked[s.i];
    else if (s.done) return;
    else (ticked[s.i] = today), sparkle(el as HTMLElement);
    plans.set(plans.get().map((x) => (x.id === p.id ? { ...x, ticked } : x)));
  };
  return (
    <AnswerLayout>
      <Top p={p} today={today} done={done} />
      {p.test < today ? (
        <Panel className="text-center"><p className="font-medium">That one's over. Hope it went well.</p></Panel>
      ) : now.length ? (
        now.map((s) => {
          const round = roundFor(s.task, p);
          return (
            <div key={s.i} className="rounded-3xl border border-accent/50 bg-accent-soft p-5 text-center">
              <p className="text-sm text-muted">Today</p>
              <p className="mt-1 text-xl font-semibold text-balance">{taskName(s.task)}</p>
              {round ? <Button variant="primary" className="mt-4" onClick={() => ask(practiceQuestion(round))}>Start, ten questions</Button> : <Button variant="primary" className="mt-4" onClick={(e) => tick(s, e.currentTarget)}>Done</Button>}
            </div>
          );
        })
      ) : (
        <Panel className="text-center"><p className="flex items-center justify-center gap-2 font-medium"><CheckIcon size={18} className="ink text-good" /> {next ? "That's today done" : "That's everything done"}</p>{next && <p className="mt-1 text-sm text-muted">{dateOf(next.day, { weekday: 'long' })}: {taskName(next.task)}</p>}</Panel>
      )}
      <Days p={p} list={list} today={today} tick={tick} />
      <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
        {sure ? (
          <>
            <span className="text-muted">Remove this plan?</span>
            <Button size="sm" onClick={() => { plans.set(plans.get().filter((x) => x.id !== p.id)); ask('my study plan'); }}>Remove</Button>
            <Button size="sm" variant="ghost" onClick={() => setSure(false)}>Keep it</Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setSure(true)}>Remove this plan</Button>
        )}
      </div>
    </AnswerLayout>
  );
}

function Days({ p, list, today, tick }: { p: Plan; list: Sitting[]; today: number; tick?: (s: Sitting, el: Element) => void }) {
  return (
    <Panel title="Day by day">
      <ol className="trickle">
        {list.map((s, k) => (
          <li key={s.i} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
            <span className={cx('w-20 shrink-0 text-sm', s.day === today ? 'font-semibold text-accent' : 'text-muted')}>{list[k - 1]?.day === s.day ? '' : s.day === today ? 'Today' : s.day === today + 1 ? 'Tomorrow' : shortDay(s.day)}</span>
            <span className={cx('min-w-0 flex-1', s.done && 'text-muted line-through')}>{say(taskName(s.task))}</span>
            {tick && (
              <motion.button type="button" role="checkbox" aria-checked={s.done} aria-label={taskName(s.task)} whileTap={{ scale: 0.8 }} transition={SPRING_SNAPPY} onClick={(e) => tick(s, e.currentTarget)} className="flex size-10 items-center justify-center">
                <span className={cx('flex size-6 items-center justify-center rounded-full border-2', s.done ? 'border-good bg-good text-bg' : 'border-line')}>{s.done && <CheckIcon size={14} className="ink" />}</span>
              </motion.button>
            )}
          </li>
        ))}
        <li className="flex items-center gap-3 py-2.5"><span className="w-20 shrink-0 text-sm text-muted">{shortDay(p.test)}</span><span className="font-semibold">{title(p.subject)} {p.what}</span></li>
      </ol>
    </Panel>
  );
}

function All({ all, today, missing }: { all: Plan[]; today: number; missing?: string }) {
  const ask = useAsk();
  const done = rounds.use();
  return (
    <AnswerLayout>
      <div className="py-2 text-center">
        <h2 className="text-2xl font-semibold">{missing ? `No ${title(missing)} plan yet` : all.length ? 'Your study plans' : 'Got a test coming up?'}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Type what it's on and when, like “algebra test Friday”. You get a short session for each day, weakest topics first.</p>
      </div>
      {all.map((p) => {
        const list = schedule(p, done, today);
        return (
          <button key={p.id} type="button" onClick={() => ask(planQuestion(p))} className="w-full rounded-2xl border border-line bg-surface/80 px-4 py-3 text-left hover:border-accent/50">
            <span className="font-medium">{title(p.subject)} {p.what}</span>
            <span className="block text-sm text-muted">{p.test < today ? 'Over' : `${title(away(p.test - today))}, ${list.filter((s) => s.done).length} of ${list.length} sessions done`}</span>
          </button>
        );
      })}
      <div className="flex flex-wrap justify-center gap-2">{['Algebra', 'Geometry', 'Calculus', 'Chemistry', 'Biology', 'Physics', 'History', 'Spanish'].map((s) => <Button key={s} size="sm" onClick={() => ask(`${s.toLowerCase()} test`)}>{s} test</Button>)}</div>
    </AnswerLayout>
  );
}
