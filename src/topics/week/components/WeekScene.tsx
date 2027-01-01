import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAsk } from '@/core/ask';
import { useOff } from '@/core/features';
import { useNow } from '@/core/live/useNow';
import { useRemote } from '@/core/live/useRemote';
import { dateOf, dayOf, log } from '@/core/log';
import { LOCALE } from '@/core/region';
import { minutesText, studied } from '@/core/studied';
import { AnswerLayout } from '@/core/ui/Answer';
import { SPRING } from '@/core/ui/motion';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { rolled } from '@/core/ui/Rolling';
import { habits } from '@/topics/habits/logic/habits';
import { homework } from '@/topics/homework/logic/homework';
import { KINDS, cash, spent } from '@/topics/spending/logic/spending';
import { followed, teamsOf } from '@/topics/sports/logic/follow';
import { fetchTeam } from '@/topics/sports/logic/sports';
import type { Team } from '@/topics/sports/logic/sports';
import { drawWeek, range } from '../logic/picture';
import { headline, isQuiet, weekOf } from '../logic/week';
import type { Week } from '../logic/week';

export function WeekScene() {
  const ask = useAsk();
  const today = dayOf(useNow(60_000));
  const w = weekOf(today, { habits: habits.use(), log: log.use(), studied: studied.use(), homework: homework.use(), spent: spent.use() });
  const sports = !useOff().includes('sports');
  const mine = teamsOf(followed.use()).slice(0, 4);
  const teams = sports ? mine : [];
  const [results, setResults] = useState<Record<string, string>>({});
  const quiet = isQuiet(w);
  if (quiet && !teams.length)
    return (
      <AnswerLayout>
        <div className="py-8 text-center">
          <p aria-hidden className="text-5xl">🗓️</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">Nothing to look back on yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-balance text-muted">Use Asyou for a few days and your streaks, study time and spending turn up here.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">{['my habits', 'practice', 'my homework', 'my spending'].map((q) => <Chip key={q} onClick={() => ask(q)}>{q}</Chip>)}</div>
        </div>
      </AnswerLayout>
    );
  const more = (now: number, was: number, say: (n: number) => string) => (was ? (now === was ? 'Same as the week before' : `${say(Math.abs(now - was))} ${now > was ? 'more' : 'less'} than the week before`) : undefined);
  return (
    <AnswerLayout>
      <div className="py-2 text-center">
        <p className="text-sm text-muted">{range(w)}</p>
        <motion.h2 initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING} className="mt-1 text-4xl font-semibold tracking-tight text-balance">{headline(w)}</motion.h2>
      </div>
      <div className="trickle grid grid-cols-2 gap-3">
        {w.habits && <Stat q="my habits" name="Habits kept" value={`${w.habits.done} of ${w.habits.due}`} />}
        {w.habits?.best && <Stat q="my habits" name="Best streak" value={<>🔥 {w.habits.best.n} {w.habits.best.weeks ? 'weeks' : 'days'}</>} note={w.habits.best.name} />}
        {w.minutes >= 1 && <Stat q="my progress" name="Studying" value={minutesText(w.minutes)} note={more(w.minutes, w.minutesBefore, minutesText)} />}
        {w.answers && <Stat q="my progress" name="Questions" value={`${w.answers.right} of ${w.answers.of} right`} note={more(w.answers.of, w.answers.before, String)} />}
        {w.homework > 0 && <Stat q="my homework" name="Homework" value={`${w.homework} finished`} />}
        {w.spent && <Stat q="my spending" name="Spent" value={cash(w.spent.sum)} note={more(w.spent.sum, w.spent.before, cash) ?? (w.spent.most ? `Mostly ${KINDS[w.spent.most].name.toLowerCase()}` : undefined)} />}
      </div>
      {w.daily.some((n) => n > 0) && <Days w={w} />}
      {teams.length > 0 && <Panel title="Your teams"><ul className="divide-y divide-line">{teams.map((t) => <Result key={t.id} t={t} from={w.from} onResult={(r) => setResults((all) => (all[t.id] === r ? all : { ...all, [t.id]: r }))} />)}</ul></Panel>}
      {!quiet && <Share w={w} teams={teams.map((t) => results[t.id]).filter(Boolean)} />}
    </AnswerLayout>
  );
}
function Stat({ q, name, value, note }: { q: string; name: string; value: ReactNode; note?: string }) {
  const ask = useAsk();
  return (
    <button type="button" onClick={() => ask(q)} className="min-w-0 rounded-3xl border border-line bg-surface/80 p-4 text-left backdrop-blur hover:border-accent/50">
      <span className="block text-sm text-muted">{name}</span>
      <span className="mt-0.5 block text-xl font-semibold tracking-tight tabular-nums">{typeof value === 'string' ? rolled(value) : value}</span>
      {note && <span className="mt-0.5 block text-xs text-muted">{note}</span>}
    </button>
  );
}
function Days({ w }: { w: Week }) {
  const top = Math.max(...w.daily);
  return (
    <Panel title="Habits each day">
      <ul className="flex h-32 items-end gap-2">
        {w.daily.map((n, i) => {
          const d = dateOf(w.from + i);
          return (
            <li key={i} aria-label={`${d.toLocaleDateString(LOCALE, { weekday: 'long' })}: ${n}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
              <span className="text-xs font-medium tabular-nums">{n || ''}</span>
              <motion.span aria-hidden initial={{ height: 0 }} animate={{ height: `${Math.max(4, (n / top) * 68)}%` }} transition={{ ...SPRING, delay: i * 0.05 }} className={cx('w-full max-w-10 rounded-t', n ? 'bg-accent' : 'bg-line')} />
              <span className="text-xs text-muted">{d.toLocaleDateString(LOCALE, { weekday: 'short' })}</span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
function Result({ t, from, onResult }: { t: Team; from: number; onResult: (r: string) => void }) {
  const ask = useAsk();
  const d = useRemote(`team:${t.id}`, (s) => fetchTeam(t, s), 0);
  const g = d.data?.last;
  const fresh = g?.at && dayOf(new Date(g.at)) >= from ? g : null;
  const [us, them] = fresh ? (fresh.home.id === t.id ? [fresh.home, fresh.away] : [fresh.away, fresh.home]) : [];
  const how = us && them && us.score !== null && them.score !== null ? (us.score > them.score ? 'Won' : us.score < them.score ? 'Lost' : 'Drew') : null;
  const result = how ? `${us!.score}–${them!.score} ${t.name} ${how.toLowerCase()} vs ${them!.name}` : null;
  useEffect(() => void (result && onResult(result)), [result]);
  return (
    <li><button type="button" onClick={() => ask(`${t.name} game`)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left">
      <span className="min-w-0"><span className="block truncate font-medium">{t.name}</span><span className="block truncate text-sm text-muted">{d.error ? "Can't get it now" : !d.data ? 'Checking…' : how ? `vs ${them!.name}` : 'No result this week'}</span></span>
      {how && <span className={cx('shrink-0 text-right font-semibold tabular-nums', how === 'Won' && 'text-good')}>{us!.score}–{them!.score}<span className="block text-xs font-normal text-muted">{how}</span></span>}
    </button></li>
  );
}

function Share({ w, teams }: { w: Week; teams: string[] }) {
  const [pic, setPic] = useState<{ url: string; file: File } | null>(null);
  const key = JSON.stringify([w, teams]);
  // Drawn ahead of time, since phones only let something be shared straight after a tap
  useEffect(() => {
    let gone = false;
    let url = '';
    const draw = () => void drawWeek(w, teams).then((b) => {
      if (!b || gone) return;
      URL.revokeObjectURL(url);
      url = URL.createObjectURL(b);
      setPic({ url, file: new File([b], 'my-week.png', { type: 'image/png' }) });
    });
    draw();
    const themes = new MutationObserver(draw);
    themes.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => {
      gone = true;
      themes.disconnect();
      URL.revokeObjectURL(url);
    };
  }, [key]);
  if (!pic) return null;
  const can = navigator.canShare?.({ files: [pic.file] }) && matchMedia('(pointer: coarse)').matches;
  const save = () => Object.assign(document.createElement('a'), { href: pic.url, download: pic.file.name }).click();
  return (
    <Panel title="A picture to share">
      <img src={pic.url} alt={`My week, ${range(w)}: ${headline(w)}`} className="mx-auto w-full max-w-64 rounded-2xl border border-line" />
      <div className="mt-4 flex justify-center gap-2">
        {can && <Button variant="primary" onClick={() => void navigator.share({ files: [pic.file] }).catch(() => {})}>Share</Button>}
        <Button variant={can ? 'secondary' : 'primary'} onClick={save}>Save picture</Button>
      </div>
      {w.spent && <p className="mt-3 text-center text-xs text-muted">What you spent isn't on it.</p>}
    </Panel>
  );
}
