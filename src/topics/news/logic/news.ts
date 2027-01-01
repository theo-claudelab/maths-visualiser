import { RemoteError } from '@/core/live/useRemote';
import { uk } from '@/core/region';

export const SECTIONS = { us: uk ? 'US' : 'U.S.', top: 'Top stories', world: 'World', business: 'Business', tech: 'Technology', science: 'Science', health: 'Health', arts: 'Entertainment', sports: 'Sports' } as const;
export type Section = keyof typeof SECTIONS;
export interface NewsQuery { section: Section; about: string | null }

const WORDS: [RegExp, Section][] = [
  [/^(?:top|latest|breaking|main|today's|todays|current|big|uk|british)$/, 'top'],
  [/^(?:us|u\.s\.?|usa|american?|national)$/, 'us'],
  [/^(?:world|international|global)$/, 'world'],
  [/^(?:business|money|financ(?:e|ial)|economy|economic)$/, 'business'],
  [/^(?:tech|technology|ai|gaming)$/, 'tech'],
  [/^(?:science|space|climate|environment)$/, 'science'],
  [/^(?:health|medical)$/, 'health'],
  [/^(?:entertainment|celebrity|arts?|music|movie|film|culture)$/, 'arts'],
  [/^(?:sports?|football|soccer|nfl|nba)$/, 'sports'],
];
const sectionOf = (w: string) => WORDS.find(([re]) => re.test(w))?.[1];

export function readNews(input: string): NewsQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ').replace(/^(?:show me |what(?:'s| is| are) |give me |any |read )(?:the )?(?=.*\b(?:news|headlines|happening)\b)/, '');
  const home: NewsQuery = { section: uk ? 'top' : 'us', about: null };
  if (/^(?:(?:in )?the )?(?:(?:latest|todays?|today's|breaking|current|new) )?(?:news|headlines|happening(?: in the (?:world|news))?|news headlines|in the news)(?: today| now| right now)?$/.test(s)) return home;
  let m = /^(?:latest |today's |breaking )?(?:news|headlines) (?:about|on|for|from|in) (?:the )?(.{2,40})$/.exec(s);
  if (m) return sectionOf(m[1]) ? { section: sectionOf(m[1])!, about: null } : { section: 'top', about: m[1] };
  m = /^(?:latest |today's |breaking )?(.{2,30}?) (?:news|headlines)(?: today)?$/.exec(s);
  if (!m || /^(?:fox|cnn|bbc|abc|nbc|cbs|daily|good|bad|fake|old|no|the|i have)$/.test(m[1])) return null;
  return sectionOf(m[1]) ? { section: sectionOf(m[1])!, about: null } : { section: 'top', about: m[1] };
}

export interface Story { title: string; text: string; link: string; at: number | null }
async function fetchSection(t: Section, signal: AbortSignal): Promise<Story[]> {
  const r = await fetch(`/api/news?t=${t}`, { signal });
  if (!r.ok) throw new RemoteError("The news isn't available right now. Try again in a minute.");
  const list = (await r.json()) as Story[];
  // The feeds sometimes list a story twice
  return [...new Map(list.map((s) => [s.link, s])).values()];
}
/** A section, or what there is about something across all of them. */
export async function fetchNews({ section, about }: NewsQuery, signal: AbortSignal): Promise<Story[]> {
  if (!about) return fetchSection(section, signal);
  const all = (await Promise.allSettled((Object.keys(SECTIONS) as Section[]).map((t) => fetchSection(t, signal)))).flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (!all.length) throw new RemoteError("The news isn't available right now. Try again in a minute.");
  return match(all.flat(), about);
}
export function match(stories: Story[], about: string): Story[] {
  const words = about.toLowerCase().split(/\s+/).filter((w) => w.length > 1 && !/^(?:the|and|of|in)$/.test(w));
  const seen = new Set<string>();
  return stories
    .filter((s) => { const t = `${s.title} ${s.text}`.toLowerCase(); return !seen.has(s.link) && words.every((w) => new RegExp(`(?<![\\p{L}\\d])${w.replace(/[^\p{L}\d]/gu, '\\$&')}`, 'u').test(t)) && seen.add(s.link); })
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
}
/** "5 min ago", "3 hours ago", "yesterday". */
export function ago(at: number, now: number): string {
  const min = Math.max(0, Math.round((now - at) / 60_000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} hour${h > 1 ? 's' : ''} ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
