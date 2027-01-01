import { LOCALE, by } from '@/core/region';
import { useEffect, useState } from 'react';
import { useAsk } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { ChevronLeftIcon, ChevronRightIcon } from '@/core/ui/icons';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { addMonths, dayOfYear, daysBetween, daysInYear, weekNumber, monthGrid, plural, spanText, startOfDay } from '../logic/dates';
import type { DateQuery } from '../logic/dates';

const long = (d: Date) => d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export function DatesScene({ problem }: { problem: DateQuery }) {
  const now = useNow();
  const today = startOfDay(now);
  switch (problem.kind) {
    case 'today':
      return (
        <AnswerLayout side={<Month date={today} today={today} />}>
          <Headline label="Today is" value={now.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })} note={`${now.getFullYear()}, week ${weekNumber(today)}`} />
          <YearBar now={now} />
          <About date={today} />
        </AnswerLayout>
      );
    case 'age': {
      const { born } = problem;
      const years = Math.floor(((today.getFullYear() - born.getFullYear()) * 12 + today.getMonth() - born.getMonth() - (addMonths(born, (today.getFullYear() - born.getFullYear()) * 12 + today.getMonth() - born.getMonth()) > today ? 1 : 0)) / 12);
      const next = addMonths(born, 12 * (daysBetween(today, addMonths(born, 12 * years)) === 0 ? years : years + 1));
      const wait = daysBetween(today, next);
      return (
        <AnswerLayout side={<Month date={born} today={today} title="Born" />}>
          <Headline label={`Born on ${long(born)}`} value={`${years} years old`} note={spanText(born, today)} />
          <Facts
            items={[
              { label: 'Days alive', value: daysBetween(born, today).toLocaleString() },
              { label: 'Weeks alive', value: Math.floor(daysBetween(born, today) / 7).toLocaleString() },
              { label: 'Next birthday', value: wait === 0 ? 'Today!' : `in ${plural(wait, 'day')}` },
            ]}
          />
        </AnswerLayout>
      );
    }
    case 'between': {
      const n = Math.abs(daysBetween(problem.from, problem.to));
      return (
        <AnswerLayout side={<Month date={problem.to} today={today} from={problem.from} />}>
          <Headline label={`${long(problem.from)} to ${long(problem.to)}`} value={plural(n, 'day')} note={spanText(problem.from, problem.to)} />
          <Facts items={[{ label: 'Weeks', value: weeks(n) }, { label: 'Weekdays', value: weekdays(problem.from, problem.to).toLocaleString() }, { label: 'Hours', value: (n * 24).toLocaleString() }]} />
        </AnswerLayout>
      );
    }
    case 'shift':
      return (
        <AnswerLayout side={<Month date={problem.date} today={today} from={problem.from} />}>
          <Headline label={`${problem.text} ${long(problem.from)} is`} value={long(problem.date)} note={relative(today, problem.date)} />
          <About date={problem.date} />
        </AnswerLayout>
      );
    case 'date': {
      const n = daysBetween(today, problem.date);
      return (
        <AnswerLayout side={<Month date={problem.date} today={today} />}>
          <Headline label={problem.name ? `${problem.name} is ${long(problem.date)}` : long(problem.date)} value={n === 0 ? 'Today' : n > 0 ? `${plural(n, 'day')} to go` : `${plural(-n, 'day')} ago`} note={n !== 0 && Math.abs(n) > 6 ? spanText(today, problem.date) : undefined} />
          {n > 0 && <Countdown to={problem.date} now={now} />}
          <About date={problem.date} />
        </AnswerLayout>
      );
    }
  }
}

const weeks = (n: number) => (n % 7 ? `${plural(Math.floor(n / 7), 'week')}, ${plural(n % 7, 'day')}` : plural(n / 7, 'week'));
const relative = (today: Date, d: Date) => {
  const n = daysBetween(today, d);
  return n === 0 ? 'today' : n > 0 ? `in ${plural(n, 'day')}` : `${plural(-n, 'day')} ago`;
};
/** Mondays to Fridays from the first date up to (not including) the second. */
function weekdays(a: Date, b: Date): number {
  const [from, to] = a <= b ? [a, b] : [b, a];
  const n = daysBetween(from, to);
  let count = Math.floor(n / 7) * 5;
  for (let i = 0; i < n % 7; i++) if (((from.getDay() + i) % 7) % 6 !== 0) count++;
  return count;
}

function Countdown({ to, now }: { to: Date; now: Date }) {
  const s = Math.max(0, Math.floor((to.getTime() - now.getTime()) / 1000));
  const cells: [number, string][] = [
    [Math.floor(s / 86400), 'days'],
    [Math.floor(s / 3600) % 24, 'hours'],
    [Math.floor(s / 60) % 60, 'minutes'],
    [s % 60, 'seconds'],
  ];
  return (
    <div className="trickle grid grid-cols-4 gap-2" role="timer">
      {cells.map(([v, label]) => (
        <div key={label} className="rounded-2xl border border-line bg-surface/80 py-3 text-center">
          <p className="text-2xl font-semibold tabular-nums sm:text-3xl">{label === 'days' ? v.toLocaleString() : String(v).padStart(2, '0')}</p>
          <p className="text-xs text-muted">{label}</p>
        </div>
      ))}
    </div>
  );
}

function YearBar({ now }: { now: Date }) {
  const start = new Date(now.getFullYear(), 0, 1).getTime();
  const done = (now.getTime() - start) / (new Date(now.getFullYear() + 1, 0, 1).getTime() - start);
  return (
    <Panel title={`${now.getFullYear()} so far`} actions={<span className="text-sm font-semibold tabular-nums">{(done * 100).toFixed(4)}%</span>}>
      <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent" style={{ width: `${done * 100}%` }} />
      </div>
    </Panel>
  );
}

function About({ date }: { date: Date }) {
  const total = daysInYear(date.getFullYear());
  return (
    <Facts
      items={[
        { label: 'Week number', value: weekNumber(date) },
        { label: 'Day of the year', value: `${dayOfYear(date)} of ${total}` },
        { label: 'Leap year', value: total === 366 ? 'Yes' : 'No' },
      ]}
    />
  );
}

/** The date's month, with today and everything in between marked. Turn the pages, and tap a day to ask about it. */
function Month({ date, today, from, title }: { date: Date; today: Date; from?: Date; title?: string }) {
  const ask = useAsk();
  const [turned, setTurned] = useState(0);
  useEffect(() => setTurned(0), [date.getTime()]);
  const page = addMonths(new Date(date.getFullYear(), date.getMonth(), 1), turned);
  const start = from ?? today;
  const [lo, hi] = start <= date ? [start, date] : [date, start];
  return (
    <Panel
      title={`${title ? `${title}: ` : ''}${page.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })}`}
      actions={
        <>
          <Button size="sm" variant="ghost" aria-label="Month before" onClick={() => setTurned((n) => n - 1)}><ChevronLeftIcon size={16} /></Button>
          <Button size="sm" variant="ghost" aria-label="Month after" onClick={() => setTurned((n) => n + 1)}><ChevronRightIcon size={16} /></Button>
        </>
      }
    >
      <div className="trickle grid grid-cols-7 gap-y-1 text-center text-sm">
        {[...by('SMTWTFS', 'MTWTFSS')].map((d, i) => <span key={i} className="pb-1 text-xs text-muted" aria-hidden>{d}</span>)}
        {monthGrid(page).map((d, i) =>
          d ? (
            <button
              key={i}
              type="button"
              aria-label={long(d)}
              aria-current={daysBetween(d, today) === 0 ? 'date' : undefined}
              onClick={() => ask(`${title ? 'born ' : ''}${d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })}`)}
              className={cx(
                'mx-auto flex h-9 w-9 items-center justify-center rounded-full tabular-nums',
                daysBetween(d, date) === 0 ? 'bg-accent font-semibold text-accent-fg' : daysBetween(d, today) === 0 ? 'ring-1 ring-accent' : !title && d >= lo && d <= hi ? 'bg-accent-soft' : 'hover:bg-surface-2',
              )}
            >
              {d.getDate()}
            </button>
          ) : (
            <span key={i} />
          ),
        )}
      </div>
    </Panel>
  );
}
