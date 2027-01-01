import { LOCALE } from '@/core/region';
import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { forget, forgetAll, historyOff, setHistoryOff, useHistory } from '@/core/history';
import { uses } from '@/core/uses';
import { AnswerLayout } from '@/core/ui/Answer';
import { XIcon } from '@/core/ui/icons';
import { Button, Panel, Toggle } from '@/core/ui/primitives';
import { daysBetween } from '@/topics/dates/logic/dates';

const dayName = (at: number) => {
  const d = new Date(at);
  const ago = daysBetween(d, new Date());
  return ago <= 0 ? 'Today' : ago === 1 ? 'Yesterday' : d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
};

export function HistoryScene() {
  const ask = useAsk();
  const all = useHistory();
  const [find, setFind] = useState('');
  const [sure, setSure] = useState(false);
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = all.filter((a) => words.every((w) => a.q.toLowerCase().includes(w)));
  const days = new Map<string, typeof shown>();
  for (const a of shown) days.set(dayName(a.at), [...(days.get(dayName(a.at)) ?? []), a]);
  return (
    <AnswerLayout>
      <Panel
        title="Your questions"
        actions={
          all.length > 0 &&
          (sure ? (
            <>
              <Button size="sm" variant="ghost" onClick={() => setSure(false)}>Keep</Button>
              <Button size="sm" className="text-bad" onClick={() => (forgetAll(), uses.set([]), setSure(false))}>Clear all {all.length}</Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setSure(true)}>Clear</Button>
          ))
        }
      >
        {all.length > 0 && (
          <input
            type="search"
            aria-label="Search your questions"
            placeholder="Search your questions"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            className="mb-4 h-11 w-full rounded-2xl border border-line bg-surface-2/60 px-4 outline-none placeholder:text-muted focus:border-accent/60 focus:ring-4 focus:ring-accent/10"
          />
        )}
        {shown.length === 0 && <p className="py-6 text-center text-sm text-muted">{all.length ? 'Nothing matches.' : historyOff() ? "History is off, so nothing's kept." : 'Nothing yet. Questions you ask will show up here.'}</p>}
        <div className="cascade space-y-5">
          {[...days].map(([day, items]) => (
            <section key={day}>
              <h4 className="mb-1 px-3 text-xs text-muted">{day}</h4>
              <ul>
                {items.map((a) => (
                  <li key={a.q} className="flex items-center rounded-xl hover:bg-surface-2">
                    <button type="button" onClick={() => ask(a.q)} className="flex min-w-0 flex-1 items-baseline justify-between gap-3 px-3 py-2 text-left">
                      <span className="truncate font-mono text-sm">{a.q}</span>
                      <span className="shrink-0 text-xs text-muted tabular-nums">{new Date(a.at).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' })}</span>
                    </button>
                    <button type="button" aria-label={`Forget ${a.q}`} onClick={() => forget(a.q)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted hover:text-fg">
                      <XIcon size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Panel>
      <div className="flex flex-wrap items-center justify-between gap-3 px-2 text-xs text-muted">
        <Toggle checked={!historyOff()} onChange={(v) => setHistoryOff(!v)} label="Remember my questions" />
        <span>Kept on this device only, unless you turn on sync. Press ↑ in the box to go back through them.</span>
      </div>
    </AnswerLayout>
  );
}
