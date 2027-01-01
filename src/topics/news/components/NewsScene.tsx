import { useAsk } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { useRemote } from '@/core/live/useRemote';
import { AnswerLayout, Waiting } from '@/core/ui/Answer';
import { Elsewhere } from '@/core/ui/Elsewhere';
import { Chip, Panel, cx } from '@/core/ui/primitives';
import { SECTIONS, ago, fetchNews } from '../logic/news';
import type { NewsQuery, Section } from '../logic/news';

const question = (s: Section) => ({ us: 'US news', top: 'top news', world: 'world news', business: 'business news', tech: 'tech news', science: 'science news', health: 'health news', arts: 'entertainment news', sports: 'sports news' })[s];

export function NewsScene({ problem: q }: { problem: NewsQuery }) {
  const ask = useAsk();
  const now = useNow(60_000).getTime();
  const got = useRemote(`news:${q.section}:${q.about ?? ''}`, (s) => fetchNews(q, s), 250);
  return (
    <AnswerLayout>
      <div className="-mx-1 flex [scrollbar-width:none] gap-2 overflow-x-auto px-1 py-1">
        {(Object.keys(SECTIONS) as Section[]).map((s) => <span key={s} className="shrink-0"><Chip active={!q.about && s === q.section} onClick={() => ask(question(s))}>{SECTIONS[s]}</Chip></span>)}
      </div>
      {!got.data ? (
        <Waiting remote={got} what="the headlines" />
      ) : got.data.length ? (
        <ol key={`${q.section}${q.about}`} className={cx('trickle space-y-2 transition-opacity', got.stale && 'opacity-50')}>
          {got.data.slice(0, 20).map((s, i) => (
            <li key={s.link}>
              <a href={s.link} target="_blank" rel="noreferrer" className="block rounded-2xl border border-line bg-surface/80 p-4 transition hover:border-accent/50 active:scale-[0.99]">
                <span className={cx('block font-semibold text-balance', i === 0 ? 'text-xl sm:text-2xl' : '')}>{s.title}</span>
                {s.text && <span className="mt-1 block text-sm text-muted">{s.text}</span>}
                <span className="mt-2 block text-xs text-muted">BBC{s.at !== null && ` · ${ago(s.at, now)}`}</span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <Panel className="text-center"><p>Nothing about “{q.about}” in today's headlines.</p></Panel>
      )}
      {q.about && got.data && <Elsewhere q={`${q.about} news`} small />}
      <p className="text-center text-xs text-muted">Headlines from BBC News. Tapping one opens it on their site.</p>
    </AnswerLayout>
  );
}
