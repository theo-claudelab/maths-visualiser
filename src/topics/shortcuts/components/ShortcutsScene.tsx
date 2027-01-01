import { Suspense, useMemo, useState } from 'react';
import { useActive } from '@/active';
import { AskContext, useAsk, useEnter } from '@/core/ask';
import { route } from '@/core/router';
import { AnswerLayout } from '@/core/ui/Answer';
import { Button, Chip, Panel } from '@/core/ui/primitives';
import { alreadyMeans, findShortcut, isLink, learn, linkOf, shortcuts, steps, unlearn } from '../logic/shortcuts';
import type { ShortcutQuery } from '../logic/shortcuts';

const BOX = 'min-w-0 rounded-xl border border-line bg-surface px-3 text-base outline-none placeholder:text-muted/60 focus:border-accent/60';
const IDEAS: [string, string][] = [['gym', '45 minute timer + news'], ['school', 'weather + my plans'], ['money', 'my stocks + sheets'], ['bored', 'snake']];

export function ShortcutsScene({ problem: p }: { problem: ShortcutQuery }) {
  const all = shortcuts.use();
  if (p.kind === 'run') return <Run key={p.word} word={p.word} does={p.does} />;
  return (
    <AnswerLayout>
      {p.kind === 'teach' ? <Maker key={JSON.stringify(p)} word={p.word} does={p.does} ready /> : (
        <>
          <div className="py-2 text-center">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Teach it a word of your own</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-balance text-muted">Type one word and get as many answers as you like at once, or links to open.</p>
          </div>
          {all.length > 0 && <Mine />}
          <Maker word="" does={[]} />
        </>
      )}
    </AnswerLayout>
  );
}

function Mine() {
  const all = shortcuts.use();
  const ask = useAsk();
  return (
    <Panel title="Your shortcuts">
      <ul className="divide-y divide-line">
        {all.map((s) => (
          <li key={s.word} className="flex items-center gap-2 py-2">
            <button type="button" onClick={() => ask(s.word)} className="min-w-0 flex-1 py-1 text-left hover:text-accent"><span className="block font-medium">{s.word}</span><span className="block truncate text-sm text-muted">{s.does.join(' + ')}</span></button>
            <Button size="sm" variant="ghost" aria-label={`Change ${s.word}`} onClick={() => ask(`shortcut ${s.word} = ${s.does.join(' + ')}`)}>Change</Button>
            <Button size="sm" variant="ghost" aria-label={`Remove ${s.word}`} onClick={() => unlearn(s.word)}>Remove</Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Maker({ word: w, does, ready }: { word: string; does: string[]; ready?: boolean }) {
  const ask = useAsk();
  const { topics } = useActive();
  const [word, setWord] = useState(w);
  const [lines, setLines] = useState(does.length ? does.join('\n') : '');
  const list = steps(lines);
  const name = word.trim();
  const ok = !!name && list.length > 0;
  const save = () => {
    if (!ok) return;
    learn(name, list);
    ask(name);
  };
  useEnter(ready ? save : null);
  const unknown = list.filter((d) => !isLink(d) && route(d, topics).kind !== 'match');
  return (
    <Panel title={ready ? undefined : 'Make one'}>
      <form onSubmit={(e) => (e.preventDefault(), save())} className="space-y-4">
        <label className="block text-sm text-muted">When I type<input value={word} maxLength={30} onChange={(e) => setWord(e.target.value)} placeholder="gym" autoCapitalize="off" autoComplete="off" className={`${BOX} mt-1.5 h-12 w-full text-fg font-medium`} /></label>
        <label className="block text-sm text-muted">show me (one on each line)<textarea value={lines} rows={Math.max(3, lines.split('\n').length)} onChange={(e) => setLines(e.target.value)} placeholder={'45 minute timer\nhttps://open.spotify.com/playlist/…'} autoCapitalize="off" spellCheck={false} className={`${BOX} mt-1.5 w-full resize-none py-2.5 text-fg`} /></label>
        {unknown.length > 0 && <p className="text-sm text-warn">I don't know what to do with “{unknown[0]}”. Try it in the box by itself first.</p>}
        {ok && !findShortcut(name) && alreadyMeans(name) && <p className="text-sm text-muted">“{name}” already does something by itself. Your shortcut will come first.</p>}
        <Button type="submit" variant="primary" disabled={!ok}>{findShortcut(name) ? 'Save the change' : 'Save shortcut'}</Button>
      </form>
      {!ready && <div className="trickle mt-5 flex flex-wrap gap-2">{IDEAS.map(([a, b]) => <Chip key={a} onClick={() => (setWord(a), setLines(b.split(' + ').join('\n')))}>{a} = {b}</Chip>)}</div>}
    </Panel>
  );
}

function Run({ word, does }: { word: string; does: string[] }) {
  const ask = useAsk();
  const links = does.filter(isLink);
  return (
    <div className="space-y-6">
      {links.length > 0 && (
        <div className="trickle flex flex-wrap justify-center gap-2">
          {links.map((l) => <a key={l} href={linkOf(l)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 max-w-full items-center gap-2 rounded-2xl border border-accent/40 bg-accent-soft px-5 py-2 font-medium transition hover:border-accent active:scale-[0.98]"><span className="truncate">Open {linkOf(l).replace(/^https?:\/\/(?:www\.)?([^/?#]+).*$/i, '$1')}</span><span aria-hidden>↗</span></a>)}
        </div>
      )}
      {does.filter((d) => !isLink(d)).map((d, i) => <Step key={`${i} ${d}`} start={d} />)}
      <p className="text-center text-sm text-muted">Your shortcut “{word}”. <button type="button" onClick={() => ask(`shortcut ${word} = ${does.join(' + ')}`)} className="underline underline-offset-2 hover:text-fg">Change it</button></p>
    </div>
  );
}
/** One of the answers. What its own buttons change stays inside it, so the others stay put. */
function Step({ start }: { start: string }) {
  const { topics } = useActive();
  const [q, setQ] = useState(start);
  const r = useMemo(() => route(q, topics.filter((t) => t.id !== 'shortcuts')), [q, topics]);
  return (
    <section aria-label={q}>
      <h3 className="mb-3 flex items-center gap-3 text-sm font-medium text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{q}</h3>
      {r.kind === 'match' ? <AskContext.Provider value={setQ}><Suspense fallback={<div className="h-40" />}><r.module.Scene problem={r.problem} /></Suspense></AskContext.Provider> : <p className="text-center text-sm text-muted">I can't answer that one. {r.kind === 'error' && r.message}</p>}
    </section>
  );
}
