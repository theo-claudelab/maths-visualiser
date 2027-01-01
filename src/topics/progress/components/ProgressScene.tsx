import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { log } from '@/core/log';
import { LOCALE, say } from '@/core/region';
import { useNow } from '@/core/live/useNow';
import { AnswerLayout } from '@/core/ui/Answer';
import { Button, Panel } from '@/core/ui/primitives';
import { nameOf, practiceQuestion } from '@/topics/practice/logic/practice';
import { daily, standings, streaks, weakest } from '../logic/progress';

const plural = (n: number, one: string) => `${n.toLocaleString(LOCALE)} ${one}${n === 1 ? '' : 's'}`;
export function ProgressScene() {
  const ask = useAsk();
  const all = log.use();
  const now = useNow();
  if (!all.length)
    return (
      <AnswerLayout>
        <Panel className="py-10! text-center">
          <h2 className="text-2xl font-semibold">Nothing here yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{say('Answer some practice questions or flashcards, and this page will show your streak and what to work on.')}</p>
          <div className="mt-6 flex justify-center gap-2">
            <Button variant="primary" onClick={() => ask(practiceQuestion(null))}>Practice</Button>
            <Button onClick={() => ask('flashcards')}>Flashcards</Button>
          </div>
        </Panel>
      </AnswerLayout>
    );
  const run = streaks(all, now);
  const weak = weakest(all, now);
  const rest = standings(all, now);
  const total = all.reduce((a, t) => a + t.right + t.wrong, 0);
  const right = all.reduce((a, t) => a + t.right, 0);
  return (
    <AnswerLayout>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Tile label="Days in a row" value={run.now} note={run.now && !run.today ? 'Answer one today to keep it' : `Longest ${run.best}`} />
        <Tile label="Answered" value={total.toLocaleString(LOCALE)} note="Practice and flashcards" />
        <Tile label="Right" value={`${Math.round((right / total) * 100)}%`} note={`${right.toLocaleString(LOCALE)} of them`} />
      </div>
      <Panel title="What to work on">
        {weak.length ? (
          <>
            <ul className="trickle space-y-3">{weak.map((s) => <Row key={s.topic} s={s} onClick={() => ask(practiceQuestion(s.topic))} />)}</ul>
            <Button variant="primary" className="mt-5 w-full" onClick={() => ask(practiceQuestion('weakest'))}>{weak.length > 1 ? 'Practice these together' : `Practice ${nameOf(weak[0].topic).toLowerCase()}`}</Button>
          </>
        ) : (
          <p className="text-sm text-muted">{rest.length ? 'Nothing stands out as weak. Keep going, or try a new topic.' : 'Do a round of practice and your weakest topics will show up here.'}</p>
        )}
      </Panel>
      <button type="button" onClick={() => ask('my mistakes')} className="w-full rounded-2xl border border-line bg-surface/80 px-4 py-3 text-left text-sm hover:border-accent/50"><span className="font-medium">My mistakes</span> <span className="text-muted">· what keeps going wrong, and how to fix it</span></button>
      <Fortnight days={daily(all, now)} />
      {rest.length > weak.length && (
        <Panel title="Every topic you've tried">
          <ul className="trickle space-y-3">{[...rest].reverse().map((s) => <Row key={s.topic} s={s} onClick={() => ask(practiceQuestion(s.topic))} />)}</ul>
        </Panel>
      )}
      <p className="text-center text-xs text-muted">This is kept in this browser only, unless you turn on sync.</p>
    </AnswerLayout>
  );
}

function Tile({ label, value, note }: { label: string; value: React.ReactNode; note: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface/80 p-3 text-center backdrop-blur sm:p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs text-balance text-muted">{say(note)}</p>
    </div>
  );
}
function Row({ s, onClick }: { s: { topic: string; right: number; of: number }; onClick: () => void }) {
  const share = s.right / s.of;
  return (
    <li>
      <button type="button" onClick={onClick} className="block w-full rounded-lg text-left hover:text-accent">
        <span className="flex justify-between gap-3 text-sm"><span className="font-medium">{nameOf(s.topic)}</span><span className="text-muted tabular-nums">{s.right} of {s.of}</span></span>
        <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(2, share * 100)}%` }} /></span>
      </button>
    </li>
  );
}

const [W, H, LOW] = [420, 150, 122];
/** Two weeks of answers, a bar a day. */
function Fortnight({ days }: { days: { day: number; right: number; wrong: number }[] }) {
  const [on, setOn] = useState<number | null>(null);
  const most = Math.max(5, ...days.map((d) => d.right + d.wrong));
  const wide = W / days.length;
  const date = (day: number, o: Intl.DateTimeFormatOptions) => new Date(day * 86_400_000).toLocaleDateString(LOCALE, { ...o, timeZone: 'UTC' });
  const tell = (d: (typeof days)[number]) => `${date(d.day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${d.right + d.wrong ? `${d.right} right, ${d.wrong} wrong` : 'nothing'}`;
  const h = (n: number) => (n / most) * (LOW - 12);
  return (
    <Panel title="The last two weeks">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <span className="flex gap-4 text-muted">
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-accent" />Right</span>
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-muted/50" />Wrong</span>
        </span>
        <span className="tabular-nums">{on === null ? plural(days.reduce((a, d) => a + d.right + d.wrong, 0), 'answer') : tell(days[on])}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="group" aria-label="Answers each day">
        <line x1={0} x2={W} y1={LOW} y2={LOW} stroke="var(--axis)" />
        {days.map((d, i) => {
          const [a, b] = [h(d.right), h(d.wrong)];
          const x = i * wide + wide * 0.2;
          return (
            <g key={d.day} opacity={on === null || on === i ? 1 : 0.45}>
              {d.right > 0 && <rect x={x} y={LOW - a} width={wide * 0.6} height={a} rx={3} fill="var(--accent)" />}
              {d.wrong > 0 && <rect x={x} y={LOW - a - b - (a ? 2 : 0)} width={wide * 0.6} height={b} rx={3} fill="var(--muted)" fillOpacity={0.5} />}
              <text x={i * wide + wide / 2} y={H - 8} textAnchor="middle" fontSize={12} fontWeight={i === days.length - 1 ? 700 : 400} fill={i === days.length - 1 ? 'var(--fg)' : 'var(--muted)'}>{date(d.day, { weekday: 'narrow' })}</text>
              <rect x={i * wide} y={0} width={wide} height={H} fill="transparent" tabIndex={0} role="img" aria-label={tell(d)} className="outline-none" onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} />
            </g>
          );
        })}
      </svg>
    </Panel>
  );
}
