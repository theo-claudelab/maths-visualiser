import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { fetchBoxed, values } from '@/core/live/infobox';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE } from '@/core/region';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { Elsewhere } from '@/core/ui/Elsewhere';
import { Button, Chip, Panel, Segmented } from '@/core/ui/primitives';
import { Poster } from '@/topics/watch/components/WatchScene';
import { fetchArtist } from '../logic/music';
import type { MusicQuery } from '../logic/music';

export function MusicScene({ problem: p }: { problem: MusicQuery }) {
  return p.kind === 'artist' ? <ArtistView name={p.name} /> : <Record key={p.kind + p.title} kind={p.kind} title={p.title} />;
}

/** A song or an album, from the fact box of its Wikipedia article. */
function Record({ kind, title }: { kind: 'song' | 'album'; title: string }) {
  const ask = useAsk();
  const got = useRemote(`${kind}:${title}`, (s) => fetchBoxed(title, kind, s));
  const [which, setWhich] = useState<string | null>(null);
  const list = got.stale ? undefined : got.data;
  if (!list) return <AnswerLayout><Waiting remote={got} what={`“${title}”`} />{got.error && <Elsewhere q={`${title} ${kind}`} />}</AnswerLayout>;
  const r = list.find((x) => x.title === which) ?? list[0];
  const v = (k: string) => values(r.box[k]).join(', ');
  const artist = v('artist');
  const facts = [
    ['Released', values(r.box.released)[0]],
    ['Album', kind === 'song' ? v('album') : ''],
    ['Length', values(r.box.length)[0]],
    ['Written by', v('writer') || v('writers')],
    ['Genre', v('genre')],
    ['Label', v('label')],
  ].filter((x): x is [string, string] => !!x[1]);
  return (
    <AnswerLayout>
      {artist && <Headline label={kind === 'song' ? `“${r.title.replace(/ \([^)]*\)$/, '')}” is by` : 'An album by'} value={artist} />}
      <Poster src={r.image} name={r.title.replace(/ \([^)]*\)$/, '')} facts={r.about ?? ''} text={r.text} url={r.url} from="Wikipedia" />
      <Facts items={facts.map(([label, value]) => ({ label, value }))} />
      {artist && <div className="text-center"><Button variant="soft" onClick={() => ask(`${artist.split(/, | featuring | feat/)[0]} albums`)}>Everything by {artist.split(/, | featuring | feat/)[0]}</Button></div>}
      {list.length > 1 && <Panel title="Or did you mean"><div className="flex flex-wrap gap-2">{list.map((x) => <Chip key={x.title} active={x === r} onClick={() => setWhich(x.title)}>{x.title}</Chip>)}</div></Panel>}
      <p className="text-center text-xs text-muted">From Wikipedia, CC BY-SA.</p>
    </AnswerLayout>
  );
}

const day = (d: string) => (d.length < 7 ? d : new Date(`${d.length === 7 ? `${d}-01` : d}T12:00`).toLocaleDateString(LOCALE, { year: 'numeric', month: 'short', ...(d.length > 7 && { day: 'numeric' }) }));
function ArtistView({ name }: { name: string }) {
  const ask = useAsk();
  const got = useRemote(`artist:${name}`, (s) => fetchArtist(name, s), 500);
  const [type, setType] = useState('Album');
  const a = got.stale ? undefined : got.data;
  if (!a) return <AnswerLayout><Waiting remote={got} what={`music by “${name}”`} />{got.error && <Elsewhere q={`${name} albums`} />}</AnswerLayout>;
  const types = ['Album', 'EP', 'Single'].filter((t) => a.releases.some((r) => r.type === t));
  const on = types.includes(type) ? type : types[0];
  const shown = a.releases.filter((r) => r.type === on);
  const newest = a.releases.find((r) => r.type === 'Album');
  return (
    <AnswerLayout>
      <div className="py-2 text-center">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">{a.name}</h2>
        <p className="mt-2 text-sm text-muted">{[a.genres.join(', '), a.from].filter(Boolean).join(' · ')}</p>
      </div>
      {newest && (
        <button type="button" onClick={() => ask(`${newest.title} ${a.name} album`)} className="block w-full rounded-3xl border border-accent/50 bg-accent-soft p-5 text-center transition active:scale-[0.99]">
          <span className="block text-sm text-muted">{newest.date > new Date().toISOString() ? 'Coming out' : 'Newest album'}</span>
          <span className="mt-1 block text-2xl font-semibold text-balance">{newest.title}</span>
          <span className="mt-1 block text-sm text-muted">{day(newest.date)}</span>
        </button>
      )}
      <Panel title="Releases" actions={types.length > 1 && <Segmented size="sm" label="Kind" value={on} onChange={setType} options={types.map((t) => ({ value: t, label: `${t}s` }))} />}>
        {shown.length ? (
          <ol className="trickle divide-y divide-line">
            {shown.map((r) => <li key={r.id}><button type="button" onClick={() => ask(`${r.title} ${a.name} ${r.type === 'Single' ? 'song' : 'album'}`)} className="flex w-full items-baseline justify-between gap-3 py-2.5 text-left hover:text-accent"><span className="min-w-0 font-medium">{r.title}</span><span className="shrink-0 text-sm text-muted tabular-nums">{day(r.date)}</span></button></li>)}
          </ol>
        ) : <p className="text-sm text-muted">Nothing listed.</p>}
      </Panel>
      <p className="text-center text-xs text-muted">From MusicBrainz. Live albums and collections are left out, and only the first 100 releases are checked.</p>
    </AnswerLayout>
  );
}
