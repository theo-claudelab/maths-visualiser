import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { fetchBoxed, values } from '@/core/live/infobox';
import type { Boxed } from '@/core/live/infobox';
import { useNow } from '@/core/live/useNow';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE, say } from '@/core/region';
import { AnswerLayout, Facts, Waiting } from '@/core/ui/Answer';
import { Elsewhere } from '@/core/ui/Elsewhere';
import { Chip, Panel, Segmented, cx } from '@/core/ui/primitives';
import { fetchShow, fetchTonight, plainText, sameName } from '../logic/watch';
import type { Episode, WatchQuery } from '../logic/watch';

export function WatchScene({ problem: p }: { problem: WatchQuery }) {
  if (p.kind === 'tonight') return <Tonight />;
  return p.kind === 'either' ? <Either key={p.title} title={p.title} /> : p.kind === 'show' ? <ShowView title={p.title} /> : <FilmView title={p.title} />;
}

/** "The cast of Fargo" could be the movie or the show: whichever has that very name, with a switch to the other. */
function Either({ title }: { title: string }) {
  const show = useRemote(`show:${title}`, (s) => fetchShow(title, s));
  const [pick, setPick] = useState<'film' | 'show' | null>(null);
  const settled = !show.stale && (show.data || show.error);
  const on = pick ?? (show.data && sameName(show.data.name, title) ? 'show' : 'film');
  if (!settled) return <AnswerLayout><Waiting remote={{ error: null, retry: show.retry }} what={`“${title}”`} /></AnswerLayout>;
  const choice = <div className="text-center"><Segmented size="sm" label="Movie or show" value={on} onChange={setPick} options={[{ value: 'show', label: 'TV show' }, { value: 'film', label: say('Movie') }]} /></div>;
  return on === 'show' ? <ShowView title={title} above={choice} castFirst /> : <FilmView title={title} above={choice} />;
}

export function Poster({ src, name, facts, text, url, from }: { src: string | null; name: string; facts: string; text: string; url: string; from: string }) {
  return (
    <div className="flex gap-4 sm:gap-6">
      {src && <img src={src} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} className="h-40 w-28 shrink-0 rounded-2xl border border-line object-cover sm:h-56 sm:w-40" />}
      <div className="min-w-0">
        <h2 className="text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{name}</h2>
        {facts && <p className="mt-1.5 text-sm text-muted">{facts}</p>}
        <p className="mt-3 line-clamp-6 text-sm leading-relaxed sm:text-base">{text}</p>
        <a href={url} target="_blank" rel="noreferrer" className="mt-2 inline-block py-1 text-sm text-accent hover:underline">More on {from}</a>
      </div>
    </div>
  );
}

const code = (e: Episode) => `Season ${e.season}${e.number ? `, episode ${e.number}` : ''}`;
function ShowView({ title, above, castFirst }: { title: string; above?: React.ReactNode; castFirst?: boolean }) {
  const now = useNow(60_000).getTime();
  const got = useRemote(`show:${title}`, (s) => fetchShow(title, s));
  const s = got.stale ? undefined : got.data;
  if (!s) return <AnswerLayout>{above}<Waiting remote={got} what={`“${title}”`} />{got.error && <Elsewhere q={`${title} show`} />}</AnswerLayout>;
  const day = (d: string | null) => (d ? new Date(`${d}T12:00`).toLocaleDateString(LOCALE, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : 'Date to be announced');
  const days = s.next?.airstamp ? Math.ceil((Date.parse(s.next.airstamp) - now) / 86_400_000) : null;
  const years = s.premiered ? `${s.premiered.slice(0, 4)}–${s.ended ? s.ended.slice(0, 4) : ''}` : '';
  const cast = s.cast.length > 0 && <Cast key="cast" list={s.cast} />;
  return (
    <AnswerLayout>
      {above}
      <Poster src={s.image?.medium.replace('http:', 'https:') ?? null} name={s.name} facts={[years, (s.network ?? s.webChannel)?.name, s.genres.slice(0, 3).join(', ')].filter(Boolean).join(' · ')} text={plainText(s.summary)} url={s.url} from="TVmaze" />
      {castFirst && cast}
      <Panel title="Next episode">
        {s.next ? (
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0"><p className="text-lg font-semibold">{day(s.next.airdate)}</p><p className="text-sm text-muted">{code(s.next)}: {s.next.name}</p></div>
            {days !== null && days >= 0 && <p className="shrink-0 rounded-2xl bg-accent-soft px-3 py-2 text-center text-sm font-medium text-accent">{days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`}</p>}
          </div>
        ) : (
          <p>{s.status === 'Ended' ? 'The show has ended.' : 'No date has been announced yet.'}</p>
        )}
        {s.last && <p className="mt-4 border-t border-line pt-3 text-sm text-muted">Latest: <span className="text-fg">{s.last.name}</span>, {code(s.last).toLowerCase()}, {day(s.last.airdate)}</p>}
      </Panel>
      <Facts
        items={[
          { label: 'Seasons', value: s.seasons },
          { label: 'Episodes', value: s.episodes },
          ...(s.averageRuntime ? [{ label: 'Episode length', value: `${s.averageRuntime} min` }] : []),
          ...(s.rating.average ? [{ label: 'Rating', value: `${s.rating.average} out of 10` }] : []),
          { label: 'Status', value: s.status === 'Running' ? 'Still going' : s.status },
        ]}
      />
      {!castFirst && cast}
      <p className="text-center text-xs text-muted">From TVmaze, CC BY-SA.</p>
    </AnswerLayout>
  );
}

function Cast({ list }: { list: { who: string; as: string; image: string | null; url: string }[] }) {
  return (
    <Panel title="Cast">
      <ul className="trickle grid grid-cols-3 gap-3 sm:grid-cols-4">
        {list.map((c) => (
          <li key={c.who + c.as}>
            <a href={c.url} target="_blank" rel="noreferrer" className="block text-center hover:text-accent">
              {c.image ? <img src={c.image.replace('http:', 'https:')} alt="" loading="lazy" className="mx-auto size-20 rounded-full object-cover object-top" /> : <span aria-hidden className="mx-auto flex size-20 items-center justify-center rounded-full bg-surface-2 text-xl text-muted">{c.who[0]}</span>}
              <span className="mt-2 block text-sm leading-tight font-medium">{c.who}</span>
              <span className="mt-0.5 block text-xs text-muted">{c.as}</span>
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function FilmView({ title, above }: { title: string; above?: React.ReactNode }) {
  const got = useRemote<Boxed[]>(`film:${title}`, (s) => fetchBoxed(title, 'film', s));
  const [which, setWhich] = useState<string | null>(null);
  const list = got.stale ? undefined : got.data;
  if (!list) return <AnswerLayout>{above}<Waiting remote={got} what={`“${title}”`} />{got.error && <Elsewhere q={`${title} movie`} />}</AnswerLayout>;
  const f = list.find((x) => x.title === which) ?? list[0];
  const v = (k: string) => values(f.box[k]);
  const line = (k: string) => v(k).join(', ');
  const facts = [
    ['Directed by', line('director') || line('directors')],
    ['Released', v('released')[0]],
    ['Length', v('runtime')[0]],
    ['Written by', line('writer') || line('screenplay')],
    ['Music', line('music')],
    ['Studio', line('studio') || line('production_companies')],
    ['Cost to make', v('budget')[0]],
    ['Box office', v('gross')[0]],
  ].filter((x): x is [string, string] => !!x[1]);
  const stars = v('starring');
  return (
    <AnswerLayout>
      {above}
      <Poster src={f.image} name={f.title.replace(/ \([^)]*film\)$/, '')} facts={f.about ?? ''} text={f.text} url={f.url} from="Wikipedia" />
      <Facts items={facts.map(([label, value]) => ({ label, value }))} />
      {stars.length > 0 && <Panel title="Starring"><p className="leading-relaxed">{stars.join(', ')}</p></Panel>}
      {list.length > 1 && <Panel title="Or did you mean"><div className="flex flex-wrap gap-2">{list.map((x) => <Chip key={x.title} active={x === f} onClick={() => setWhich(x.title)}>{x.title}</Chip>)}</div></Panel>}
      <Elsewhere q={`${f.title} where to watch`} small />
      <p className="text-center text-xs text-muted">From Wikipedia, CC BY-SA.</p>
    </AnswerLayout>
  );
}

function Tonight() {
  const ask = useAsk();
  const got = useRemote('tonight', (s) => fetchTonight(s), 0);
  const list = got.data;
  const time = (t: string) => new Date(`2027-01-01T${t}`).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
  const times = [...new Set(list?.map((x) => x.time))];
  return (
    <AnswerLayout>
      <h2 className="text-center text-2xl font-semibold">On TV tonight</h2>
      {!list ? <Waiting remote={got} what="tonight's listings" /> : !list.length ? <Panel className="text-center">Nothing is listed for tonight yet.</Panel> : times.map((t) => (
        <Panel key={t} title={time(t)}>
          <ul className="divide-y divide-line">
            {list.filter((x) => x.time === t).map((x) => (
              <li key={x.id}><button type="button" onClick={() => ask(`${x.show} tv show`)} className={cx('flex w-full items-baseline justify-between gap-3 py-2.5 text-left hover:text-accent')}><span className="min-w-0"><span className="font-medium">{x.show}</span><span className="block truncate text-sm text-muted">{x.episode}</span></span><span className="shrink-0 text-sm text-muted">{x.channel}</span></button></li>
            ))}
          </ul>
        </Panel>
      ))}
      <p className="text-center text-xs text-muted">From TVmaze, CC BY-SA. Times are for the {say('Eastern time zone')} on national channels; check your local ones.</p>
    </AnswerLayout>
  );
}
