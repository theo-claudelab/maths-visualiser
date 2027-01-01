import { useState } from 'react';
import { useRemote } from '@/core/live/useRemote';
import { AnswerLayout, Waiting } from '@/core/ui/Answer';
import { Elsewhere } from '@/core/ui/Elsewhere';
import { Panel, cx } from '@/core/ui/primitives';
import { fetchArticles } from '../logic/lookup';

export function LookupScene({ problem: text }: { problem: string }) {
  const found = useRemote(`lookup:${text.toLowerCase()}`, (signal) => fetchArticles(text, signal), 400);
  // Which result is open, by title: a new search goes back to the first
  const [chosen, setChosen] = useState<string | null>(null);
  const articles = found.error ? undefined : found.data;
  if (!articles) return <AnswerLayout><Waiting remote={found} what={`“${text}”`} />{found.error && <Elsewhere q={text} />}</AnswerLayout>;
  const a = articles.find((x) => x.title === chosen) ?? articles[0];
  const others = articles.filter((x) => x !== a);
  return (
    <AnswerLayout
      side={
        others.length > 0 && (
          <Panel title="Or did you mean">
            <ul className="trickle space-y-1">
              {others.map((o) => (
                <li key={o.title}>
                  <button type="button" onClick={() => setChosen(o.title)} className="w-full rounded-xl px-3 py-2 text-left hover:bg-surface-2">
                    <span className="block font-medium">{o.title}</span>
                    {o.about && <span className="block text-xs text-muted">{o.about}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        )
      }
    >
      <Panel className={cx('transition-opacity duration-200', found.stale && 'opacity-50')}>
        <article className="flow-root">
          {a.image && <img src={a.image} alt="" className="mb-4 max-h-64 w-full rounded-2xl bg-surface-2 object-contain sm:float-right sm:mb-2 sm:ml-5 sm:w-48" />}
          <h2 className="text-2xl font-semibold tracking-tight">{a.title}</h2>
          {a.about && <p className="mt-1 text-sm text-muted">{a.about}</p>}
          <p className="mt-4 leading-relaxed">{a.text}</p>
          <a href={a.url} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm font-medium text-accent hover:underline">
            Read more on Wikipedia
          </a>
        </article>
        <Elsewhere q={text} small />
      </Panel>
    </AnswerLayout>
  );
}
