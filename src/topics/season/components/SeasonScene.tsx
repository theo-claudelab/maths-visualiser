import { useEffect, useMemo, useState } from 'react';
import { useAsk } from '@/core/ask';
import { useOff } from '@/core/features';
import { LOCALE, uk } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { Button, Chip, Panel, Segmented } from '@/core/ui/primitives';
import { coming, when } from '../logic/calendar';
import type { Kind } from '../logic/calendar';
import { LOOKS } from '../logic/looks';
import type { LookId, SeasonQuery } from '../logic/looks';
import { autoLook, choose, useChoice, useLook, useToday } from '../logic/store';

const FIRST = 8;
export function SeasonScene({ problem }: { problem: SeasonQuery }) {
  const today = useToday();
  const ask = useAsk();
  const now = useLook();
  const movies = !useOff().includes('watch');
  const [only, setOnly] = useState<'all' | Kind>(problem.only);
  const [all, setAll] = useState(false);
  useEffect(() => (setOnly(problem.only), setAll(false)), [problem.only]);
  const list = useMemo(() => coming(today).filter((c) => only === 'all' || c.kind === only), [today, only]);
  const looks = <Looks />;
  return (
    <AnswerLayout>
      <div className="py-2 text-center">
        <p aria-hidden className="text-5xl">{now?.look.icon ?? LOOKS[autoLook(today).id].icon}</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance">{now?.hello ?? autoLook(today).hello}</h2>
      </div>
      {problem.looks && looks}
      <Panel title="Coming up">
        <div className="mb-2 overflow-x-auto"><Segmented size="sm" label="What to show" value={only} onChange={(v) => (setOnly(v), setAll(false))} options={[{ value: 'all', label: 'All' }, { value: 'holiday', label: 'Holidays' }, { value: 'screen', label: uk ? 'Films and TV' : 'Movies and TV' }, { value: 'event', label: 'Events' }]} /></div>
        <ul key={only} className="trickle divide-y divide-line">
          {(all ? list : list.slice(0, FIRST)).map((c) => {
            // With movies and TV switched off, there's nothing more to show about one
            const open = c.kind !== 'screen' || movies;
            const row = (
              <>
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-xl">{c.icon}</span>
                <span className="min-w-0 flex-1"><span className="block font-medium text-balance">{c.name}</span><span className="block text-sm text-muted">{c.date.toLocaleDateString(LOCALE, { weekday: 'short', month: 'short', day: 'numeric', ...(c.date.getFullYear() !== today.getFullYear() && { year: 'numeric' }) })}{c.note && ` · ${c.note}`}</span></span>
                <span className="shrink-0 text-sm text-muted tabular-nums">{when(c, today)}</span>
              </>
            );
            return <li key={`${c.name}${c.date.getTime()}`}>{open ? <button type="button" onClick={() => ask(c.ask)} className="flex w-full items-center gap-3 py-2.5 text-left hover:text-accent">{row}</button> : <span className="flex items-center gap-3 py-2.5">{row}</span>}</li>;
          })}
        </ul>
        {!list.length && <p className="py-3 text-sm text-muted">Nothing has a date yet.</p>}
        {list.length > FIRST && !all && <Button size="sm" variant="ghost" className="mt-2" onClick={() => setAll(true)}>Show all {list.length}</Button>}
        {only !== 'holiday' && <p className="mt-3 text-xs text-muted">Announced dates, checked in January 2027. They do move{uk && ', and films can open on another day in the UK'}.</p>}
      </Panel>
      {!problem.looks && looks}
    </AnswerLayout>
  );
}

const GROUPS: [string, LookId[]][] = [
  ['Seasons', ['winter', 'spring', 'summer', 'fall']],
  ['Holidays', ['newyear', 'lunar', 'valentine', 'patrick', 'eid', 'easter', ...(uk ? [] : ['fourth' as const]), 'school', 'halloween', 'diwali', ...(uk ? ['bonfire' as const] : ['thanksgiving' as const]), 'hanukkah', 'christmas']],
  ['Big nights', ['movies', 'awards', 'music', 'football', 'basketball', 'games']],
];
function Looks() {
  const choice = useChoice();
  const auto = autoLook(useToday());
  const mode = choice === 'auto' || choice === 'off' ? choice : 'pick';
  return (
    <Panel title="How Asyou looks">
      <Segmented size="sm" label="Seasonal look" value={mode} onChange={(m) => choose(m === 'pick' ? auto.id : m)} options={[{ value: 'auto', label: 'Automatic' }, { value: 'pick', label: 'Choose one' }, { value: 'off', label: 'Off' }]} />
      <p className="mt-3 text-sm text-muted">{mode === 'auto' ? `Changes by itself with the seasons, holidays and big nights. Today it’s ${LOOKS[auto.id].name}.` : mode === 'off' ? 'Just the stars, all year round.' : 'Stays like this until you go back to Automatic.'}</p>
      {mode === 'pick' && GROUPS.map(([name, ids]) => (
        <div key={name} className="mt-4">
          <p className="mb-2 text-xs text-muted">{name}</p>
          <div className="flex flex-wrap gap-1.5">{ids.map((id) => <Chip key={id} active={choice === id} onClick={() => choose(id)}><span aria-hidden>{LOOKS[id].icon}</span> {LOOKS[id].name}</Chip>)}</div>
        </div>
      ))}
    </Panel>
  );
}
