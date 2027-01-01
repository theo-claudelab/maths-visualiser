import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { THEOWEB, findSites, inTheoWeb } from '../logic/theoweb';
import type { TheoQuery } from '../logic/theoweb';

const round = 'inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-medium transition active:scale-95';
const white = cx(round, 'bg-white text-black hover:bg-zinc-200');
const dark = cx(round, 'border border-zinc-700 text-zinc-200 hover:border-zinc-500 hover:text-white');

export function TheoWebScene({ problem: p }: { problem: TheoQuery }) {
  const q = p.kind === 'site' ? p.domain : p.kind === 'search' ? p.text : '';
  const got = useRemote(`theoweb:${q}`, (s) => findSites(q, s));
  const sites = got.stale ? undefined : got.data?.sites;
  const it = p.kind === 'site' ? sites?.find((s) => s.domain === p.domain) : undefined;
  const others = sites?.filter((s) => s !== it);
  return (
    <AnswerLayout>
      <section className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-black px-5 py-9 text-center text-zinc-100">
        <Specks />
        <div className="relative">
          <Globe className="mx-auto h-16 w-16" />
          {p.kind === 'site' ? (
            <>
              <h2 className="mt-4 text-3xl font-bold tracking-tight break-words sm:text-5xl">{p.domain}<span className="text-[#818cf8]">.theo</span></h2>
              {it && <p className="mt-2 text-lg text-zinc-200">{it.title}</p>}
              {it?.about && <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">{it.about}</p>}
              {sites && !it && <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-400">This one isn't on TheoWeb's public list. If nobody has it yet, it could be yours.</p>}
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <a className={white} href={inTheoWeb(`${p.domain}.theo${p.path}`)} target="_blank" rel="noreferrer">Open site</a>
                {sites && !it && <a className={dark} href={`${THEOWEB}/create?domain=${encodeURIComponent(p.domain)}`} target="_blank" rel="noreferrer">Make it</a>}
              </div>
            </>
          ) : p.kind === 'search' ? (
            <>
              <h2 className="mt-4 text-3xl font-bold tracking-tight break-words">“{p.text}” on TheoWeb</h2>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <a className={white} href={`${THEOWEB}/discover?q=${encodeURIComponent(p.text)}`} target="_blank" rel="noreferrer">Find .theo sites</a>
                <a className={dark} href={inTheoWeb(p.text)} target="_blank" rel="noreferrer">Search the web in TheoWeb</a>
              </div>
            </>
          ) : (
            <Home />
          )}
        </div>
      </section>
      {got.error ? (
        <Panel>
          <div role="alert" className="flex items-center justify-between gap-3 text-sm text-muted">{got.error}<Button size="sm" onClick={got.retry}>Try again</Button></div>
        </Panel>
      ) : !others ? (
        <p role="status" className="text-center text-sm text-muted">Looking for .theo sites…</p>
      ) : others.length ? (
        <Panel title={p.kind === 'home' ? 'Popular .theo sites' : p.kind === 'site' ? 'Similar sites' : '.theo sites'}>
          <ul className="trickle divide-y divide-line">
            {others.map((s) => (
              <li key={s.domain}>
                <a href={inTheoWeb(`${s.domain}.theo`)} target="_blank" rel="noreferrer" className="flex items-baseline justify-between gap-3 py-3 hover:text-accent">
                  <span className="min-w-0"><span className="block truncate font-medium">{s.title || s.domain}</span><span className="block truncate text-sm text-muted">{s.domain}.theo{s.about && ` · ${s.about}`}</span></span>
                  {s.views > 0 && <span className="shrink-0 text-xs text-muted tabular-nums">{s.views.toLocaleString(LOCALE, { notation: 'compact' })} {s.views === 1 ? 'view' : 'views'}</span>}
                </a>
              </li>
            ))}
          </ul>
        </Panel>
      ) : p.kind === 'search' ? (
        <p className="text-center text-sm text-muted">No .theo sites match that yet.</p>
      ) : null}
    </AnswerLayout>
  );
}

function Home() {
  const ask = useAsk();
  const [where, setWhere] = useState('');
  return (
    <>
      <h2 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">TheoWeb</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-400">Browse anywhere, or build your own corner of the web.</p>
      <form
        className="mx-auto mt-6 flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (where.trim()) window.open(inTheoWeb(where.trim()), '_blank', 'noopener');
        }}
      >
        <input value={where} onChange={(e) => setWhere(e.target.value)} aria-label="Address or search" placeholder="Search or .theo address" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go" className="h-11 min-w-0 flex-1 rounded-full border border-zinc-800 bg-zinc-950 px-4 text-base text-white outline-none placeholder:text-zinc-500 focus:border-zinc-500" />
        <button type="submit" className={white}>Go</button>
      </form>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {[['Discover', '/discover'], ['Create a site', '/create'], ['Saves', '/saves']].map(([name, path]) => <a key={path} className={dark} href={THEOWEB + path} target="_blank" rel="noreferrer">{name}</a>)}
        <button type="button" className={dark} onClick={() => ask('welcome.theo')}>welcome.theo</button>
      </div>
    </>
  );
}

/** Anywhere from 0 to 100, but the same every time. */
const spot = (n: number) => Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5) % 100;
/** A still, quiet version of the drifting dots behind TheoWeb's own pages. */
function Specks() {
  return (
    <svg aria-hidden className="absolute inset-0 h-full w-full opacity-50">
      {Array.from({ length: 46 }, (_, i) => <circle key={i} cx={`${spot(i)}%`} cy={`${spot(i + 99)}%`} r={0.6 + ((i * 7) % 10) / 9} fill="#fff" opacity={0.25 + ((i * 3) % 7) / 14} />)}
    </svg>
  );
}

function Globe({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="#e4e4e7" strokeWidth="2.5" strokeLinecap="round" aria-hidden className={className}>
      <circle cx="32" cy="32" r="21" /><path d="M11 32h42M32 11c8 6 8 36 0 42M32 11c-8 6-8 36 0 42" />
      <circle cx="47" cy="17" r="5.5" fill="#818cf8" stroke="#000" strokeWidth="3" />
    </svg>
  );
}
