import { inTheoWeb } from '@/topics/theoweb/logic/theoweb';
import { useOff } from '../features';
import { cx } from './primitives';

const on = (where: string) => (q: string) => where + encodeURIComponent(q);
const WEB = on('https://duckduckgo.com/?q=');
const MORE: [string, (q: string) => string][] = [
  ['Wikipedia', on('https://en.wikipedia.org/w/index.php?search=')],
  ['Bing', on('https://www.bing.com/search?q=')],
  ['Maps', on('https://www.openstreetmap.org/search?query=')],
  ['TheoWeb', inTheoWeb],
];

/** Whether it's worth searching the web for: words, rather than half a sum. */
export const searchable = (q: string) => /\p{L}{3,}/u.test(q) && !/[=<>≤≥^√]/.test(q) && q.trim().length >= 5;

/** Somewhere else to ask, for what isn't answered here. Opens in a new tab, and nothing is sent until it's tapped. */
export function Elsewhere({ q, small }: { q: string; small?: boolean }) {
  const text = q.trim();
  const off = useOff();
  if (off.includes('elsewhere')) return null;
  return (
    <div className={cx('flex flex-wrap items-center gap-2 text-sm', small ? 'mt-4 border-t border-line pt-3' : 'justify-center')}>
      <a href={WEB(text)} target="_blank" rel="noreferrer" className={cx('inline-flex h-10 max-w-full min-w-0 items-center gap-2 rounded-xl px-4 font-medium transition active:scale-[0.97]', small ? 'bg-accent-soft text-accent hover:brightness-95 dark:hover:brightness-125' : 'bg-accent text-accent-fg hover:brightness-110')}>
        <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="shrink-0"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.800-3.800" /></svg>
        <span className="truncate">{small ? 'Search the web' : `Search the web for “${text}”`}</span>
      </a>
      <span className="flex items-center">
        {MORE.filter(([name]) => name !== 'TheoWeb' || !off.includes('theoweb')).map(([name, link]) => (
          <a key={name} href={link(text)} target="_blank" rel="noreferrer" className="flex h-10 items-center rounded-xl px-2.5 text-muted hover:bg-surface-2 hover:text-fg">{name}</a>
        ))}
      </span>
    </div>
  );
}
