import { useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useAsk } from '@/core/ask';
import { useOff } from '@/core/features';
import { useNow } from '@/core/live/useNow';
import { useRefresh } from '@/core/live/useRefresh';
import { useRemote } from '@/core/live/useRemote';
import { dateOf, dayOf } from '@/core/log';
import { LOCALE, by, uk } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { TextField } from '@/core/ui/fields';
import { useStoredState } from '@/core/ui/hooks';
import { CheckIcon } from '@/core/ui/icons';
import { SPRING_SNAPPY } from '@/core/ui/motion';
import { Button, Chip, cx } from '@/core/ui/primitives';
import { clock, dayLabel, inkOf, leftText, lessons, momentAt, termOf, terms, timeOn, whyOff } from '@/topics/classes/logic/classes';
import { play } from '@/topics/eggs/logic/effects';
import { decks, dueCount } from '@/topics/flashcards/logic/flashcards';
import { habits, iconFor, isDone, isDue, toggle } from '@/topics/habits/logic/habits';
import { Row } from '@/topics/homework/components/HomeworkScene';
import { homework, leftToDo } from '@/topics/homework/logic/homework';
import { planQuestion, plans, schedule, taskName, title } from '@/topics/plan/logic/plan';
import { rounds } from '@/topics/practice/logic/practice';
import { coming } from '@/topics/season/logic/calendar';
import { cash, limits, spent, startOf, between, total } from '@/topics/spending/logic/spending';
import { follow, followed, teamsOf } from '@/topics/sports/logic/follow';
import { fetchTeam, findTeams } from '@/topics/sports/logic/sports';
import type { Team } from '@/topics/sports/logic/sports';
import { price } from '@/topics/stocks/logic/stocks';
import { sums, tradedOn } from '@/topics/stocks/tape/portfolio';
import { useTape } from '@/topics/stocks/tape/useTape';
import { dress, feelOf, feels } from '@/topics/wear/logic/wear';
import { Whereabouts } from '@/topics/weather/components/Whereabouts';
import { useSpot } from '@/topics/weather/logic/spot';
import { describe, fetchWeather } from '@/topics/weather/logic/weather';
import { greeting, rainText } from '../logic/day';

export function DayScene() {
  const now = useNow(30_000);
  const today = dayOf(now);
  const off = useOff();
  const on = (f: string) => !off.includes(f);
  return (
    <AnswerLayout>
      <div className="py-2 text-center">
        <p className="text-sm text-muted">{now.toLocaleDateString(LOCALE, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h2 className="mt-1 text-4xl font-semibold tracking-tight">{greeting(now.getHours())}</h2>
      </div>
      {on('weather') && <Weather />}
      <Classes />
      <Due today={today} />
      <Tests today={today} />
      <Habits today={today} />
      <Cards now={now} />
      {on('sports') && <Games today={today} />}
      {on('stocks') && on('tape') && <Stocks />}
      <Money today={today} />
      {now.getDay() === 0 && <Recap />}
      <Soon now={now} />
      <Setup sports={on('sports')} />
    </AnswerLayout>
  );
}

/** One thing about the day. The heading goes to the whole page for it. */
function Box({ name, q, children }: { name: string; q: string; children: ReactNode }) {
  const ask = useAsk();
  return (
    <section className="rounded-3xl border border-line bg-surface/80 p-4 backdrop-blur sm:p-5">
      <h3><button type="button" onClick={() => ask(q)} className="mb-2.5 flex w-full items-center justify-between text-xs font-semibold tracking-wider text-muted uppercase hover:text-accent">{name}<span aria-hidden className="text-base leading-none">›</span></button></h3>
      {children}
    </section>
  );
}

const hourName = (t: string) => new Date(t).toLocaleTimeString(LOCALE, { hour: 'numeric' });
function Weather() {
  const ask = useAsk();
  const { spot, key, guessed } = useSpot();
  const w = useRemote(`weather:${key}`, (s) => fetchWeather(spot, s), 0);
  useRefresh(w.retry, 15);
  const [f] = useStoredState('temp-f', !uk);
  const feel = feelOf(feels.use());
  if (!w.data) return w.error ? <Box name="Weather" q="weather"><div className="flex items-center justify-between gap-3"><p className="text-sm text-muted">Can't get the forecast right now</p><Button size="sm" onClick={w.retry}>Try again</Button></div></Box> : <div aria-hidden className="shimmer h-32 rounded-3xl!" />;
  const deg = (c: number) => `${Math.round(f ? (c * 9) / 5 + 32 : c)}°`.replace('-', '−');
  const [icon, text] = describe(w.data.now.code, w.data.now.day);
  const d = w.data.days[0];
  return (
    <>
      <Box name={`Weather in ${w.data.at.name === 'Your location' ? 'your area' : w.data.at.name}`} q="weather">
        <div className="flex items-center gap-4">
          <span aria-hidden className="text-5xl">{icon}</span>
          <p className="min-w-0 flex-1"><span className="text-3xl font-semibold tabular-nums">{deg(w.data.now.temp)}</span><span className="ml-2 text-sm text-muted">{deg(d.min)} to {deg(d.max)}</span><span className="block text-sm">{text}. {rainText(w.data, hourName) ?? 'No rain expected today'}</span></p>
        </div>
        <button type="button" onClick={() => ask('what should I wear')} className="mt-3 w-full rounded-2xl bg-accent-soft px-4 py-2.5 text-left text-sm text-accent">👕 {dress(w.data, 0, feel).says}</button>
      </Box>
      {guessed && <Whereabouts />}
    </>
  );
}

function Classes() {
  const all = lessons.use();
  const t = termOf(terms.use());
  const now = useNow();
  if (!all.length) return null;
  const today = dayOf(now);
  const m = momentAt(now, all, t);
  const off = whyOff(today, t);
  const next = m.next;
  if (!m.today.length && !next) return null;
  const row = (label: string, l: { name: string; room?: string }, more: string, left?: number) => (
    <div className="flex items-center gap-3 py-1.5"><span aria-hidden className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: inkOf(l) }} /><span className="min-w-0 flex-1"><span className="block text-xs text-muted">{label}</span><span className="block truncate font-medium">{l.name}{l.room && <span className="font-normal text-muted">, {l.room}</span>}</span></span><span className="shrink-0 text-right text-sm tabular-nums">{left !== undefined ? <span className="text-lg font-semibold">{leftText(left)}</span> : more}</span></div>
  );
  return (
    <Box name={by('Classes', 'Lessons')} q={by('class schedule', 'school timetable')}>
      {m.now && row('Now, ends in', m.now, '', timeOn(today, m.now.end).getTime() - now.getTime())}
      {next && (next.day === today || !m.now) && row(next.day === today ? 'Next' : m.over ? "That's it for today. Next" : off ? `No school today: ${off}. Next` : 'Next', next.lesson, next.day === today ? clock(next.lesson.start) : `${dayLabel(next.day, today)}, ${clock(next.lesson.start)}`)}
      {m.today.length > 0 && !m.over && <p className="mt-1.5 text-sm text-muted">{m.today.length} today. Out at {clock(Math.max(...m.today.map((l) => l.end)))}.</p>}
    </Box>
  );
}

function Due({ today }: { today: number }) {
  const left = leftToDo(homework.use());
  // As many as are due soon, or else just the next one
  const soon = left.filter((h) => h.due !== null && h.due <= today + 2);
  const list = soon.length ? soon.slice(0, 5) : left.slice(0, 1);
  if (!list.length) return null;
  return <Box name={`Homework, ${left.length} to do`} q="my homework"><ul className="space-y-2"><AnimatePresence initial={false}>{list.map((h) => <Row key={h.id} h={h} today={today} last={left.length === 1} />)}</AnimatePresence></ul></Box>;
}
function Recap() {
  const ask = useAsk();
  return <button type="button" onClick={() => ask('my week')} className="flex w-full items-center gap-3 rounded-3xl border border-accent/40 bg-accent-soft p-4 text-left backdrop-blur hover:border-accent"><span aria-hidden className="text-2xl">🗓️</span><span className="min-w-0 flex-1"><span className="block font-medium">Your week is ready</span><span className="block text-sm text-muted">Streaks, study time and how your teams did</span></span><span aria-hidden className="text-muted">›</span></button>;
}

function Tests({ today }: { today: number }) {
  const ask = useAsk();
  const done = rounds.use();
  const list = plans.use().filter((p) => p.test >= today).sort((a, b) => a.test - b.test).slice(0, 4);
  if (!list.length) return null;
  return (
    <Box name="Tests" q={planQuestion(list[0])}>
      <ul className="divide-y divide-line">
        {list.map((p) => {
          const left = p.test - today;
          const task = schedule(p, done, today).find((s) => !s.done && s.day <= today);
          return <li key={p.id}><button type="button" onClick={() => ask(planQuestion(p))} className="flex w-full items-center justify-between gap-3 py-2 text-left"><span className="min-w-0"><span className="block truncate font-medium">{title(p.subject)} {p.what}</span><span className="block truncate text-sm text-muted">{left === 0 ? 'Good luck!' : task ? `Today: ${taskName(task.task)}` : 'Done for today'}</span></span><span className={cx('shrink-0 text-sm font-medium', left <= 2 && 'text-warn')}>{left === 0 ? 'Today' : left === 1 ? 'Tomorrow' : `${left} days`}</span></button></li>;
        })}
      </ul>
    </Box>
  );
}

function Habits({ today }: { today: number }) {
  const all = habits.use();
  const due = all.filter((h) => isDue(h, today));
  if (!due.length) return null;
  const left = due.filter((h) => !isDone(h, today)).length;
  return (
    <Box name={left ? `Habits, ${left} to go` : 'Habits, all done'} q="my habits">
      <ul className="flex flex-wrap gap-2">
        {due.map((h) => {
          const on = isDone(h, today);
          return <li key={h.id}><motion.button type="button" whileTap={{ scale: 0.94 }} transition={SPRING_SNAPPY} aria-pressed={on} onClick={() => { if (!on && left === 1) play('party'); toggle(h.id, today); }} className={cx('flex h-11 items-center gap-2 rounded-full border px-4 text-sm transition-colors', on ? 'border-good/50 bg-good-soft text-good' : 'border-line bg-surface-2/60')}><span aria-hidden>{on ? <CheckIcon size={17} className="ink" strokeWidth={2.6} /> : iconFor(h.name)}</span>{h.name}</motion.button></li>;
        })}
      </ul>
    </Box>
  );
}

function Cards({ now }: { now: Date }) {
  const ask = useAsk();
  const n = dueCount(decks.use(), now);
  return n ? <Box name="Flashcards" q="flashcards"><div className="flex items-center justify-between gap-3"><p><b className="text-2xl font-semibold tabular-nums">{n}</b> to go over</p><Button variant="primary" onClick={() => ask('daily review')}>Review</Button></div></Box> : null;
}

function Games({ today }: { today: number }) {
  const list = teamsOf(followed.use());
  const [adding, setAdding] = useState(false);
  if (!list.length) return null;
  return (
    <Box name="Your teams" q={`${list[0].name} game`}>
      <ul className="divide-y divide-line">{list.map((t) => <Game key={t.id} t={t} today={today} editing={adding} />)}</ul>
      {adding && <Follow />}
      <p className="mt-1 text-right"><Button size="sm" variant="ghost" onClick={() => setAdding(!adding)}>{adding ? 'Done' : 'Change'}</Button></p>
    </Box>
  );
}
function Game({ t, today, editing }: { t: Team; today: number; editing: boolean }) {
  const ask = useAsk();
  const d = useRemote(`team:${t.id}`, (s) => fetchTeam(t, s), 0);
  useRefresh(d.retry, 5);
  const games = d.data ? [d.data.now, d.data.next, d.data.last].filter((g) => g !== null) : [];
  const g = games.find((x) => x.at !== null && dayOf(new Date(x.at)) === today) ?? d.data?.now ?? d.data?.next ?? d.data?.last ?? null;
  const other = g && (g.home.id === t.id ? `vs ${g.away.name}` : `at ${g.home.name}`);
  const [us, them] = g ? (g.home.id === t.id ? [g.home, g.away] : [g.away, g.home]) : [];
  const day = g?.at ? dayOf(new Date(g.at)) : null;
  const time = g?.at ? new Date(g.at).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' }) : '';
  return (
    <li className="flex items-center gap-3 py-2.5">
      <button type="button" onClick={() => ask(`${t.name} game`)} className="min-w-0 flex-1 text-left"><span className="block truncate font-medium">{t.name}</span><span className="block truncate text-sm text-muted">{d.error ? "Can't get it now" : !d.data ? 'Checking…' : (other ?? 'No games coming up')}</span></button>
      {g && !editing && <span className={cx('shrink-0 text-right text-sm', day === today ? 'font-semibold' : 'text-muted')}>{g.state === 'live' || g.state === 'done' ? <>{us?.score}–{them?.score}<span className="block text-xs font-normal text-muted">{g.state === 'live' ? 'Live' : day === null || day === today ? 'Final' : dateOf(day).toLocaleDateString(LOCALE, { weekday: 'short', month: 'short', day: 'numeric' })}</span></> : day === null ? 'Soon' : day === today ? <>{new Date(g.at!).getHours() >= 17 ? 'Tonight' : 'Today'}<span className="block text-xs font-normal">{time}</span></> : dateOf(day).toLocaleDateString(LOCALE, { weekday: 'short', month: 'short', day: 'numeric' })}</span>}
      {editing && <Button size="sm" onClick={() => follow(t.id, false)}>Remove</Button>}
    </li>
  );
}
function Follow({ onDone }: { onDone?: () => void }) {
  const [text, setText] = useState('');
  const mine = followed.use();
  const found = text.trim().length > 2 ? findTeams(text, new Date().getMonth()).filter((t) => !mine.includes(t.id)).slice(0, 5) : [];
  return (
    <div className="pt-3">
      <TextField label="A team to follow" value={text} placeholder={by('Lakers', 'Arsenal')} onChange={(e) => setText(e.target.value)} />
      <div className="mt-2 flex min-h-8 flex-wrap gap-2">{found.map((t) => <Chip key={t.id} onClick={() => (follow(t.id, true), setText(''), onDone?.())}>+ {t.name}</Chip>)}{text.trim().length > 2 && !found.length && <span className="text-sm text-muted">No team by that name</span>}</div>
    </div>
  );
}

function Stocks() {
  const { link, snap } = useTape(60);
  const [hidden] = useStoredState('tape-hidden', false);
  if (!link || !snap) return null;
  const s = sums(snap.kept.portfolios, snap.prices);
  if (!s.rows.length) return null;
  const ink = s.day > 0 ? 'text-good' : s.day < 0 ? 'text-bad' : '';
  const percent = `${s.moved > 0 ? '▲' : s.moved < 0 ? '▼' : ''} ${Math.abs(s.moved).toFixed(2)}%`;
  return (
    <Box name={`My stocks ${tradedOn(snap.prices)}`} q="my stocks">
      <p className={cx('text-2xl font-semibold tabular-nums', ink)}>{hidden ? percent : `${s.day < 0 ? '−' : '+'}${price(Math.round(Math.abs(s.day) * 100) / 100, 'USD', LOCALE)}`}</p>
      {!hidden && <p className="text-sm text-muted"><span className={ink}>{percent}</span> of {price(s.value, 'USD', LOCALE)}</p>}
    </Box>
  );
}

function Money({ today }: { today: number }) {
  const all = spent.use();
  const limit = limits.use()[0];
  if (!all.length && !limit) return null;
  const every = limit?.every ?? 'week';
  const sum = total(between(all, startOf(today, every), today));
  return (
    <Box name="Spending" q="my spending">
      <p><b className="text-2xl font-semibold tabular-nums">{cash(sum)}</b> <span className="text-sm text-muted">this {every}{limit && (sum > limit.amount ? `, ${cash(sum - limit.amount)} over your limit` : `, ${cash(limit.amount - sum)} left`)}</span></p>
      {limit && <div aria-hidden className="mt-2.5 h-2 overflow-hidden rounded-full bg-line"><div className={cx('h-full rounded-full', sum > limit.amount ? 'bg-bad' : 'bg-accent')} style={{ width: `${Math.min(1, sum / limit.amount) * 100}%` }} /></div>}
    </Box>
  );
}

function Soon({ now }: { now: Date }) {
  const today = dayOf(now);
  const list = coming(now).filter((c) => dayOf(c.date) >= today && dayOf(c.date) <= today + 30).slice(0, 3);
  if (!list.length) return null;
  return <Box name="Coming up" q="coming up"><ul className="space-y-1.5">{list.map((c) => { const n = dayOf(c.date) - today; return <li key={`${c.name}${n}`} className="flex justify-between gap-3"><span className="min-w-0 truncate">{c.name}</span><span className="shrink-0 text-sm text-muted">{n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`}</span></li>; })}</ul></Box>;
}

/** What's missing, offered quietly at the end. */
function Setup({ sports }: { sports: boolean }) {
  const ask = useAsk();
  const [following, setFollowing] = useState(false);
  const none = [
    !lessons.use().length && { text: by('Your class schedule', 'Your timetable'), go: () => ask(by('class schedule', 'school timetable')) },
    !homework.use().length && { text: 'Homework', go: () => ask('my homework') },
    !habits.use().length && { text: 'A habit', go: () => ask('my habits') },
    !followed.use().length && sports && { text: 'A team', go: () => setFollowing(!following) },
    !spent.use().length && { text: 'Spending', go: () => ask('my spending') },
    !decks.use().length && { text: 'Flashcards', go: () => ask('flashcards') },
    !plans.use().length && { text: 'A test', go: () => ask('study plan') },
  ].filter((x) => !!x);
  if (!none.length) return null;
  return (
    <section className="rounded-3xl border border-dashed border-line p-4 text-center">
      <p className="text-sm text-muted">Add to your day</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">{none.map((x) => <Chip key={x.text} onClick={x.go}>+ {x.text}</Chip>)}</div>
      {following && <div className="mx-auto max-w-sm text-left"><Follow onDone={() => setFollowing(false)} /></div>}
    </section>
  );
}
